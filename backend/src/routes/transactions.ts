import { Router, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { queryAll, queryOne, runSql } from '../db/database';
import { AuthRequest, requireAuth } from '../middleware/auth';

const router = Router();
router.use(requireAuth);

const UPLOAD_DIR = path.join(process.cwd(), 'uploads', 'receipts');
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      cb(null, `${uuidv4()}${ext}`);
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ['.png', '.jpg', '.jpeg', '.webp', '.pdf'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowed.includes(ext)) cb(null, true);
    else cb(new Error('Only PNG, JPG, WEBP, or PDF receipts are allowed'));
  },
});

async function checkBudgetThresholds(userId: string, category: string, txDate: string): Promise<void> {
  const dateObj = new Date(txDate);
  const month = dateObj.getMonth() + 1;
  const year = dateObj.getFullYear();

  const budget = queryOne<{ id: string; amount: number }>(
    'SELECT id, amount FROM budgets WHERE user_id = ? AND category = ? AND period = ? AND (month IS NULL OR month = ?) AND (year IS NULL OR year = ?)',
    [userId, category, 'monthly', month, year]
  );
  if (!budget) return;

  const monthStr = `${year}-${String(month).padStart(2, '0')}`;
  const spentRow = queryOne<{ total: number }>(
    "SELECT COALESCE(SUM(amount), 0) as total FROM transactions WHERE user_id = ? AND type = 'expense' AND category = ? AND transaction_date LIKE ?",
    [userId, category, `${monthStr}%`]
  );
  const spent = spentRow?.total || 0;
  const pct = (spent / budget.amount) * 100;

  const thresholds = [100, 90, 75, 50];
  for (const t of thresholds) {
    if (pct >= t) {
      const title = `${category} Budget at ${t}%`;
      const existing = queryOne<{ id: string }>(
        'SELECT id FROM notifications WHERE user_id = ? AND type = ? AND title = ?',
        [userId, 'budget', title]
      );
      if (!existing) {
        runSql(
          'INSERT INTO notifications (id, user_id, type, title, message, is_read) VALUES (?, ?, ?, ?, ?, 0)',
          [
            uuidv4(),
            userId,
            'budget',
            title,
            `Your ${category} spending (₹${spent.toLocaleString('en-IN')}) has reached ${Math.round(pct)}% of your ₹${budget.amount.toLocaleString('en-IN')} budget.`,
          ]
        );
      }
      break;
    }
  }
}

router.get('/', (req: AuthRequest, res: Response) => {
  const { type, category, payment_method, search, start_date, end_date, limit = '200' } = req.query;
  let sql = 'SELECT * FROM transactions WHERE user_id = ?';
  const params: (string | number)[] = [req.userId!];

  if (type && (type === 'income' || type === 'expense')) {
    sql += ' AND type = ?';
    params.push(type);
  }
  if (category && category !== 'all') {
    sql += ' AND category = ?';
    params.push(String(category));
  }
  if (payment_method && payment_method !== 'all') {
    sql += ' AND payment_method = ?';
    params.push(String(payment_method));
  }
  if (start_date) {
    sql += ' AND transaction_date >= ?';
    params.push(String(start_date));
  }
  if (end_date) {
    sql += ' AND transaction_date <= ?';
    params.push(String(end_date));
  }
  if (search) {
    sql += ' AND (LOWER(description) LIKE ? OR LOWER(merchant) LIKE ? OR LOWER(category) LIKE ? OR LOWER(notes) LIKE ?)';
    const q = `%${String(search).toLowerCase()}%`;
    params.push(q, q, q, q);
  }

  sql += ' ORDER BY transaction_date DESC, created_at DESC LIMIT ?';
  params.push(Math.min(Number(limit) || 200, 1000));

  const rows = queryAll(sql, params);
  res.json({ transactions: rows });
});

