const API_BASE =
  import.meta.env.VITE_API_URL ||
  (typeof window !== 'undefined' && window.location.hostname.includes('onrender.com')
    ? 'https://daily-spend-budget-tracker.onrender.com/api'
    : '/api');

export function getToken(): string | null {
  return localStorage.getItem('smartspend_token');
}

export function setToken(token: string): void {
  localStorage.setItem('smartspend_token', token);
}

export function clearToken(): void {
  localStorage.removeItem('smartspend_token');
}

export async function apiFetch<T = any>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string>),
  };
  if (!(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

const CURRENCY_SYMBOLS: Record<string, string> = {
  INR: '₹',
  USD: '$',
  EUR: '€',
  GBP: '£',
  JPY: '¥',
};

export function formatCurrency(amount: number, currency = 'INR'): string {
  const sym = CURRENCY_SYMBOLS[currency] || '₹';
  const locale = currency === 'INR' ? 'en-IN' : 'en-US';
  return `${sym}${Number(amount || 0).toLocaleString(locale, { maximumFractionDigits: 2 })}`;
}
