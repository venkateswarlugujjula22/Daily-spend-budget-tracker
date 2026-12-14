import bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import { queryOne, runSql, saveDatabase } from './database';

export const DEFAULT_EXPENSE_CATEGORIES = [
  { name: 'Food', color: '#f97316', icon: 'utensils' },
  { name: 'Transportation', color: '#3b82f6', icon: 'car' },
  { name: 'Education', color: '#8b5cf6', icon: 'graduation-cap' },
  { name: 'Shopping', color: '#ec4899', icon: 'shopping-bag' },
  { name: 'Rent', color: '#ef4444', icon: 'home' },
  { name: 'Electricity', color: '#eab308', icon: 'zap' },
  { name: 'Entertainment', color: '#a855f7', icon: 'film' },
  { name: 'Healthcare', color: '#10b981', icon: 'heart-pulse' },
  { name: 'Travel', color: '#06b6d4', icon: 'plane' },
  { name: 'Investments', color: '#14b8a6', icon: 'trending-up' },
  { name: 'Other expenses', color: '#64748b', icon: 'tag' },
];

export const DEFAULT_INCOME_CATEGORIES = [
  { name: 'Salary', color: '#22c55e', icon: 'briefcase' },
  { name: 'Business', color: '#0ea5e9', icon: 'building' },
  { name: 'Freelancing', color: '#8b5cf6', icon: 'laptop' },
  { name: 'Other income', color: '#14b8a6', icon: 'plus-circle' },
];