router.post('/', upload.single('receipt'), async (req: AuthRequest, res: Response) => {
  try {
    const {
      type,
      amount,
      category,
      payment_method = 'UPI',
      description = '',
      merchant = '',
      tags = '',
      notes = '',
      is_recurring = false,
      recurring_interval = null,
      transaction_date,
      account_id = null,
      currency = 'INR',
    } = req.body;

    const numAmount = Number(amount);
    if (!type || !['income', 'expense'].includes(type)) {
      res.status(400).json({ error: 'Valid transaction type (income/expense) is required' });
      return;
    }
    if (!numAmount || numAmount <= 0) {
      res.status(400).json({ error: 'Amount must be greater than 0' });
      return;
    }
    if (!category) {
      res.status(400).json({ error: 'Category is required' });
      return;
    }

    const txDate = transaction_date || new Date().toISOString().split('T')[0];
    const id = uuidv4();
    const receiptUrl = req.file ? `/uploads/receipts/${req.file.filename}` : null;
    const isRec = is_recurring === true || is_recurring === 'true' || is_recurring === '1' ? 1 : 0;

    runSql(
      `INSERT INTO transactions (id, user_id, account_id, type, amount, currency, category, payment_method, description, merchant, tags, notes, receipt_url, is_recurring, recurring_interval, transaction_date)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        req.userId!,
        account_id || null,
        type,
        numAmount,
        currency,
        category,
        payment_method,
        description,
        merchant,
        tags,
        notes,
        receiptUrl,
        isRec,
        recurring_interval || null,
        txDate,
      ]
    );

    if (type === 'expense') {
      await checkBudgetThresholds(req.userId!, category, txDate);
    }

    const created = queryOne('SELECT * FROM transactions WHERE id = ?', [id]);
    res.status(201).json({ transaction: created });
  } catch (err) {
    console.error('Create transaction error:', err);
    res.status(500).json({ error: 'Failed to create transaction' });
  }
});

router.put('/:id', (req: AuthRequest, res: Response) => {
  const existing = queryOne('SELECT * FROM transactions WHERE id = ? AND user_id = ?', [req.params.id, req.userId!]);
  if (!existing) {
    res.status(404).json({ error: 'Transaction not found' });
    return;
  }

  const { type, amount, category, payment_method, description, merchant, tags, notes, is_recurring, recurring_interval, transaction_date } =
    req.body;
  const numAmount = amount !== undefined ? Number(amount) : Number(existing.amount);
  if (numAmount <= 0) {
    res.status(400).json({ error: 'Amount must be greater than 0' });
    return;
  }

  runSql(
    `UPDATE transactions SET type = ?, amount = ?, category = ?, payment_method = ?, description = ?, merchant = ?, tags = ?, notes = ?, is_recurring = ?, recurring_interval = ?, transaction_date = ?
     WHERE id = ? AND user_id = ?`,
    [
      type || existing.type,
      numAmount,
      category || existing.category,
      payment_method || existing.payment_method,
      description !== undefined ? description : existing.description,
      merchant !== undefined ? merchant : existing.merchant,
      tags !== undefined ? tags : existing.tags,
      notes !== undefined ? notes : existing.notes,
      is_recurring !== undefined ? (is_recurring ? 1 : 0) : existing.is_recurring,
      recurring_interval !== undefined ? recurring_interval : existing.recurring_interval,
      transaction_date || existing.transaction_date,
      req.params.id,
      req.userId!,
    ]
  );

  const updated = queryOne('SELECT * FROM transactions WHERE id = ?', [req.params.id]);
  res.json({ transaction: updated });
});

router.delete('/:id', (req: AuthRequest, res: Response) => {
  const existing = queryOne('SELECT id FROM transactions WHERE id = ? AND user_id = ?', [req.params.id, req.userId!]);
  if (!existing) {
    res.status(404).json({ error: 'Transaction not found' });
    return;
  }
  runSql('DELETE FROM transactions WHERE id = ? AND user_id = ?', [req.params.id, req.userId!]);
  res.json({ message: 'Transaction deleted' });
});

// Bulk CSV Import
router.post('/import-csv', (req: AuthRequest, res: Response) => {
  const { rows } = req.body;
  if (!Array.isArray(rows) || rows.length === 0) {
    res.status(400).json({ error: 'No CSV rows provided' });
    return;
  }

  let imported = 0;
  for (const r of rows.slice(0, 500)) {
    const amount = Number(r.amount);
    const type = r.type === 'income' ? 'income' : 'expense';
    if (!amount || amount <= 0) continue;

    runSql(
      `INSERT INTO transactions (id, user_id, type, amount, currency, category, payment_method, description, merchant, transaction_date)
       VALUES (?, ?, ?, ?, 'INR', ?, ?, ?, ?, ?)`,
      [
        uuidv4(),
        req.userId!,
        type,
        amount,
        r.category || (type === 'income' ? 'Other income' : 'Other expenses'),
        r.payment_method || 'UPI',
        r.description || 'Imported transaction',
        r.merchant || '',
        r.transaction_date || new Date().toISOString().split('T')[0],
      ]
    );
    imported++;
  }
  res.json({ imported, message: `Successfully imported ${imported} transactions` });
});

// Categories
router.get('/categories', (req: AuthRequest, res: Response) => {
  const categories = queryAll('SELECT * FROM categories WHERE is_default = 1 OR user_id = ? ORDER BY is_default DESC, name ASC', [
    req.userId!,
  ]);
  res.json({ categories });
});

router.post('/categories', (req: AuthRequest, res: Response) => {
  const { name, type = 'expense', color = '#6366f1', icon = 'tag' } = req.body;
  if (!name) {
    res.status(400).json({ error: 'Category name is required' });
    return;
  }
  const id = uuidv4();
  runSql('INSERT INTO categories (id, user_id, name, type, icon, color, is_default) VALUES (?, ?, ?, ?, ?, ?, 0)', [
    id,
    req.userId!,
    String(name).trim(),
    type,
    icon,
    color,
  ]);
  const created = queryOne('SELECT * FROM categories WHERE id = ?', [id]);
  res.status(201).json({ category: created });
});

// Accounts
router.get('/accounts', (req: AuthRequest, res: Response) => {
  const accounts = queryAll('SELECT * FROM accounts WHERE user_id = ? ORDER BY created_at ASC', [req.userId!]);
  res.json({ accounts });
});

export default router;
