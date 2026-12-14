import React, { useEffect, useState } from 'react';
import {
  LayoutDashboard,
  ArrowLeftRight,
  TrendingUp,
  PieChart,
  Target,
  CreditCard,
  RefreshCw,
  Sparkles,
  FileBarChart,
  Settings,
  LogOut,
  Sun,
  Moon,
  Menu,
  X,
  Wallet,
  Bell,
} from 'lucide-react';
import { apiFetch, clearToken, getToken, setToken } from './lib/api';
import type { Notification, User } from './types';
import { LandingPage } from './pages/LandingPage';
import { AuthPage } from './pages/AuthPage';
import { DashboardPage } from './pages/DashboardPage';
import { TransactionsPage } from './pages/TransactionsPage';
import { BudgetsPage } from './pages/BudgetsPage';
import { GoalsPage } from './pages/GoalsPage';
import { DebtsPage } from './pages/DebtsPage';
import { SubscriptionsPage } from './pages/SubscriptionsPage';
import { AIAssistantPage } from './pages/AIAssistantPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';

type Tab =
  | 'dashboard'
  | 'transactions'
  | 'income'
  | 'budgets'
  | 'goals'
  | 'debts'
  | 'subscriptions'
  | 'ai'
  | 'reports'
  | 'settings';

export function App() {
  const [user, setUser] = useState<User | null>(null);
  const [view, setView] = useState<'landing' | 'auth' | 'app'>('auth');
  const [tab, setTab] = useState<Tab>('dashboard');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [dark, setDark] = useState(true);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [notifOpen, setNotifOpen] = useState(false);

  const loadNotifications = () => {
    apiFetch<{ notifications: Notification[] }>('/analytics/notifications')
      .then((r) => setNotifications(r.notifications))
      .catch(() => {});
  };

  useEffect(() => {
    const token = getToken();
    if (token) {
      apiFetch<{ user: User }>('/auth/me')
        .then((res) => {
          setUser(res.user);
          setDark(res.user.theme !== 'light');
          setView('app');
          loadNotifications();
        })
        .catch(() => {
          clearToken();
        });
    }
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
  }, [dark]);

  const handleDemoLogin = async () => {
    try {
      const res = await apiFetch<{ token: string; user: User }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: 'demo@smartspend.app', password: 'Demo@1234' }),
      });
      setToken(res.token);
      setUser(res.user);
      setDark(res.user.theme !== 'light');
      setView('app');
    } catch {
      setView('auth');
    }
  };

  const handleLogout = () => {
    clearToken();
    setUser(null);
    setView('auth');
  };

  if (view === 'landing') {
    return <LandingPage onGetStarted={() => setView('auth')} onDemoLogin={handleDemoLogin} />;
  }

  if (view === 'auth' || !user) {
    return (
      <AuthPage
        onBack={() => setView('landing')}
        onSuccess={(u) => {
          setUser(u);
          setDark(u.theme !== 'light');
          setView('app');
        }}
      />
    );
  }

  const navItems: { id: Tab; label: string; icon: React.ElementType }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'transactions', label: 'Transactions', icon: ArrowLeftRight },
    { id: 'income', label: 'Income', icon: TrendingUp },
    { id: 'budgets', label: 'Budgets', icon: PieChart },
    { id: 'goals', label: 'Savings Goals', icon: Target },
    { id: 'debts', label: 'Debt Tracker', icon: CreditCard },
    { id: 'subscriptions', label: 'Subscriptions', icon: RefreshCw },
    { id: 'ai', label: 'AI Assistant', icon: Sparkles },
    { id: 'reports', label: 'Reports', icon: FileBarChart },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col transition-transform lg:static lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-500 to-emerald-400 flex items-center justify-center">
              <Wallet className="w-4 h-4 text-white" />
            </div>
            <span className="font-bold text-lg">Daily Spend</span>
          </div>
          <button onClick={() => setMobileOpen(false)} className="lg:hidden text-slate-400">
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setTab(item.id);
                  setMobileOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition cursor-pointer ${
                  active
                    ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60'
                }`}
              >
                <item.icon className="w-4 h-4" />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex items-center justify-between">
            <div className="truncate">
              <div className="text-sm font-semibold truncate">{user.name}</div>
              <div className="text-xs text-slate-400 truncate">{user.email}</div>
            </div>
            <button onClick={() => setDark(!dark)} className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-400 hover:text-white cursor-pointer" title="Toggle Theme">
              {dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
          <button
            onClick={handleLogout}
            className="w-full py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" /> Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-14 px-4 sm:px-6 border-b border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button onClick={() => setMobileOpen(true)} className="lg:hidden p-2 rounded-xl bg-slate-100 dark:bg-slate-800">
              <Menu className="w-5 h-5" />
            </button>
            <span className="font-bold lg:hidden">Daily Spend</span>
          </div>
          <div className="relative">
            <button
              onClick={() => {
                setNotifOpen(!notifOpen);
                if (!notifOpen) loadNotifications();
              }}
              className="relative p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-indigo-400 cursor-pointer"
              title="Notifications"
            >
              <Bell className="w-4 h-4" />
              {notifications.filter((n) => !n.is_read).length > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center">
                  {notifications.filter((n) => !n.is_read).length}
                </span>
              )}
            </button>
            {notifOpen && (
              <div className="absolute right-0 mt-2 w-80 max-h-96 overflow-y-auto rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-3 z-50 space-y-2">
                <div className="flex items-center justify-between px-1 pb-1 border-b border-slate-200 dark:border-slate-800">
                  <span className="text-xs font-semibold">Payment & Budget Alerts</span>
                  <button
                    onClick={async () => {
                      await apiFetch('/analytics/notifications/read-all', { method: 'PUT' });
                      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: 1 })));
                    }}
                    className="text-[11px] text-indigo-400 hover:underline cursor-pointer"
                  >
                    Mark all read
                  </button>
                </div>
                {notifications.length === 0 ? (
                  <p className="text-xs text-slate-400 py-4 text-center">No alerts right now.</p>
                ) : (
                  notifications.slice(0, 10).map((n) => (
                    <div key={n.id} className={`p-2.5 rounded-xl text-xs ${n.is_read ? 'opacity-60' : 'bg-indigo-500/10 border border-indigo-500/20'}`}>
                      <div className="font-semibold">{n.title}</div>
                      <div className="text-slate-400 mt-0.5">{n.message}</div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {tab === 'dashboard' && <DashboardPage currency={user.currency} />}
          {tab === 'transactions' && <TransactionsPage currency={user.currency} defaultType="all" />}
          {tab === 'income' && <TransactionsPage currency={user.currency} defaultType="income" />}
          {tab === 'budgets' && <BudgetsPage currency={user.currency} />}
          {tab === 'goals' && <GoalsPage currency={user.currency} />}
          {tab === 'debts' && <DebtsPage currency={user.currency} />}
          {tab === 'subscriptions' && <SubscriptionsPage currency={user.currency} />}
          {tab === 'ai' && <AIAssistantPage />}
          {tab === 'reports' && <ReportsPage currency={user.currency} />}
          {tab === 'settings' && (
            <SettingsPage
              user={user}
              onUpdateUser={(u) => {
                setUser(u);
                setDark(u.theme !== 'light');
              }}
            />
          )}
        </main>
      </div>
    </div>
  );
}

export default App;
