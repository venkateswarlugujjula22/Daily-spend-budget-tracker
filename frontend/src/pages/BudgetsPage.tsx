import React, { useEffect, useState } from 'react';
import { Plus, Trash2, AlertTriangle } from 'lucide-react';
import { apiFetch, formatCurrency } from '../lib/api';
import type { Budget, Transaction } from '../types';

const CATEGORIES = ['Food', 'Transportation', 'Education', 'Shopping', 'Rent', 'Electricity', 'Entertainment', 'Healthcare', 'Travel', 'Investments', 'Other expenses'];

export const BudgetsPage: React.FC<{ currency: string }> = ({ currency }) => {
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [monthlyExpenses, setMonthlyExpenses] = useState<Transaction[]>([]);
  const [category, setCategory] = useState('Food');
  const [amount, setAmount] = useState('');
  const [period, setPeriod] = useState<'monthly' | 'weekly'>('monthly');

  const load = () => {
    apiFetch<{ budgets: Budget[] }>(`/budgets?month=${month}&year=${year}`).then((r) => setBudgets(r.budgets)).catch(console.error);
    const monthStr = `${year}-${String(month).padStart(2, '0')}`;
    const startDate = `${monthStr}-01`;
    const endDate = `${monthStr}-31`;
    apiFetch<{ transactions: Transaction[] }>(`/transactions?type=expense&start_date=${startDate}&end_date=${endDate}`)
      .then((r) => setMonthlyExpenses(r.transactions))
      .catch(console.error);
  };

  useEffect(() => {
    load();
  }, [month, year]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/budgets', {
      method: 'POST',
      body: JSON.stringify({ category, amount: Number(amount), period }),
    });
    setAmount('');
    load();
  };

  const handleDelete = async (id: string) => {
    await apiFetch(`/budgets/${id}`, { method: 'DELETE' });
    load();
  };

  const categoryTotals = Object.entries(
    monthlyExpenses.reduce<Record<string, number>>((acc, tx) => {
      acc[tx.category] = (acc[tx.category] || 0) + tx.amount;
      return acc;
    }, {})
  ).sort((a, b) => b[1] - a[1]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Smart Budgets</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">Set category limits with automatic 50%, 75%, 90%, and 100% alerts</p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={month}
            onChange={(e) => setMonth(Number(e.target.value))}
            className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm"
          >
            {Array.from({ length: 12 }, (_, i) => (
              <option key={i + 1} value={i + 1}>
                {new Date(2025, i, 1).toLocaleString('en-US', { month: 'long' })}
              </option>
            ))}
          </select>
          <select
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm"
          >
            {[now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1].map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>
      </div>

      <form onSubmit={handleAdd} className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-wrap items-end gap-3">
        <div>
          <label className="block text-xs text-slate-400 mb-1">Category</label>
          <select value={category} onChange={(e) => setCategory(e.target.value)} className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm">
            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1">Limit Amount</label>
          <input type="number" required min="1" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="5000" className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm" />
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1">Period</label>
          <select value={period} onChange={(e) => setPeriod(e.target.value as any)} className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm">
            <option value="monthly">Monthly</option>
            <option value="weekly">Weekly</option>
          </select>
        </div>
        <button type="submit" className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold flex items-center gap-1.5 cursor-pointer">
          <Plus className="w-4 h-4" /> Set Budget
        </button>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {budgets.map((b) => {
          const barColor =
            b.utilization >= 100 ? 'bg-rose-500' : b.utilization >= 75 ? 'bg-amber-500' : 'bg-emerald-500';
          return (
            <div key={b.id} className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-semibold text-base">{b.category}</h3>
                  <span className="text-xs text-slate-400 capitalize">{b.period} budget</span>
                </div>
                <button onClick={() => handleDelete(b.id)} className="text-slate-400 hover:text-rose-400 cursor-pointer">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              <div className="flex justify-between text-sm">
                <span>Spent: <strong>{formatCurrency(b.spent, currency)}</strong></span>
                <span>Limit: <strong>{formatCurrency(b.amount, currency)}</strong></span>
              </div>
              <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div className={`h-full ${barColor} transition-all`} style={{ width: `${Math.min(100, b.utilization)}%` }} />
              </div>
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>{b.utilization}% utilized</span>
                <span>Remaining: {formatCurrency(b.remaining, currency)}</span>
              </div>
              {b.utilization >= 75 && (
                <div className="flex items-center gap-1.5 text-xs text-amber-400">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  {b.utilization >= 100 ? 'Budget exceeded!' : 'Approaching budget limit'}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3">
        <h2 className="text-base font-semibold">Category-wise Spending</h2>
        {categoryTotals.length === 0 ? (
          <p className="text-sm text-slate-400">No category spending for this month.</p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {categoryTotals.map(([cat, total]) => (
              <div key={cat} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <span className="text-sm font-medium">{cat}</span>
                <span className="text-sm font-bold text-rose-400">{formatCurrency(total, currency)}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold">Monthly Spent List</h2>
            <p className="text-xs text-slate-400">All expenses recorded this month</p>
          </div>
          <span className="text-sm font-bold text-rose-400">
            Total: {formatCurrency(monthlyExpenses.reduce((s, t) => s + t.amount, 0), currency)}
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-400 uppercase">
              <tr>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Merchant / Description</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Method</th>
                <th className="px-4 py-3 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {monthlyExpenses.map((tx) => (
                <tr key={tx.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="px-4 py-3 whitespace-nowrap text-slate-400">{tx.transaction_date}</td>
                  <td className="px-4 py-3 font-medium">{tx.merchant || tx.description || tx.category}</td>
                  <td className="px-4 py-3">
                    <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs">{tx.category}</span>
                  </td>
                  <td className="px-4 py-3 text-slate-400">{tx.payment_method}</td>
                  <td className="px-4 py-3 text-right font-semibold text-rose-400">-{formatCurrency(tx.amount, currency)}</td>
                </tr>
              ))}
              {monthlyExpenses.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-slate-400">
                    No expenses recorded this month yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
