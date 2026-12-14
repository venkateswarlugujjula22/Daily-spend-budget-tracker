# SmartSpend – AI-Powered Personal Finance & Expense Management System

A full-stack personal finance and expense management web application built with **React, TypeScript, Tailwind CSS, Recharts, Node.js, Express, and SQLite/PostgreSQL**.

## Features

- **Authentication**: Registration, Login, Logout, Google Sign-In, Forgot/Reset Password, JWT-protected routes, and an isolated Demo Account (`demo@smartspend.app` / `Demo@1234`).
- **Advanced Dashboard**: Total balance, monthly income/expenses, savings rate, outstanding debts, budget utilization, daily spending, and interactive Recharts visualizations.
- **Income & Expense Management**: Full CRUD, search & filtering, receipt uploads, recurring transactions, and CSV import.
- **Smart Budgets**: Monthly/weekly category budgets with automatic 50%, 75%, 90%, and 100% threshold alerts.
- **Savings Goals, Debt & Loan Tracker, Subscriptions**: Track milestones, EMIs, repayments, and upcoming renewals.
- **AI Financial Assistant**: Natural-language Q&A grounded in your actual database transactions.
- **Reports & Backup**: Export financial reports in **CSV** and **PDF**, plus JSON backup/restore.

## Local Development

### 1. Backend
```bash
cd backend
cp .env.example .env
npm install
npm run dev
```
The backend runs on `http://localhost:5000` and automatically initializes `data/smartspend.db` with the demo account and default categories.

### 2. Frontend
```bash
cd frontend
npm install
npm run dev
```
The frontend runs on `http://localhost:5173` and proxies `/api` and `/uploads` to `http://localhost:5000`.

## Production Deployment

1. Provision a PostgreSQL or Supabase database using `backend/schema.sql`.
2. Set `JWT_SECRET`, `CORS_ORIGIN`, and `DATABASE_URL` in `backend/.env`.
3. Build both projects:
   - Backend: `cd backend && npm run build && npm start`
   - Frontend: `cd frontend && npm run build` (serve `dist/` via Vercel, Netlify, or Nginx).
