import { Router, Response } from 'express';
import { queryAll, queryOne } from '../db/database';
import { AuthRequest, requireAuth } from '../middleware/auth';

const router = Router();
router.use(requireAuth);

router.post('/chat', (req: AuthRequest, res: Response) => {
  const { question } = req.body;
  if (!question || typeof question !== 'string') {
    res.status(400).json({ error: 'Question is required' });
    return;
  }

  const now = new Date();
  const monthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const daysElapsed = Math.max(1, now.getDate());

  const incomeRow = queryOne<{ total: number }>(
    "SELECT COALESCE(SUM(amount), 0) as total FROM transactions WHERE user_id = ? AND type = 'income' AND transaction_date LIKE ?",
    [req.userId!, `${monthStr}%`]
  );
  const expenseRow = queryOne<{ total: number }>(
    "SELECT COALESCE(SUM(amount), 0) as total FROM transactions WHERE user_id = ? AND type = 'expense' AND transaction_date LIKE ?",
    [req.userId!, `${monthStr}%`]
  );
  const categories = queryAll<{ category: string; total: number }>(
    "SELECT category, COALESCE(SUM(amount), 0) as total FROM transactions WHERE user_id = ? AND type = 'expense' AND transaction_date LIKE ? GROUP BY category ORDER BY total DESC",
    [req.userId!, `${monthStr}%`]
  );
  const budgets = queryAll<{ category: string; amount: number }>('SELECT category, amount FROM budgets WHERE user_id = ?', [
    req.userId!,
  ]);
  const debts = queryAll<{ person_or_institution: string; type: string; total_amount: number; paid_amount: number; due_date: string | null; status: string }>(
    "SELECT person_or_institution, type, total_amount, paid_amount, due_date, status FROM debts WHERE user_id = ? AND status = 'active'",
    [req.userId!]
  );
  const goals = queryAll<{ title: string; target_amount: number; current_amount: number; status: string }>(
    'SELECT title, target_amount, current_amount, status FROM savings_goals WHERE user_id = ?',
    [req.userId!]
  );
  const subs = queryAll<{ name: string; amount: number; billing_cycle: string; next_renewal_date: string }>(
    "SELECT name, amount, billing_cycle, next_renewal_date FROM subscriptions WHERE user_id = ? AND status = 'active'",
    [req.userId!]
  );

  const totalIncome = incomeRow?.total || 0;
  const totalExpense = expenseRow?.total || 0;
  const netSavings = totalIncome - totalExpense;
  const avgDaily = Math.round(totalExpense / daysElapsed);
  const topCat = categories[0];

  const q = question.toLowerCase();
  let answer = '';

  // 1. Check if the user asked about a specific expense category (e.g. investments, rent, food, travel, shopping, etc.)
  const matchedCat = categories.find((c) => q.includes(c.category.toLowerCase())) ||
    ['food', 'rent', 'travel', 'shopping', 'investments', 'transportation', 'education', 'electricity', 'entertainment', 'healthcare'].find((c) => q.includes(c));

  if (matchedCat) {
    const catName = typeof matchedCat === 'string' ? matchedCat.charAt(0).toUpperCase() + matchedCat.slice(1) : matchedCat.category;
    const catRow = categories.find((c) => c.category.toLowerCase() === catName.toLowerCase());
    const spent = catRow?.total || 0;
    const pct = totalExpense > 0 ? Math.round((spent / totalExpense) * 100) : 0;
    const budget = budgets.find((b) => b.category.toLowerCase() === catName.toLowerCase());
    const budgetNote = budget
      ? `\n• Monthly Budget: ₹${budget.amount.toLocaleString('en-IN')} (${Math.round((spent / budget.amount) * 100)}% used, ₹${Math.max(0, budget.amount - spent).toLocaleString('en-IN')} remaining)`
      : '\n• No monthly budget set for this category yet.';
    answer = `${catName} Spending This Month:\n• Total Spent: ₹${spent.toLocaleString('en-IN')} (${pct}% of your monthly expenses)${budgetNote}`;
  } else if (q.includes('budget') || q.includes('exceed') || q.includes('limit') || q.includes('over')) {
    if (budgets.length === 0) {
      answer = 'You have not set any budgets yet. Go to the Budgets tab to set category limits.';
    } else {
      const lines = budgets.map((b) => {
        const spent = categories.find((c) => c.category === b.category)?.total || 0;
        const pct = Math.round((spent / b.amount) * 100);
        const status = pct >= 100 ? 'EXCEEDED' : pct >= 75 ? 'Near limit' : 'On track';
        return `• ${b.category}: ₹${spent.toLocaleString('en-IN')} / ₹${b.amount.toLocaleString('en-IN')} (${pct}% - ${status})`;
      });
      answer = `Budget Utilization This Month:\n${lines.join('\n')}`;
    }
  } else if (q.includes('debt') || q.includes('loan') || q.includes('emi') || q.includes('sip') || q.includes('borrow') || q.includes('lent')) {
    if (debts.length === 0) {
      answer = 'You have no active debts or loans recorded.';
    } else {
      const lines = debts.map((d) => {
        const rem = Math.max(0, d.total_amount - d.paid_amount);
        return `• ${d.person_or_institution} (${d.type}): ₹${rem.toLocaleString('en-IN')} remaining${d.due_date ? ` (Due: ${d.due_date})` : ''}`;
      });
      answer = `Active Debts & Loans:\n${lines.join('\n')}`;
    }
  } else if (q.includes('goal') || q.includes('target') || q.includes('emergency')) {
    if (goals.length === 0) {
      answer = 'You have no savings goals yet. Create one in the Savings Goals tab!';
    } else {
      const lines = goals.map((g) => {
        const pct = Math.round((g.current_amount / g.target_amount) * 100);
        return `• ${g.title}: ₹${g.current_amount.toLocaleString('en-IN')} / ₹${g.target_amount.toLocaleString('en-IN')} (${pct}%)`;
      });
      answer = `Your Savings Goals:\n${lines.join('\n')}`;
    }
  } else if (q.includes('sub') || q.includes('netflix') || q.includes('spotify') || q.includes('renewal')) {
    if (subs.length === 0) {
      answer = 'You have no active subscriptions recorded.';
    } else {
      const lines = subs.map((s) => `• ${s.name}: ₹${s.amount.toLocaleString('en-IN')} (${s.billing_cycle}, next: ${s.next_renewal_date})`);
      answer = `Active Subscriptions:\n${lines.join('\n')}`;
    }
  } else if (q.includes('where') || q.includes('money going') || q.includes('highest')) {
    if (totalExpense === 0) {
      answer = "You haven't recorded any expenses this month yet.";
    } else {
      const breakdown = categories
        .slice(0, 5)
        .map((c) => `• ${c.category}: ₹${c.total.toLocaleString('en-IN')} (${Math.round((c.total / totalExpense) * 100)}%)`)
        .join('\n');
      answer = `This month you've spent ₹${totalExpense.toLocaleString('en-IN')} across ${categories.length} categories.\n\nTop Spending Categories:\n${breakdown}\n\nHighest expense: ${topCat?.category} (₹${topCat?.total.toLocaleString('en-IN')}).`;
    }
  } else if (q.includes('save') || q.includes('savings')) {
    const savingsRate = totalIncome > 0 ? Math.round((netSavings / totalIncome) * 100) : 0;
    answer = `Based on your recorded transactions this month:\n• Income: ₹${totalIncome.toLocaleString('en-IN')}\n• Expenses: ₹${totalExpense.toLocaleString('en-IN')}\n• Current Net Savings: ₹${netSavings.toLocaleString('en-IN')} (${savingsRate}% of income)\n\nKeeping daily spending below ₹${avgDaily.toLocaleString('en-IN')} will help preserve this surplus.`;
  } else if (q.includes('daily') || q.includes('average')) {
    const projected = avgDaily * 30;
    answer = `Your average daily spending this month (over ${daysElapsed} days) is ₹${avgDaily.toLocaleString('en-IN')}/day. At this pace, your estimated 30-day expense would be around ₹${projected.toLocaleString('en-IN')}.`;
  } else if (q.includes('reduce') || q.includes('unnecessary') || q.includes('suggest')) {
    const discretionary = categories.filter((c) => ['Food', 'Shopping', 'Entertainment', 'Travel'].includes(c.category));
    const discTotal = discretionary.reduce((s, c) => s + c.total, 0);
    answer = `Personalized Saving Suggestions:\n1. Discretionary Spend: You spent ₹${discTotal.toLocaleString('en-IN')} on Food, Shopping, Entertainment, and Travel. Trimming 15% could save ~₹${Math.round(discTotal * 0.15).toLocaleString('en-IN')}/month.\n2. Top Category Focus: ${topCat?.category || 'General'} is your largest outflow (₹${(topCat?.total || 0).toLocaleString('en-IN')}).\n3. Daily Cap: Aim to keep daily discretionary spending below ₹${Math.max(200, Math.round(avgDaily * 0.85)).toLocaleString('en-IN')}.`;
  } else {
    answer = `Monthly Financial Summary:\n• Income: ₹${totalIncome.toLocaleString('en-IN')}\n• Expenses: ₹${totalExpense.toLocaleString('en-IN')}\n• Net Balance: ₹${netSavings.toLocaleString('en-IN')}\n• Avg Daily Spend: ₹${avgDaily.toLocaleString('en-IN')}\n• Top Category: ${topCat ? `${topCat.category} (₹${topCat.total.toLocaleString('en-IN')})` : 'N/A'}\n\nTry asking about a specific category (e.g. "investments", "rent", "food"), "budgets", "debts", "goals", or "subscriptions"!`;
  }

  res.json({
    answer,
    metrics: {
      totalIncome,
      totalExpense,
      netSavings,
      avgDaily,
      topCategory: topCat?.category || null,
    },
  });
});

export default router;
