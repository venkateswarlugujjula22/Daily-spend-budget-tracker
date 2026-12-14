import React from 'react';
import { ArrowRight, ShieldCheck, Sparkles, TrendingUp, PieChart, Wallet, Bell } from 'lucide-react';

interface Props {
  onGetStarted: () => void;
  onDemoLogin: () => void;
}

export const LandingPage: React.FC<Props> = ({ onGetStarted, onDemoLogin }) => {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      <header className="border-b border-slate-800/80 backdrop-blur-md sticky top-0 z-30 bg-slate-950/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-emerald-400 flex items-center justify-center shadow-lg shadow-indigo-500/20">
              <Wallet className="w-5 h-5 text-white" />
            </div>
            <span className="text-xl font-bold tracking-tight">Daily Spend</span>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={onDemoLogin}
              className="px-4 py-2 text-sm font-medium text-slate-300 hover:text-white transition cursor-pointer"
            >
              Try Demo
            </button>
            <button
              onClick={onGetStarted}
              className="px-4 py-2 text-sm font-semibold rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white transition shadow-lg shadow-indigo-600/25 cursor-pointer"
            >
              Sign In
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-20 pb-16 text-center">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 text-xs font-medium mb-6">
            <Sparkles className="w-3.5 h-3.5" />
            AI-Powered Personal Finance & Expense Management
          </div>
          <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight bg-gradient-to-r from-white via-slate-200 to-indigo-300 bg-clip-text text-transparent max-w-4xl mx-auto leading-tight">
            Master Your Money with Intelligent Daily Insights
          </h1>
          <p className="mt-6 text-lg text-slate-400 max-w-2xl mx-auto">
            Track expenses, manage smart budgets, monitor debts & subscriptions, hit savings goals, and chat with an AI
            financial assistant grounded in your real transaction data.
          </p>
          <div className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-4">
            <button
              onClick={onGetStarted}
              className="w-full sm:w-auto px-7 py-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold flex items-center justify-center gap-2 shadow-xl shadow-indigo-600/30 transition cursor-pointer"
            >
              Get Started Free <ArrowRight className="w-4 h-4" />
            </button>
            <button
              onClick={onDemoLogin}
              className="w-full sm:w-auto px-7 py-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 font-semibold transition cursor-pointer"
            >
              Launch Live Demo
            </button>
          </div>
        </section>

        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            {
              icon: PieChart,
              title: 'Smart Budgets & Alerts',
              desc: 'Set category and monthly limits with automatic 50%, 75%, 90%, and 100% threshold alerts.',
            },
            {
              icon: Sparkles,
              title: 'AI Financial Assistant',
              desc: 'Ask natural questions about your spending, food costs, daily averages, and personalized savings.',
            },
            {
              icon: TrendingUp,
              title: 'Goals, Debts & Subscriptions',
              desc: 'Track EMIs, lent/borrowed money, recurring renewals, and savings milestones in one place.',
            },
            {
              icon: Bell,
              title: 'Proactive Notifications',
              desc: 'Stay ahead of upcoming bills, subscription renewals, and unusual spending patterns.',
            },
            {
              icon: Wallet,
              title: 'Multi-Currency & Export',
              desc: 'INR default with multi-currency support, CSV import, and one-click PDF & CSV reports.',
            },
            {
              icon: ShieldCheck,
              title: 'Bank-Grade Privacy',
              desc: 'Isolated user accounts, bcrypt hashing, JWT auth, and zero storage of bank PINs or CVVs.',
            },
          ].map((f) => (
            <div key={f.title} className="p-6 rounded-2xl bg-slate-900/60 border border-slate-800 hover:border-indigo-500/40 transition">
              <div className="w-11 h-11 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400 mb-4">
                <f.icon className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-semibold text-white mb-2">{f.title}</h3>
              <p className="text-sm text-slate-400 leading-relaxed">{f.desc}</p>
            </div>
          ))}
        </section>
      </main>

      <footer className="border-t border-slate-800/80 py-6 text-center text-xs text-slate-500">
        SmartSpend Personal Finance System &copy; {new Date().getFullYear()}
      </footer>
    </div>
  );
};
