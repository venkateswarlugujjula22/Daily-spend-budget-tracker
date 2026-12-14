import { Router, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { queryAll, queryOne, runSql } from '../db/database';
import { AuthRequest, requireAuth } from '../middleware/auth';

const router = Router();
router.use(requireAuth);

router.get('/', (req: AuthRequest, res: Response) => {
  const subscriptions = queryAll('SELECT * FROM subscriptions WHERE user_id = ? ORDER BY next_renewal_date ASC', [req.userId!]);
  res.json({ subscriptions });
});

router.post('/', (req: AuthRequest, res: Response) => {
  const { name, amount, billing_cycle = 'monthly', next_renewal_date, category = 'Entertainment', payment_method = 'UPI' } = req.body;
  if (!name || !amount || Number(amount) <= 0 || !next_renewal_date) {
    res.status(400).json({ error: 'Name, positive amount, and next renewal date are required' });
    return;
  }

  const id = uuidv4();
  runSql(
    `INSERT INTO subscriptions (id, user_id, name, amount, billing_cycle, next_renewal_date, category, payment_method, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active')`,
    [id, req.userId!, name, Number(amount), billing_cycle, next_renewal_date, category, payment_method]
  );

  const created = queryOne('SELECT * FROM subscriptions WHERE id = ?', [id]);
  res.status(201).json({ subscription: created });
});

router.put('/:id', (req: AuthRequest, res: Response) => {
  const existing = queryOne('SELECT * FROM subscriptions WHERE id = ? AND user_id = ?', [req.params.id, req.userId!]);
  if (!existing) {
    res.status(404).json({ error: 'Subscription not found' });
    return;
  }
  const { name, amount, billing_cycle, next_renewal_date, status } = req.body;
  runSql(
    'UPDATE subscriptions SET name = ?, amount = ?, billing_cycle = ?, next_renewal_date = ?, status = ? WHERE id = ? AND user_id = ?',
    [
      name || existing.name,
      amount ? Number(amount) : existing.amount,
      billing_cycle || existing.billing_cycle,
      next_renewal_date || existing.next_renewal_date,
      status || existing.status,
      req.params.id,
      req.userId!,
    ]
  );
  const updated = queryOne('SELECT * FROM subscriptions WHERE id = ?', [req.params.id]);
  res.json({ subscription: updated });
});

router.delete('/:id', (req: AuthRequest, res: Response) => {
  const existing = queryOne('SELECT id FROM subscriptions WHERE id = ? AND user_id = ?', [req.params.id, req.userId!]);
  if (!existing) {
    res.status(404).json({ error: 'Subscription not found' });
    return;
  }
  runSql('DELETE FROM subscriptions WHERE id = ? AND user_id = ?', [req.params.id, req.userId!]);
  res.json({ message: 'Subscription deleted' });
});

export default router;
