export interface User {
  id: string;
  name: string;
  email: string;
  currency: string;
  theme: 'dark' | 'light';
  is_demo: boolean;
  avatar_url?: string | null;
}

export interface Transaction {
  id: string;
  type: 'income' | 'expense';
  amount: number;
  currency: string;
  category: string;
  payment_method: string;
  description: string;
  merchant: string;
  tags?: string;
  notes?: string;
  receipt_url?: string | null;
  is_recurring: number | boolean;
  recurring_interval?: string | null;
  transaction_date: string;
}

export interface Budget {
  id: string;
  category: string;
  amount: number;
  period: 'weekly' | 'monthly';
  spent: number;
  remaining: number;
  utilization: number;
}

export interface SavingsGoal {
  id: string;
  title: string;
  target_amount: number;
  current_amount: number;
  monthly_contribution: number;
  target_date: string | null;
  category: string;
  status: 'active' | 'completed';
}

export interface Debt {
  id: string;
  type: 'borrowed' | 'lent';
  person_or_institution: string;
  total_amount: number;
  paid_amount: number;
  interest_rate: number;
  emi_amount: number;
  due_date: string | null;
  notes?: string;
  status: 'active' | 'settled';
}

export interface Subscription {
  id: string;
  name: string;
  amount: number;
  billing_cycle: 'monthly' | 'yearly' | 'quarterly' | 'weekly';
  next_renewal_date: string;
  category: string;
  payment_method: string;
  status: 'active' | 'paused' | 'cancelled';
}

export interface Notification {
  id: string;
  type: string;
  title: string;
  message: string;
  is_read: number;
  created_at: string;
}
