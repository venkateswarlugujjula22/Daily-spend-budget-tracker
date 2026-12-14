import React, { useEffect, useState } from 'react';
import { Plus, Trash2, CheckCircle } from 'lucide-react';
import { apiFetch, formatCurrency } from '../lib/api';
import type { Debt } from '../types';

export const DebtsPage: React.FC<{ currency: string }> = ({ currency }) => {
  const [debts, setDebts] = useState<Debt[]>([]);
  const [type, setType] = useState<'borrowed' | 'lent'>('borrowed');
  const [person, setPerson] = useState('');
  const [amount, setAmount] = useState('');
  const [interest, setInterest] = useState('0');
  const [emi, setEmi] = useState('0');
  const [dueDate, setDueDate] = useState('');

  const load = () => {
    apiFetch<{ debts: Debt[] }>('/debts').then((r) => setDebts(r.debts)).catch(console.error);
  };

  useEffect(() => {
    load();
  }, []);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/debts', {
      method: 'POST',
      body: JSON.stringify({
        type,
        person_or_institution: person,
        total_amount: Number(amount),
        interest_rate: Number(interest),
        emi_amount: Number(emi),
        due_date: dueDate || null,
      }),
    });
    setPerson('');
    setAmount('');
    load();
  };

  const handlePay = async (id: string) => {
    const amt = window.prompt('Enter repayment amount:');
    if (!amt || Number(amt) <= 0) return;
    await apiFetch(`/debts/${id}/pay`, { method: 'POST', body: JSON.stringify({ amount: Number(amt) }) });
    load();
  };

  const handleDelete = async (id: string) => {
    await apiFetch(`/debts/${id}`, { method: 'DELETE' });
    load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Debt & Loan Tracker</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">Track borrowed loans, EMIs, lent money, and repayment progress</p>
      </div>

      <form onSubmit={handleAdd} className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
        <div>
          <label className="block text-xs text-slate-400 mb-1">Type</label>
          <select value={type} onChange={(e) => setType(e.target.value as any)} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm">
            <option value="borrowed">Borrowed</option>
            <option value="lent">Lent</option>
          </select>
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1">Person / Bank</label>
          <input type="text" required placeholder="e.g. HDFC / Friend" value={person} onChange={(e) => setPerson(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm" />
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1">Total Amount</label>
          <input type="number" required min="1" placeholder="Total Amount" value={amount} onChange={(e) => setAmount(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm" />
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1">Interest %</label>
          <input type="number" step="0.1" placeholder="0" value={interest} onChange={(e) => setInterest(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm" />
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1">Due Date</label>
          <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm" />
        </div>
        <button type="submit" className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold flex items-center justify-center gap-1.5 cursor-pointer h-[38px]">
          <Plus className="w-4 h-4" /> Add Record
        </button>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {debts.map((d) => {
          const remaining = Math.max(0, d.total_amount - d.paid_amount);
          const pct = Math.min(100, Math.round((d.paid_amount / d.total_amount) * 100));
          return (
            <div key={d.id} className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex items-start justify-between">
                <div>
                  <span className={`text-xs font-semibold uppercase px-2 py-0.5 rounded-md ${d.type === 'borrowed' ? 'bg-rose-500/10 text-rose-400' : 'bg-emerald-500/10 text-emerald-400'}`}>
                    {d.type}
                  </span>
                  <h3 className="font-semibold text-base mt-1">{d.person_or_institution}</h3>
                  <p className="text-xs text-slate-400">Interest: {d.interest_rate}% • EMI: {formatCurrency(d.emi_amount, currency)}</p>
                </div>
                <button onClick={() => handleDelete(d.id)} className="text-slate-400 hover:text-rose-400 cursor-pointer">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              <div className="flex justify-between text-sm">
                <span>Paid: <strong>{formatCurrency(d.paid_amount, currency)}</strong></span>
                <span>Remaining: <strong>{formatCurrency(remaining, currency)}</strong></span>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div className="h-full bg-emerald-500" style={{ width: `${pct}%` }} />
              </div>
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>
                  {d.due_date ? (() => {
                    const diff = Math.ceil((new Date(d.due_date).getTime() - new Date().setHours(0, 0, 0, 0)) / (1000 * 3600 * 24));
                    if (diff === 0) return <span className="text-amber-400 font-semibold">Due today! ({d.due_date})</span>;
                    if (diff > 0) return `Due in ${diff} day${diff === 1 ? '' : 's'} (${d.due_date})`;
                    return <span className="text-rose-400">Overdue by {Math.abs(diff)} day{Math.abs(diff) === 1 ? '' : 's'}</span>;
                  })() : 'No due date'}
                </span>
                {d.status === 'settled' ? (
                  <span className="text-emerald-400 flex items-center gap-1"><CheckCircle className="w-3.5 h-3.5" /> Settled</span>
                ) : (
                  <button onClick={() => handlePay(d.id)} className="px-3 py-1.5 rounded-lg bg-indigo-600/15 text-indigo-400 hover:bg-indigo-600/25 font-medium cursor-pointer">
                    Record Payment
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
