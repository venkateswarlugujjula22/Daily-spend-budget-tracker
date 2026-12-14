import { Router, Response } from 'express';
import { queryAll, queryOne, runSql } from '../db/database';
import { AuthRequest, requireAuth } from '../middleware/auth';
import { v4 as uuidv4 } from 'uuid';

const router = Router();
router.use(requireAuth);

router.get('/dashboard', (req: AuthRequest, res: Response) => {
  const now = new Date();
  const month = Number(req.query.month) || now.getMonth() + 1;
  const year = Number(req.query.year) || now.getFullYear();
  const monthStr = `${year}-${String(month).padStart(2, '0')}`;
  const todayStr = req.query.date ? String(req.query.date) : now.toISOString().split('T')[0];

  const totalsRow = queryOne<{ income: number; expense: number }>(
    "SELECT COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0) as income, COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) as expense FROM transactions WHERE user_id = ?",
    [req.userId!]
  );
  const monthlyIncomeRow = queryOne<{ total: number }>(
    "SELECT COALESCE(SUM(amount), 0) as total FROM transactions WHERE user_id = ? AND type = 'income' AND transaction_date LIKE ?",
    [req.userId!, `${monthStr}%`]
  );
  const monthlyExpenseRow = queryOne<{ total: number }>(
    "SELECT COALESCE(SUM(amount), 0) as total FROM transactions WHERE user_id = ? AND type = 'expense' AND transaction_date LIKE ?",
    [req.userId!, `${monthStr}%`]
  );
  const dailyExpenseRow = queryOne<{ total: number }>(
    "SELECT COALESCE(SUM(amount), 0) as total FROM transactions WHERE user_id = ? AND type = 'expense' AND transaction_date = ?",
    [req.userId!, todayStr]
  );
  const debtsRow = queryOne<{ total: number }>(
    "SELECT COALESCE(SUM(total_amount - paid_amount), 0) as total FROM debts WHERE user_id = ? AND type = 'borrowed' AND status = 'active'",
    [req.userId!]
  );
  const totalBudgetRow = queryOne<{ total: number }>('SELECT COALESCE(SUM(amount), 0) as total FROM budgets WHERE user_id = ?', [
    req.userId!,
  ]);

  const monthlyIncome = monthlyIncomeRow?.total || 0;
  const monthlyExpenses = monthlyExpenseRow?.total || 0;
  const totalSavings = Math.max(0, monthlyIncome - monthlyExpenses);
  const savingsPercentage = monthlyIncome > 0 ? Math.round((totalSavings / monthlyIncome) * 100) : 0;
  const totalBudget = totalBudgetRow?.total || 0;
  const budgetUtilization = totalBudget > 0 ? Math.round((monthlyExpenses / totalBudget) * 100) : 0;

  const categoryBreakdown = queryAll<{ category: string; value: number }>(
    "SELECT category, COALESCE(SUM(amount), 0) as value FROM transactions WHERE user_id = ? AND type = 'expense' AND transaction_date LIKE ? GROUP BY category ORDER BY value DESC",
    [req.userId!, `${monthStr}%`]
  );

  const monthlyTrend = queryAll<{ month: string; income: number; expense: number }>(
    `SELECT substr(transaction_date, 1, 7) as month,
            COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0) as income,
            COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) as expense
     FROM transactions
     WHERE user_id = ? AND substr(transaction_date, 1, 4) = ?
     GROUP BY substr(transaction_date, 1, 7)
     ORDER BY month ASC`,
    [req.userId!, String(year)]
  );

  const recentTransactions = queryAll(
    'SELECT * FROM transactions WHERE user_id = ? ORDER BY transaction_date DESC, created_at DESC LIMIT 8',
    [req.userId!]
  );

  const allIncome = totalsRow?.income || 0;
  const allExpense = totalsRow?.expense || 0;
  const totalBalance = allIncome - allExpense;

  res.json({
    summary: {
      totalBalance,
      monthlyIncome,
      monthlyExpenses,
      totalSavings,
      savingsPercentage,
      outstandingDebts: debtsRow?.total || 0,
      budgetUtilization,
      dailySpending: dailyExpenseRow?.total || 0,
    },
    categoryBreakdown,
    monthlyTrend,
    recentTransactions,
  });
});

