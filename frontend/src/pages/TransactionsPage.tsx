import React, { useEffect, useState } from 'react';
import { Plus, Search, Trash2, Upload, Receipt, Edit2 } from 'lucide-react';
import { apiFetch, formatCurrency } from '../lib/api';
import type { Transaction } from '../types';

const EXPENSE_CATS = ['Food', 'Transportation', 'Education', 'Shopping', 'Rent', 'Electricity', 'Entertainment', 'Healthcare', 'Travel', 'Investments', 'Other expenses'];
const INCOME_CATS = ['Salary', 'Business', 'Freelancing', 'Other income'];
const METHODS = ['UPI', 'Cash', 'Credit card', 'Debit card', 'Bank transfer'];

interface Props {
  currency: string;
  defaultType?: 'expense' | 'income' | 'all';
}

export const TransactionsPage: React.FC<Props> = ({ currency, defaultType = 'all' }) => {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'expense' | 'income'>(defaultType);
  const [catFilter, setCatFilter] = useState('all');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [type, setType] = useState<'expense' | 'income'>(defaultType === 'income' ? 'income' : 'expense');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState(defaultType === 'income' ? 'Salary' : 'Food');
  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [merchant, setMerchant] = useState('');
  const [description, setDescription] = useState('');
  const [txDate, setTxDate] = useState(new Date().toISOString().split('T')[0]);
  const [isRecurring, setIsRecurring] = useState(false);
  const [receiptFile, setReceiptFile] = useState<File | null>(null);

  const load = () => {
    const params = new URLSearchParams();
    if (typeFilter !== 'all') params.set('type', typeFilter);
    if (catFilter !== 'all') params.set('category', catFilter);
    if (search) params.set('search', search);
    apiFetch<{ transactions: Transaction[] }>(`/transactions?${params.toString()}`)
      .then((res) => setTransactions(res.transactions))
      .catch(console.error);
  };

  useEffect(() => {
    setTypeFilter(defaultType);
  }, [defaultType]);

  useEffect(() => {
    load();
  }, [typeFilter, catFilter, search]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editingId) {
      await apiFetch(`/transactions/${editingId}`, {
        method: 'PUT',
        body: JSON.stringify({
          type,
          amount: Number(amount),
          category,
          payment_method: paymentMethod,
          merchant,
          description,
          transaction_date: txDate,
          is_recurring: isRecurring,
        }),
      });
    } else {
      const form = new FormData();
      form.append('type', type);
      form.append('amount', amount);
      form.append('category', category);
      form.append('payment_method', paymentMethod);
      form.append('merchant', merchant);
      form.append('description', description);
      form.append('transaction_date', txDate);
      form.append('is_recurring', String(isRecurring));
      if (receiptFile) form.append('receipt', receiptFile);
      await apiFetch('/transactions', { method: 'POST', body: form });
    }
    setShowForm(false);
    setEditingId(null);
    setAmount('');
    setMerchant('');
    setDescription('');
    setReceiptFile(null);
    load();
  };

  const handleEdit = (tx: Transaction) => {
    setEditingId(tx.id);
    setType(tx.type);
    setAmount(String(tx.amount));
    setCategory(tx.category);
    setPaymentMethod(tx.payment_method);
    setMerchant(tx.merchant || '');
    setDescription(tx.description || '');
    setTxDate(tx.transaction_date);
    setIsRecurring(Boolean(tx.is_recurring));
    setShowForm(true);
  };

  const handleDelete = async (id: string) => {
    await apiFetch(`/transactions/${id}`, { method: 'DELETE' });
    load();
  };

  const handleCsvImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const lines = text.split(/\r?\n/).filter(Boolean).slice(1);
    const rows = lines.map((line) => {
      const [transaction_date, txType, cat, amt, desc, merch] = line.split(',');
      return { transaction_date, type: txType?.trim(), category: cat?.trim(), amount: Number(amt), description: desc?.trim(), merchant: merch?.trim() };
    });
    await apiFetch('/transactions/import-csv', { method: 'POST', body: JSON.stringify({ rows }) });
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">{defaultType === 'income' ? 'Income Management' : 'Transactions'}</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">Add, edit, search, and import your financial records</p>
        </div>
        <div className="flex items-center gap-2">
          <label className="px-3.5 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-xs font-medium flex items-center gap-1.5 cursor-pointer">
            <Upload className="w-3.5 h-3.5" /> Import CSV
            <input type="file" accept=".csv" onChange={handleCsvImport} className="hidden" />
          </label>
          <button
            onClick={() => {
              setEditingId(null);
              setShowForm(!showForm);
            }}
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Add {type === 'income' ? 'Income' : 'Transaction'}
          </button>
        </div>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <select
            value={type}
            onChange={(e) => {
              const t = e.target.value as 'expense' | 'income';
              setType(t);
              setCategory(t === 'income' ? 'Salary' : 'Food');
            }}
            className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm"
          >
            <option value="expense">Expense</option>
            <option value="income">Income</option>
          </select>
          <input
            type="number"
            required
            min="1"
            step="0.01"
            placeholder="Amount"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm"
          >
            {(type === 'income' ? INCOME_CATS : EXPENSE_CATS).map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <select
            value={paymentMethod}
            onChange={(e) => setPaymentMethod(e.target.value)}
            className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm"
          >
            {METHODS.map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
          <input
            type="text"
            placeholder="Merchant / Source"
            value={merchant}
            onChange={(e) => setMerchant(e.target.value)}
            className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm"
          />
          <input
            type="text"
            placeholder="Description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm"
          />
          <input
            type="date"
            value={txDate}
            onChange={(e) => setTxDate(e.target.value)}
            className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm"
          />
          {!editingId && (
            <input
              type="file"
              accept="image/*,.pdf"
              onChange={(e) => setReceiptFile(e.target.files?.[0] || null)}
              className="px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs"
            />
          )}
          <label className="flex items-center gap-2 text-sm text-slate-400">
            <input type="checkbox" checked={isRecurring} onChange={(e) => setIsRecurring(e.target.checked)} />
            Recurring monthly
          </label>
          <div className="sm:col-span-2 lg:col-span-3 flex justify-end gap-2">
            <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 text-sm cursor-pointer">
              Cancel
            </button>
            <button type="submit" className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold cursor-pointer">
              {editingId ? 'Update' : 'Save'}
            </button>
          </div>
        </form>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search merchant, description, category..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm"
          />
        </div>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as any)}
          className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm"
        >
          <option value="all">All Types</option>
          <option value="expense">Expenses</option>
          <option value="income">Income</option>
        </select>
        <select
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value)}
          className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm"
        >
          <option value="all">All Categories</option>
          {[...EXPENSE_CATS, ...INCOME_CATS].map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </div>

      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-400 uppercase">
            <tr>
              <th className="px-4 py-3">Date</th>
              <th className="px-4 py-3">Merchant / Desc</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">Method</th>
              <th className="px-4 py-3 text-right">Amount</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {transactions.map((tx) => (
              <tr key={tx.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                <td className="px-4 py-3 whitespace-nowrap text-slate-400">{tx.transaction_date}</td>
                <td className="px-4 py-3">
                  <div className="font-medium">{tx.merchant || tx.description || tx.category}</div>
                  {tx.description && tx.merchant && <div className="text-xs text-slate-400">{tx.description}</div>}
                </td>
                <td className="px-4 py-3">
                  <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs">{tx.category}</span>
                </td>
                <td className="px-4 py-3 text-slate-400">{tx.payment_method}</td>
                <td className={`px-4 py-3 text-right font-semibold ${tx.type === 'income' ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {tx.type === 'income' ? '+' : '-'}
                  {formatCurrency(tx.amount, currency)}
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="inline-flex items-center gap-2">
                    {tx.receipt_url && (
                      <a href={tx.receipt_url} target="_blank" rel="noreferrer" className="text-indigo-400 hover:text-indigo-300" title="View Receipt">
                        <Receipt className="w-4 h-4" />
                      </a>
                    )}
                    <button onClick={() => handleEdit(tx)} className="text-slate-400 hover:text-white cursor-pointer">
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button onClick={() => handleDelete(tx.id)} className="text-slate-400 hover:text-rose-400 cursor-pointer">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {transactions.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                  No transactions found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
