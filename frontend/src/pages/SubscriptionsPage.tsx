import React, { useEffect, useState } from 'react';
import { Plus, Trash2, RefreshCw } from 'lucide-react';
import { apiFetch, formatCurrency } from '../lib/api';
import type { Subscription } from '../types';

export const SubscriptionsPage: React.FC<{ currency: string }> = ({ currency }) => {
  const [subs, setSubs] = useState<Subscription[]>([]);
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [cycle, setCycle] = useState<'monthly' | 'yearly'>('monthly');
  const [renewal, setRenewal] = useState(new Date().toISOString().split('T')[0]);

  const load = () => {
    apiFetch<{ subscriptions: Subscription[] }>('/subscriptions').then((r) => setSubs(r.subscriptions)).catch(console.error);
  };

  useEffect(() => {
    load();
  }, []);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/subscriptions', {
      method: 'POST',
      body: JSON.stringify({ name, amount: Number(amount), billing_cycle: cycle, next_renewal_date: renewal }),
    });
    setName('');
    setAmount('');
    load();
  };

  const handleDelete = async (id: string) => {
    await apiFetch(`/subscriptions/${id}`, { method: 'DELETE' });
    load();
  };

  const monthlyTotal = subs.reduce((acc, s) => acc + (s.billing_cycle === 'yearly' ? s.amount / 12 : s.amount), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">Subscriptions</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">Track recurring bills, OTT platforms, and upcoming renewal dates</p>
        </div>
        <div className="px-4 py-2 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 text-sm font-semibold">
          Est. Monthly Cost: {formatCurrency(monthlyTotal, currency)}
        </div>
      </div>

      <form onSubmit={handleAdd} className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <input type="text" required placeholder="Service (e.g. Netflix)" value={name} onChange={(e) => setName(e.target.value)} className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm" />
        <input type="number" required min="1" placeholder="Amount" value={amount} onChange={(e) => setAmount(e.target.value)} className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm" />
        <select value={cycle} onChange={(e) => setCycle(e.target.value as any)} className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm">
          <option value="monthly">Monthly</option>
          <option value="yearly">Yearly</option>
        </select>
        <input type="date" required value={renewal} onChange={(e) => setRenewal(e.target.value)} className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm" />
        <button type="submit" className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold flex items-center justify-center gap-1.5 cursor-pointer">
          <Plus className="w-4 h-4" /> Add Subscription
        </button>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {subs.map((s) => (
          <div key={s.id} className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-purple-500/10 text-purple-400 flex items-center justify-center">
                <RefreshCw className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-semibold">{s.name}</h3>
                <p className="text-xs text-slate-400 capitalize">{s.billing_cycle} • Renews {s.next_renewal_date}</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <span className="font-bold">{formatCurrency(s.amount, currency)}</span>
              <button onClick={() => handleDelete(s.id)} className="text-slate-400 hover:text-rose-400 cursor-pointer">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
