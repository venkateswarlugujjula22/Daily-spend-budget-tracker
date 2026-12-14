import { Router, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { queryAll, queryOne, runSql } from '../db/database';
import { AuthRequest, requireAuth } from '../middleware/auth';

const router = Router();
router.use(requireAuth);

router.get('/', (req: AuthRequest, res: Response) => {
  const goals = queryAll('SELECT * FROM savings_goals WHERE user_id = ? ORDER BY created_at DESC', [req.userId!]);
  res.json({ goals });
});

router.post('/', (req: AuthRequest, res: Response) => {
  const { title, target_amount, current_amount = 0, monthly_contribution = 0, target_date = null, category = 'General' } = req.body;
  if (!title || !target_amount || Number(target_amount) <= 0) {
    res.status(400).json({ error: 'Title and positive target amount are required' });
    return;
  }

  const id = uuidv4();
  const status = Number(current_amount) >= Number(target_amount) ? 'completed' : 'active';
  runSql(
    `INSERT INTO savings_goals (id, user_id, title, target_amount, current_amount, monthly_contribution, target_date, category, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, req.userId!, title, Number(target_amount), Number(current_amount), Number(monthly_contribution), target_date, category, status]
  );

  const created = queryOne('SELECT * FROM savings_goals WHERE id = ?', [id]);
  res.status(201).json({ goal: created });
});

router.post('/:id/contribute', (req: AuthRequest, res: Response) => {
  const goal = queryOne<{ id: string; title: string; target_amount: number; current_amount: number }>(
    'SELECT * FROM savings_goals WHERE id = ? AND user_id = ?',
    [req.params.id, req.userId!]
  );
  if (!goal) {
    res.status(404).json({ error: 'Savings goal not found' });
    return;
  }

  const amount = Number(req.body.amount);
  if (!amount || amount <= 0) {
    res.status(400).json({ error: 'Positive contribution amount is required' });
    return;
  }

  const newAmount = goal.current_amount + amount;
  const status = newAmount >= goal.target_amount ? 'completed' : 'active';
  runSql('UPDATE savings_goals SET current_amount = ?, status = ? WHERE id = ? AND user_id = ?', [
    newAmount,
    status,
    goal.id,
    req.userId!,
  ]);

  if (status === 'completed') {
    runSql('INSERT INTO notifications (id, user_id, type, title, message, is_read) VALUES (?, ?, ?, ?, ?, 0)', [
      uuidv4(),
      req.userId!,
      'savings',
      `Goal Completed: ${goal.title}!`,
      `Congratulations! You reached your ₹${goal.target_amount.toLocaleString('en-IN')} savings goal for ${goal.title}.`,
    ]);
  }

  const updated = queryOne('SELECT * FROM savings_goals WHERE id = ?', [goal.id]);
  res.json({ goal: updated });
});

router.delete('/:id', (req: AuthRequest, res: Response) => {
  const existing = queryOne('SELECT id FROM savings_goals WHERE id = ? AND user_id = ?', [req.params.id, req.userId!]);
  if (!existing) {
    res.status(404).json({ error: 'Savings goal not found' });
    return;
  }
  runSql('DELETE FROM savings_goals WHERE id = ? AND user_id = ?', [req.params.id, req.userId!]);
  res.json({ message: 'Savings goal deleted' });
});

export default router;
