import React, { useEffect, useState } from 'react';
import { Plus, Trash2, Target, CheckCircle2 } from 'lucide-react';
import { apiFetch, formatCurrency } from '../lib/api';
import type { SavingsGoal } from '../types';

export const GoalsPage: React.FC<{ currency: string }> = ({ currency }) => {
  const [goals, setGoals] = useState<SavingsGoal[]>([]);
  const [title, setTitle] = useState('');
  const [target, setTarget] = useState('');
  const [monthly, setMonthly] = useState('');
  const [targetDate, setTargetDate] = useState('');

  const load = () => {
    apiFetch<{ goals: SavingsGoal[] }>('/goals').then((r) => setGoals(r.goals)).catch(console.error);
  };

  useEffect(() => {
    load();
  }, []);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/goals', {
      method: 'POST',
      body: JSON.stringify({
        title,
        target_amount: Number(target),
        monthly_contribution: Number(monthly) || 0,
        target_date: targetDate || null,
      }),
    });
    setTitle('');
    setTarget('');
    setMonthly('');
    setTargetDate('');
    load();
  };

  const handleContribute = async (id: string) => {
    const amt = window.prompt('Enter contribution amount:');
    if (!amt || Number(amt) <= 0) return;
    await apiFetch(`/goals/${id}/contribute`, {
      method: 'POST',
      body: JSON.stringify({ amount: Number(amt) }),
    });
    load();
  };

  const handleDelete = async (id: string) => {
    await apiFetch(`/goals/${id}`, { method: 'DELETE' });
    load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Savings Goals</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">Plan and track your milestones—emergency fund, gadgets, travel & more</p>
      </div>

      <form onSubmit={handleAdd} className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <input type="text" required placeholder="Goal Title (e.g. Laptop)" value={title} onChange={(e) => setTitle(e.target.value)} className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm" />
        <input type="number" required min="1" placeholder="Target Amount" value={target} onChange={(e) => setTarget(e.target.value)} className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm" />
        <input type="number" min="0" placeholder="Monthly Contribution" value={monthly} onChange={(e) => setMonthly(e.target.value)} className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm" />
        <input type="date" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm" />
        <button type="submit" className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold flex items-center justify-center gap-1.5 cursor-pointer">
          <Plus className="w-4 h-4" /> Create Goal
        </button>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {goals.map((g) => {
          const pct = Math.min(100, Math.round((g.current_amount / g.target_amount) * 100));
          return (
            <div key={g.id} className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-indigo-500/10 text-indigo-400 flex items-center justify-center">
                    {g.status === 'completed' ? <CheckCircle2 className="w-5 h-5 text-emerald-400" /> : <Target className="w-4 h-4" />}
                  </div>
                  <div>
                    <h3 className="font-semibold">{g.title}</h3>
                    <span className="text-xs text-slate-400">{g.target_date ? `Target: ${g.target_date}` : 'No deadline'}</span>
                  </div>
                </div>
                <button onClick={() => handleDelete(g.id)} className="text-slate-400 hover:text-rose-400 cursor-pointer">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              <div className="text-sm flex justify-between">
                <span>Saved: <strong>{formatCurrency(g.current_amount, currency)}</strong></span>
                <span>Goal: <strong>{formatCurrency(g.target_amount, currency)}</strong></span>
              </div>
              <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div className="h-full bg-indigo-500 transition-all" style={{ width: `${pct}%` }} />
              </div>
              <div className="flex items-center justify-between pt-1">
                <span className="text-xs text-slate-400">{pct}% complete</span>
                <button onClick={() => handleContribute(g.id)} className="px-3 py-1.5 rounded-lg bg-emerald-600/15 text-emerald-400 hover:bg-emerald-600/25 text-xs font-medium cursor-pointer">
                  + Add Funds
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
