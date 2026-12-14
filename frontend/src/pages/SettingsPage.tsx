import React, { useEffect, useState } from 'react';
import { Download, Bell, Check } from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { Notification, User } from '../types';

interface Props {
  user: User;
  onUpdateUser: (u: User) => void;
}

export const SettingsPage: React.FC<Props> = ({ user, onUpdateUser }) => {
  const [name, setName] = useState(user.name);
  const [currency, setCurrency] = useState(user.currency);
  const [theme, setTheme] = useState<'dark' | 'light'>(user.theme);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [savedMsg, setSavedMsg] = useState('');

  useEffect(() => {
    apiFetch<{ notifications: Notification[] }>('/analytics/notifications')
      .then((r) => setNotifications(r.notifications))
      .catch(console.error);
  }, []);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiFetch<{ user: User }>('/auth/profile', {
      method: 'PUT',
      body: JSON.stringify({ name, currency, theme }),
    });
    onUpdateUser(res.user);
    setSavedMsg('Profile updated!');
    setTimeout(() => setSavedMsg(''), 3000);
  };

  const handleBackup = async () => {
    const data = await apiFetch('/analytics/backup');
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `smartspend-backup-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const markAllRead = async () => {
    await apiFetch('/analytics/notifications/read-all', { method: 'PUT' });
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: 1 })));
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold">Profile & Settings</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">Manage your account preferences, currency, theme, and data backups</p>
      </div>

      <form onSubmit={handleSaveProfile} className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs text-slate-400 mb-1">Full Name</label>
            <input type="text" value={name} onChange={(e) => setName(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm" />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Default Currency</label>
            <select value={currency} onChange={(e) => setCurrency(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm">
              <option value="INR">INR (₹)</option>
              <option value="USD">USD ($)</option>
              <option value="EUR">EUR (€)</option>
              <option value="GBP">GBP (£)</option>
              <option value="JPY">JPY (¥)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Theme</label>
            <select value={theme} onChange={(e) => setTheme(e.target.value as any)} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm">
              <option value="dark">Dark Mode</option>
              <option value="light">Light Mode</option>
            </select>
          </div>
        </div>
        <div className="flex items-center justify-between pt-2">
          <span className="text-xs text-emerald-400">{savedMsg}</span>
          <div className="flex gap-2">
            <button type="button" onClick={handleBackup} className="px-4 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 text-sm font-medium flex items-center gap-1.5 cursor-pointer">
              <Download className="w-4 h-4" /> Backup JSON
            </button>
            <button type="submit" className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold cursor-pointer">
              Save Changes
            </button>
          </div>
        </div>
      </form>

      <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold flex items-center gap-2">
            <Bell className="w-4 h-4 text-indigo-400" /> Notifications
          </h2>
          <button onClick={markAllRead} className="text-xs text-indigo-400 hover:underline flex items-center gap-1 cursor-pointer">
            <Check className="w-3.5 h-3.5" /> Mark all read
          </button>
        </div>
        <div className="space-y-2">
          {notifications.map((n) => (
            <div key={n.id} className={`p-3 rounded-xl border ${n.is_read ? 'border-slate-200 dark:border-slate-800 opacity-60' : 'border-indigo-500/30 bg-indigo-500/5'}`}>
              <div className="text-sm font-medium">{n.title}</div>
              <div className="text-xs text-slate-400 mt-0.5">{n.message}</div>
            </div>
          ))}
          {notifications.length === 0 && <p className="text-sm text-slate-400">No notifications yet.</p>}
        </div>
      </div>
    </div>
  );
};