router.get('/notifications', (req: AuthRequest, res: Response) => {
  const today = new Date();
  const inThreeDays = new Date(today);
  inThreeDays.setDate(today.getDate() + 3);
  const todayStr = today.toISOString().split('T')[0];
  const limitStr = inThreeDays.toISOString().split('T')[0];

  // Check upcoming subscriptions
  const upcomingSubs = queryAll<{ id: string; name: string; amount: number; next_renewal_date: string }>(
    "SELECT id, name, amount, next_renewal_date FROM subscriptions WHERE user_id = ? AND status = 'active' AND next_renewal_date >= ? AND next_renewal_date <= ?",
    [req.userId!, todayStr, limitStr]
  );
  for (const s of upcomingSubs) {
    const title = `Payment Reminder: ${s.name}`;
    const exists = queryOne<{ id: string }>('SELECT id FROM notifications WHERE user_id = ? AND title = ?', [req.userId!, title]);
    if (!exists) {
      runSql('INSERT INTO notifications (id, user_id, type, title, message, is_read) VALUES (?, ?, ?, ?, ?, 0)', [
        uuidv4(),
        req.userId!,
        'subscription',
        title,
        `${s.name} (₹${s.amount.toLocaleString('en-IN')}) is due on ${s.next_renewal_date}.`,
      ]);
    }
  }

  // Check upcoming debt EMIs
  const upcomingDebts = queryAll<{ id: string; person_or_institution: string; emi_amount: number; due_date: string }>(
    "SELECT id, person_or_institution, emi_amount, due_date FROM debts WHERE user_id = ? AND status = 'active' AND due_date IS NOT NULL AND due_date >= ? AND due_date <= ?",
    [req.userId!, todayStr, limitStr]
  );
  for (const d of upcomingDebts) {
    const title = `EMI Reminder: ${d.person_or_institution}`;
    const exists = queryOne<{ id: string }>('SELECT id FROM notifications WHERE user_id = ? AND title = ?', [req.userId!, title]);
    if (!exists) {
      runSql('INSERT INTO notifications (id, user_id, type, title, message, is_read) VALUES (?, ?, ?, ?, ?, 0)', [
        uuidv4(),
        req.userId!,
        'debt',
        title,
        `Payment of ₹${(d.emi_amount || 0).toLocaleString('en-IN')} for ${d.person_or_institution} is due on ${d.due_date}.`,
      ]);
    }
  }

  const notifications = queryAll('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 50', [
    req.userId!,
  ]);
  res.json({ notifications });
});

router.put('/notifications/:id/read', (req: AuthRequest, res: Response) => {
  runSql('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?', [req.params.id, req.userId!]);
  res.json({ message: 'Notification marked as read' });
});

router.put('/notifications/read-all', (req: AuthRequest, res: Response) => {
  runSql('UPDATE notifications SET is_read = 1 WHERE user_id = ?', [req.userId!]);
  res.json({ message: 'All notifications marked as read' });
});

router.get('/backup', (req: AuthRequest, res: Response) => {
  const data = {
    exportedAt: new Date().toISOString(),
    transactions: queryAll('SELECT * FROM transactions WHERE user_id = ?', [req.userId!]),
    budgets: queryAll('SELECT * FROM budgets WHERE user_id = ?', [req.userId!]),
    savings_goals: queryAll('SELECT * FROM savings_goals WHERE user_id = ?', [req.userId!]),
    debts: queryAll('SELECT * FROM debts WHERE user_id = ?', [req.userId!]),
    subscriptions: queryAll('SELECT * FROM subscriptions WHERE user_id = ?', [req.userId!]),
  };
  res.json(data);
});

router.post('/restore', (req: AuthRequest, res: Response) => {
  const { transactions } = req.body;
  if (!Array.isArray(transactions)) {
    res.status(400).json({ error: 'Invalid backup payload' });
    return;
  }
  let restored = 0;
  for (const tx of transactions.slice(0, 500)) {
    if (!tx.amount || !tx.category || !tx.type) continue;
    runSql(
      `INSERT INTO transactions (id, user_id, type, amount, currency, category, payment_method, description, merchant, transaction_date)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        uuidv4(),
        req.userId!,
        tx.type,
        Number(tx.amount),
        tx.currency || 'INR',
        tx.category,
        tx.payment_method || 'UPI',
        tx.description || '',
        tx.merchant || '',
        tx.transaction_date || new Date().toISOString().split('T')[0],
      ]
    );
    restored++;
  }
  res.json({ restored, message: `Restored ${restored} transactions` });
});

export default router;
