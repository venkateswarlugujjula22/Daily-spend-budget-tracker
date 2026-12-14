import { Router, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { queryAll, queryOne, runSql } from '../db/database';
import { AuthRequest, requireAuth } from '../middleware/auth';

const router = Router();
router.use(requireAuth);

router.get('/', (req: AuthRequest, res: Response) => {
  const now = new Date();
  const month = Number(req.query.month) || now.getMonth() + 1;
  const year = Number(req.query.year) || now.getFullYear();
  const monthStr = `${year}-${String(month).padStart(2, '0')}`;

  const budgets = queryAll<{ id: string; category: string; amount: number; period: string; month: number | null; year: number | null }>(
    'SELECT * FROM budgets WHERE user_id = ? ORDER BY created_at DESC',
    [req.userId!]
  );

  const spendingByCat = queryAll<{ category: string; spent: number }>(
    "SELECT category, COALESCE(SUM(amount), 0) as spent FROM transactions WHERE user_id = ? AND type = 'expense' AND transaction_date LIKE ? GROUP BY category",
    [req.userId!, `${monthStr}%`]
  );

  const spentMap = new Map(spendingByCat.map((s) => [s.category, s.spent]));

  const enriched = budgets.map((b) => {
    const spent = spentMap.get(b.category) || 0;
    const utilization = b.amount > 0 ? Math.round((spent / b.amount) * 100) : 0;
    return {
      ...b,
      spent,
      remaining: Math.max(0, b.amount - spent),
      utilization,
    };
  });

  res.json({ budgets: enriched });
});

router.post('/', (req: AuthRequest, res: Response) => {
  const { category, amount, period = 'monthly', month, year } = req.body;
  const numAmount = Number(amount);
  if (!category || !numAmount || numAmount <= 0) {
    res.status(400).json({ error: 'Category and positive budget amount are required' });
    return;
  }

  const now = new Date();
  const id = uuidv4();
  runSql('INSERT INTO budgets (id, user_id, category, amount, period, month, year) VALUES (?, ?, ?, ?, ?, ?, ?)', [
    id,
    req.userId!,
    category,
    numAmount,
    period,
    month || now.getMonth() + 1,
    year || now.getFullYear(),
  ]);

  const created = queryOne('SELECT * FROM budgets WHERE id = ?', [id]);
  res.status(201).json({ budget: created });
});

router.put('/:id', (req: AuthRequest, res: Response) => {
  const existing = queryOne('SELECT * FROM budgets WHERE id = ? AND user_id = ?', [req.params.id, req.userId!]);
  if (!existing) {
    res.status(404).json({ error: 'Budget not found' });
    return;
  }

  const { category, amount, period } = req.body;
  runSql('UPDATE budgets SET category = ?, amount = ?, period = ? WHERE id = ? AND user_id = ?', [
    category || existing.category,
    amount ? Number(amount) : existing.amount,
    period || existing.period,
    req.params.id,
    req.userId!,
  ]);

  const updated = queryOne('SELECT * FROM budgets WHERE id = ?', [req.params.id]);
  res.json({ budget: updated });
});

router.delete('/:id', (req: AuthRequest, res: Response) => {
  const existing = queryOne('SELECT id FROM budgets WHERE id = ? AND user_id = ?', [req.params.id, req.userId!]);
  if (!existing) {
    res.status(404).json({ error: 'Budget not found' });
    return;
  }
  runSql('DELETE FROM budgets WHERE id = ? AND user_id = ?', [req.params.id, req.userId!]);
  res.json({ message: 'Budget deleted' });
});

export default router;
