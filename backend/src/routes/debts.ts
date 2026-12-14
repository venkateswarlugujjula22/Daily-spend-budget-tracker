import { Router, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { queryAll, queryOne, runSql } from '../db/database';
import { AuthRequest, requireAuth } from '../middleware/auth';

const router = Router();
router.use(requireAuth);

router.get('/', (req: AuthRequest, res: Response) => {
  const debts = queryAll('SELECT * FROM debts WHERE user_id = ? ORDER BY created_at DESC', [req.userId!]);
  const payments = queryAll('SELECT * FROM debt_payments WHERE user_id = ? ORDER BY payment_date DESC', [req.userId!]);
  res.json({ debts, payments });
});

router.post('/', (req: AuthRequest, res: Response) => {
  const { type, person_or_institution, total_amount, paid_amount = 0, interest_rate = 0, emi_amount = 0, due_date = null, notes = '' } =
    req.body;
  if (!['borrowed', 'lent'].includes(type) || !person_or_institution || !total_amount || Number(total_amount) <= 0) {
    res.status(400).json({ error: 'Valid type, person/institution, and positive amount are required' });
    return;
  }

  const id = uuidv4();
  const status = Number(paid_amount) >= Number(total_amount) ? 'settled' : 'active';
  runSql(
    `INSERT INTO debts (id, user_id, type, person_or_institution, total_amount, paid_amount, interest_rate, emi_amount, due_date, notes, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      req.userId!,
      type,
      person_or_institution,
      Number(total_amount),
      Number(paid_amount),
      Number(interest_rate),
      Number(emi_amount),
      due_date,
      notes,
      status,
    ]
  );

  const created = queryOne('SELECT * FROM debts WHERE id = ?', [id]);
  res.status(201).json({ debt: created });
});

router.post('/:id/pay', (req: AuthRequest, res: Response) => {
  const debt = queryOne<{ id: string; total_amount: number; paid_amount: number }>(
    'SELECT * FROM debts WHERE id = ? AND user_id = ?',
    [req.params.id, req.userId!]
  );
  if (!debt) {
    res.status(404).json({ error: 'Debt record not found' });
    return;
  }

  const amount = Number(req.body.amount);
  if (!amount || amount <= 0) {
    res.status(400).json({ error: 'Positive payment amount is required' });
    return;
  }

  const paymentDate = req.body.payment_date || new Date().toISOString().split('T')[0];
  runSql('INSERT INTO debt_payments (id, debt_id, user_id, amount, payment_date, notes) VALUES (?, ?, ?, ?, ?, ?)', [
    uuidv4(),
    debt.id,
    req.userId!,
    amount,
    paymentDate,
    req.body.notes || 'Repayment',
  ]);

  const newPaid = Math.min(debt.total_amount, debt.paid_amount + amount);
  const status = newPaid >= debt.total_amount ? 'settled' : 'active';
  runSql('UPDATE debts SET paid_amount = ?, status = ? WHERE id = ? AND user_id = ?', [newPaid, status, debt.id, req.userId!]);

  const updated = queryOne('SELECT * FROM debts WHERE id = ?', [debt.id]);
  res.json({ debt: updated });
});

router.delete('/:id', (req: AuthRequest, res: Response) => {
  const existing = queryOne('SELECT id FROM debts WHERE id = ? AND user_id = ?', [req.params.id, req.userId!]);
  if (!existing) {
    res.status(404).json({ error: 'Debt record not found' });
    return;
  }
  runSql('DELETE FROM debts WHERE id = ? AND user_id = ?', [req.params.id, req.userId!]);
  res.json({ message: 'Debt record deleted' });
});

export default router;
