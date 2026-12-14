import { Router, Response } from 'express';
import bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import { queryOne, runSql } from '../db/database';
import { AuthRequest, requireAuth, signToken } from '../middleware/auth';

const router = Router();

interface UserRow {
  id: string;
  name: string;
  email: string;
  password_hash: string | null;
  currency: string;
  theme: string;
  is_demo: number;
  avatar_url: string | null;
  reset_token: string | null;
  reset_token_expires: string | null;
}

function sanitizeUser(u: UserRow) {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    currency: u.currency,
    theme: u.theme,
    is_demo: Boolean(u.is_demo),
    avatar_url: u.avatar_url,
  };
}

router.post('/register', async (req, res: Response) => {
  try {
    const { name, email, password, currency = 'INR' } = req.body;
    if (!name || !email || !password) {
      res.status(400).json({ error: 'Name, email, and password are required' });
      return;
    }
    if (typeof password !== 'string' || password.length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters' });
      return;
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const existing = queryOne<UserRow>('SELECT id FROM users WHERE email = ?', [normalizedEmail]);
    if (existing) {
      res.status(409).json({ error: 'Email already registered' });
      return;
    }

    const userId = uuidv4();
    const passwordHash = await bcrypt.hash(password, 10);

    runSql(
      'INSERT INTO users (id, name, email, password_hash, currency, theme, is_demo) VALUES (?, ?, ?, ?, ?, ?, 0)',
      [userId, String(name).trim(), normalizedEmail, passwordHash, currency, 'dark']
    );

    // Create default primary account for new user
    runSql('INSERT INTO accounts (id, user_id, name, type, balance, currency) VALUES (?, ?, ?, ?, 0, ?)', [
      uuidv4(),
      userId,
      'Primary Account',
      'bank',
      currency,
    ]);

    const user = queryOne<UserRow>('SELECT * FROM users WHERE id = ?', [userId])!;
    const token = signToken(user.id, user.email);
    res.status(201).json({ token, user: sanitizeUser(user) });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: 'Registration failed' });
  }
});

router.post('/login', async (req, res: Response) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required' });
      return;
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const user = queryOne<UserRow>('SELECT * FROM users WHERE email = ?', [normalizedEmail]);
    if (!user || !user.password_hash) {
      res.status(401).json({ error: 'Invalid email or password' });
      return;
    }

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      res.status(401).json({ error: 'Invalid email or password' });
      return;
    }

    const token = signToken(user.id, user.email);
    res.json({ token, user: sanitizeUser(user) });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Login failed' });
  }
});

router.post('/google', async (req, res: Response) => {
  try {
    const { credential } = req.body;
    if (!credential) {
      res.status(401).json({ error: 'Google OAuth credential is required' });
      return;
    }

    const verifyRes = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`);
    if (!verifyRes.ok) {
      res.status(401).json({ error: 'Invalid Google ID token' });
      return;
    }

    const payload = (await verifyRes.json()) as { email?: string; name?: string; sub?: string; picture?: string; aud?: string };
    if (process.env.GOOGLE_CLIENT_ID && payload.aud !== process.env.GOOGLE_CLIENT_ID) {
      res.status(401).json({ error: 'Google Client ID mismatch' });
      return;
    }

    const email = payload.email;
    const name = payload.name || payload.email?.split('@')[0];
    const googleId = payload.sub;
    const avatarUrl = payload.picture;

    if (!email || !name) {
      res.status(400).json({ error: 'Google account email and name are required' });
      return;
    }
    const normalizedEmail = String(email).trim().toLowerCase();
    let user = queryOne<UserRow>('SELECT * FROM users WHERE email = ?', [normalizedEmail]);

    if (!user) {
      const userId = uuidv4();
      runSql(
        'INSERT INTO users (id, name, email, google_id, avatar_url, currency, theme, is_demo) VALUES (?, ?, ?, ?, ?, ?, ?, 0)',
        [userId, String(name).trim(), normalizedEmail, googleId || uuidv4(), avatarUrl || null, 'INR', 'dark']
      );
      runSql('INSERT INTO accounts (id, user_id, name, type, balance, currency) VALUES (?, ?, ?, ?, 0, ?)', [
        uuidv4(),
        userId,
        'Primary Account',
        'bank',
        'INR',
      ]);
      user = queryOne<UserRow>('SELECT * FROM users WHERE id = ?', [userId])!;
    }

    const token = signToken(user.id, user.email);
    res.json({ token, user: sanitizeUser(user) });
  } catch (err) {
    console.error('Google auth error:', err);
    res.status(500).json({ error: 'Google authentication failed' });
  }
});

router.post('/forgot-password', (req, res: Response) => {
  const { email } = req.body;
  if (!email) {
    res.status(400).json({ error: 'Email is required' });
    return;
  }
  const normalizedEmail = String(email).trim().toLowerCase();
  const user = queryOne<UserRow>('SELECT * FROM users WHERE email = ?', [normalizedEmail]);
  if (!user) {
    // Do not leak user existence
    res.json({ message: 'If an account exists, a password reset token has been generated.' });
    return;
  }

  const resetToken = uuidv4().slice(0, 8).toUpperCase();
  const expires = new Date(Date.now() + 30 * 60 * 1000).toISOString();
  runSql('UPDATE users SET reset_token = ?, reset_token_expires = ? WHERE id = ?', [resetToken, expires, user.id]);

  res.json({
    message: 'Password reset token generated. Check your email (or use the dev token below).',
    devResetToken: process.env.NODE_ENV === 'production' ? undefined : resetToken,
  });
});

router.post('/reset-password', async (req, res: Response) => {
  try {
    const { email, token, newPassword } = req.body;
    if (!email || !token || !newPassword) {
      res.status(400).json({ error: 'Email, reset token, and new password are required' });
      return;
    }
    if (String(newPassword).length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters' });
      return;
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const user = queryOne<UserRow>('SELECT * FROM users WHERE email = ?', [normalizedEmail]);
    if (!user || user.reset_token !== token) {
      res.status(400).json({ error: 'Invalid reset token' });
      return;
    }
    if (user.reset_token_expires && new Date(user.reset_token_expires) < new Date()) {
      res.status(400).json({ error: 'Reset token has expired' });
      return;
    }

    const hash = await bcrypt.hash(newPassword, 10);
    runSql('UPDATE users SET password_hash = ?, reset_token = NULL, reset_token_expires = NULL WHERE id = ?', [
      hash,
      user.id,
    ]);
    res.json({ message: 'Password reset successful. You can now log in.' });
  } catch (err) {
    console.error('Reset password error:', err);
    res.status(500).json({ error: 'Failed to reset password' });
  }
});

router.get('/me', requireAuth, (req: AuthRequest, res: Response) => {
  const user = queryOne<UserRow>('SELECT * FROM users WHERE id = ?', [req.userId!]);
  if (!user) {
    res.status(404).json({ error: 'User not found' });
    return;
  }
  res.json({ user: sanitizeUser(user) });
});

router.put('/profile', requireAuth, (req: AuthRequest, res: Response) => {
  const { name, currency, theme } = req.body;
  const user = queryOne<UserRow>('SELECT * FROM users WHERE id = ?', [req.userId!]);
  if (!user) {
    res.status(404).json({ error: 'User not found' });
    return;
  }
  runSql(
    'UPDATE users SET name = ?, currency = ?, theme = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
    [name || user.name, currency || user.currency, theme || user.theme, user.id]
  );
  const updated = queryOne<UserRow>('SELECT * FROM users WHERE id = ?', [user.id])!;
  res.json({ user: sanitizeUser(updated) });
});

export default router;