export async function seedDemoData(): Promise<void> {
  // Seed default global categories if not present
  const existingCat = queryOne<{ count: number }>('SELECT COUNT(*) as count FROM categories WHERE is_default = 1');
  if (!existingCat || existingCat.count === 0) {
    for (const cat of DEFAULT_EXPENSE_CATEGORIES) {
      runSql(
        'INSERT INTO categories (id, user_id, name, type, icon, color, is_default) VALUES (?, NULL, ?, ?, ?, ?, 1)',
        [uuidv4(), cat.name, 'expense', cat.icon, cat.color]
      );
    }
    for (const cat of DEFAULT_INCOME_CATEGORIES) {
      runSql(
        'INSERT INTO categories (id, user_id, name, type, icon, color, is_default) VALUES (?, NULL, ?, ?, ?, ?, 1)',
        [uuidv4(), cat.name, 'income', cat.icon, cat.color]
      );
    }
  }

  // Seed Demo User (clearly separated from real user accounts)
  const demoEmail = 'demo@smartspend.app';
  const existingDemo = queryOne<{ id: string }>('SELECT id FROM users WHERE email = ?', [demoEmail]);
  if (existingDemo) return;

  const demoUserId = uuidv4();
  const passwordHash = await bcrypt.hash('Demo@1234', 10);

  runSql(
    `INSERT INTO users (id, name, email, password_hash, currency, theme, is_demo)
     VALUES (?, ?, ?, ?, 'INR', 'dark', 1)`,
    [demoUserId, 'Aarav Sharma (Demo)', demoEmail, passwordHash]
  );

  // Accounts
  const bankAccId = uuidv4();
  const upiAccId = uuidv4();
  const cashAccId = uuidv4();
  runSql('INSERT INTO accounts (id, user_id, name, type, balance, currency) VALUES (?, ?, ?, ?, ?, ?)', [
    bankAccId, demoUserId, 'HDFC Savings Account', 'bank', 142500, 'INR',
  ]);
  runSql('INSERT INTO accounts (id, user_id, name, type, balance, currency) VALUES (?, ?, ?, ?, ?, ?)', [
    upiAccId, demoUserId, 'Google Pay UPI', 'upi', 18400, 'INR',
  ]);
  runSql('INSERT INTO accounts (id, user_id, name, type, balance, currency) VALUES (?, ?, ?, ?, ?, ?)', [
    cashAccId, demoUserId, 'Cash Wallet', 'cash', 4600, 'INR',
  ]);

  // Helper for dates relative to today
  const today = new Date();
  const fmtDate = (daysAgo: number) => {
    const d = new Date(today);
    d.setDate(d.getDate() - daysAgo);
    return d.toISOString().split('T')[0];
  };
  const fmtFuture = (daysAhead: number) => {
    const d = new Date(today);
    d.setDate(d.getDate() + daysAhead);
    return d.toISOString().split('T')[0];
  };

  // Transactions (Income & Expenses across last 60 days)
  const demoTransactions = [
    { type: 'income', amount: 85000, cat: 'Salary', method: 'Bank transfer', desc: 'Monthly Tech Corp Salary', merchant: 'Tech Corp India', days: 12, acc: bankAccId, rec: 1, interval: 'monthly' },
    { type: 'income', amount: 18500, cat: 'Freelancing', method: 'UPI', desc: 'UI/UX Design Sprint', merchant: 'Upwork Client', days: 5, acc: upiAccId, rec: 0, interval: null },
    { type: 'income', amount: 85000, cat: 'Salary', method: 'Bank transfer', desc: 'Previous Month Salary', merchant: 'Tech Corp India', days: 42, acc: bankAccId, rec: 1, interval: 'monthly' },
    { type: 'expense', amount: 18000, cat: 'Rent', method: 'Bank transfer', desc: '2BHK Apartment Rent', merchant: 'Prestige Residency', days: 10, acc: bankAccId, rec: 1, interval: 'monthly' },
    { type: 'expense', amount: 2450, cat: 'Electricity', method: 'UPI', desc: 'Monthly BESCOM Power Bill', merchant: 'BESCOM', days: 8, acc: upiAccId, rec: 1, interval: 'monthly' },
    { type: 'expense', amount: 640, cat: 'Food', method: 'UPI', desc: 'Dinner with friends', merchant: 'Swiggy', days: 1, acc: upiAccId, rec: 0, interval: null },
    { type: 'expense', amount: 1250, cat: 'Food', method: 'Credit card', desc: 'Weekly Groceries', merchant: 'BigBasket', days: 3, acc: bankAccId, rec: 0, interval: null },
    { type: 'expense', amount: 420, cat: 'Transportation', method: 'UPI', desc: 'Metro & Auto commute', merchant: 'Namma Metro', days: 2, acc: upiAccId, rec: 0, interval: null },
    { type: 'expense', amount: 3499, cat: 'Shopping', method: 'Credit card', desc: 'Running Shoes', merchant: 'Amazon India', days: 6, acc: bankAccId, rec: 0, interval: null },
    { type: 'expense', amount: 12000, cat: 'Investments', method: 'Bank transfer', desc: 'Nifty 50 Index SIP', merchant: 'Zerodha Coin', days: 9, acc: bankAccId, rec: 1, interval: 'monthly' },
    { type: 'expense', amount: 850, cat: 'Entertainment', method: 'UPI', desc: 'IMAX Movie & Snacks', merchant: 'PVR Cinemas', days: 4, acc: upiAccId, rec: 0, interval: null },
    { type: 'expense', amount: 1600, cat: 'Healthcare', method: 'Debit card', desc: 'Dental Checkup & Vitamins', merchant: 'Apollo Clinic', days: 14, acc: bankAccId, rec: 0, interval: null },
    { type: 'expense', amount: 4800, cat: 'Travel', method: 'Credit card', desc: 'Weekend Coorg Trip Fuel & Stay', merchant: 'MakeMyTrip', days: 18, acc: bankAccId, rec: 0, interval: null },
    { type: 'expense', amount: 2999, cat: 'Education', method: 'UPI', desc: 'TypeScript & System Design Course', merchant: 'Udemy', days: 21, acc: upiAccId, rec: 0, interval: null },
    { type: 'expense', amount: 520, cat: 'Food', method: 'Cash', desc: 'Coffee & Bakery', merchant: 'Third Wave Coffee', days: 0, acc: cashAccId, rec: 0, interval: null },
    { type: 'expense', amount: 18000, cat: 'Rent', method: 'Bank transfer', desc: 'Previous Month Rent', merchant: 'Prestige Residency', days: 40, acc: bankAccId, rec: 1, interval: 'monthly' },
  ];

  for (const tx of demoTransactions) {
    runSql(
      `INSERT INTO transactions (id, user_id, account_id, type, amount, currency, category, payment_method, description, merchant, is_recurring, recurring_interval, transaction_date)
       VALUES (?, ?, ?, ?, ?, 'INR', ?, ?, ?, ?, ?, ?, ?)`,
      [uuidv4(), demoUserId, tx.acc, tx.type, tx.amount, tx.cat, tx.method, tx.desc, tx.merchant, tx.rec, tx.interval, fmtDate(tx.days)]
    );
  }

  // Budgets
  const curMonth = today.getMonth() + 1;
  const curYear = today.getFullYear();
  const demoBudgets = [
    { category: 'Food', amount: 8000, period: 'monthly' },
    { category: 'Shopping', amount: 5000, period: 'monthly' },
    { category: 'Transportation', amount: 3000, period: 'monthly' },
    { category: 'Entertainment', amount: 2500, period: 'monthly' },
    { category: 'Rent', amount: 18000, period: 'monthly' },
  ];
  for (const b of demoBudgets) {
    runSql(
      'INSERT INTO budgets (id, user_id, category, amount, period, month, year) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [uuidv4(), demoUserId, b.category, b.amount, b.period, curMonth, curYear]
    );
  }

  // Savings Goals
  const demoGoals = [
    { title: 'Emergency Fund', target: 300000, current: 165000, monthly: 15000, date: fmtFuture(270), cat: 'Emergency' },
    { title: 'MacBook Pro M4', target: 180000, current: 112000, monthly: 12000, date: fmtFuture(180), cat: 'Tech' },
    { title: 'Ladakh Bike Trip', target: 65000, current: 42000, monthly: 5000, date: fmtFuture(120), cat: 'Travel' },
  ];
  for (const g of demoGoals) {
    runSql(
      `INSERT INTO savings_goals (id, user_id, title, target_amount, current_amount, monthly_contribution, target_date, category, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active')`,
      [uuidv4(), demoUserId, g.title, g.target, g.current, g.monthly, g.date, g.cat]
    );
  }

  // Debts & Loans
  const bikeLoanId = uuidv4();
  runSql(
    `INSERT INTO debts (id, user_id, type, person_or_institution, total_amount, paid_amount, interest_rate, emi_amount, due_date, notes, status)
     VALUES (?, ?, 'borrowed', 'HDFC Bike Loan', 120000, 48000, 9.5, 6500, ?, 'Monthly EMI auto-debit', 'active')`,
    [bikeLoanId, demoUserId, fmtFuture(5)]
  );
  runSql(
    'INSERT INTO debt_payments (id, debt_id, user_id, amount, payment_date, notes) VALUES (?, ?, ?, ?, ?, ?)',
    [uuidv4(), bikeLoanId, demoUserId, 6500, fmtDate(25), 'EMI #7']
  );
  runSql(
    `INSERT INTO debts (id, user_id, type, person_or_institution, total_amount, paid_amount, interest_rate, emi_amount, due_date, notes, status)
     VALUES (?, ?, 'lent', 'Rohan Verma', 15000, 5000, 0, 0, ?, 'Friend trip split', 'active')`,
    [uuidv4(), demoUserId, fmtFuture(14)]
  );

  // Subscriptions
  const demoSubs = [
    { name: 'Netflix', amount: 649, cycle: 'monthly', renewal: fmtFuture(4), cat: 'Entertainment' },
    { name: 'Spotify Duo', amount: 149, cycle: 'monthly', renewal: fmtFuture(9), cat: 'Entertainment' },
    { name: 'Amazon Prime', amount: 1499, cycle: 'yearly', renewal: fmtFuture(65), cat: 'Shopping' },
    { name: 'Jio Fiber Broadband', amount: 999, cycle: 'monthly', renewal: fmtFuture(2), cat: 'Electricity' },
  ];
  for (const s of demoSubs) {
    runSql(
      `INSERT INTO subscriptions (id, user_id, name, amount, billing_cycle, next_renewal_date, category, payment_method, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'UPI', 'active')`,
      [uuidv4(), demoUserId, s.name, s.amount, s.cycle, s.renewal, s.cat]
    );
  }

  // Notifications
  const demoNotifs = [
    { type: 'budget', title: 'Rent Budget at 100%', message: 'Your Rent budget (₹18,000) has reached 100% utilization this month.' },
    { type: 'subscription', title: 'Upcoming Renewal: Jio Fiber', message: 'Jio Fiber Broadband (₹999) renews in 2 days.' },
    { type: 'debt', title: 'EMI Reminder: HDFC Bike Loan', message: 'Your ₹6,500 EMI is due in 5 days.' },
    { type: 'savings', title: 'Savings Milestone Reached!', message: 'You have crossed 55% of your Emergency Fund goal (₹1,65,000 / ₹3,00,000).' },
  ];
  for (const n of demoNotifs) {
    runSql(
      'INSERT INTO notifications (id, user_id, type, title, message, is_read) VALUES (?, ?, ?, ?, ?, 0)',
      [uuidv4(), demoUserId, n.type, n.title, n.message]
    );
  }

  saveDatabase();
}
