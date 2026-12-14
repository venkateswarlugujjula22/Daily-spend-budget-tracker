import React, { useEffect, useState } from 'react';
import { Download, FileText } from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { apiFetch, formatCurrency } from '../lib/api';
import type { Transaction } from '../types';

export const ReportsPage: React.FC<{ currency: string }> = ({ currency }) => {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [range, setRange] = useState<'all' | 'monthly' | 'weekly'>('monthly');

  useEffect(() => {
    apiFetch<{ transactions: Transaction[] }>('/transactions?limit=500')
      .then((r) => setTransactions(r.transactions))
      .catch(console.error);
  }, []);

  const filtered = transactions.filter((t) => {
    if (range === 'all') return true;
    const d = new Date(t.transaction_date);
    const now = new Date();
    if (range === 'monthly') return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    const diffDays = (now.getTime() - d.getTime()) / (1000 * 3600 * 24);
    return diffDays <= 7;
  });

  const totalIncome = filtered.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const totalExpense = filtered.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);

  const exportCSV = () => {
    const headers = ['Date', 'Type', 'Category', 'Merchant', 'Payment Method', 'Amount', 'Description'];
    const rows = filtered.map((t) => [
      t.transaction_date,
      t.type,
      t.category,
      `"${(t.merchant || '').replace(/"/g, '""')}"`,
      t.payment_method,
      t.amount,
      `"${(t.description || '').replace(/"/g, '""')}"`,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `smartspend-report-${range}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportPDF = () => {
    const doc = new jsPDF();
    doc.setFontSize(18);
    doc.text('SmartSpend Financial Report', 14, 20);
    doc.setFontSize(11);
    doc.text(`Period: ${range.toUpperCase()} | Income: ${formatCurrency(totalIncome, currency)} | Expenses: ${formatCurrency(totalExpense, currency)}`, 14, 28);

    autoTable(doc, {
      startY: 35,
      head: [['Date', 'Type', 'Category', 'Merchant', 'Method', 'Amount']],
      body: filtered.map((t) => [
        t.transaction_date,
        t.type,
        t.category,
        t.merchant || '-',
        t.payment_method,
        formatCurrency(t.amount, currency),
      ]),
    });

    doc.save(`smartspend-report-${range}.pdf`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Analytics & Reports</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">Generate and download financial reports in CSV and PDF</p>
        </div>
        <div className="flex items-center gap-2">
          <select value={range} onChange={(e) => setRange(e.target.value as any)} className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm">
            <option value="weekly">Last 7 Days</option>
            <option value="monthly">This Month</option>
            <option value="all">All Time</option>
          </select>
          <button onClick={exportCSV} className="px-4 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-sm font-medium flex items-center gap-1.5 cursor-pointer">
            <Download className="w-4 h-4" /> CSV
          </button>
          <button onClick={exportPDF} className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold flex items-center gap-1.5 cursor-pointer">
            <FileText className="w-4 h-4" /> PDF
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="text-xs text-slate-400">Total Income</div>
          <div className="text-2xl font-bold text-emerald-400 mt-1">{formatCurrency(totalIncome, currency)}</div>
        </div>
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="text-xs text-slate-400">Total Expenses</div>
          <div className="text-2xl font-bold text-rose-400 mt-1">{formatCurrency(totalExpense, currency)}</div>
        </div>
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="text-xs text-slate-400">Net Savings</div>
          <div className="text-2xl font-bold text-indigo-400 mt-1">{formatCurrency(totalIncome - totalExpense, currency)}</div>
        </div>
      </div>
    </div>
  );
};
