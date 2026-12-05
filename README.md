# Nestwise — Shared Household & Personal Finance Dashboard

A calm, responsive desktop web application for couples and families to track personal finances, manage a shared household budget, monitor savings goals, and split group expenses.

## Tech Stack

- **React 19 + TypeScript + Vite**
- **CSS Modules & Design Tokens** (`src/styles/tokens.css`, `src/styles/global.css`)
- **Recharts** for cash-flow and category spending visualizations
- **Supabase** (`@supabase/supabase-js` + PostgreSQL RLS schema in `supabase/schema.sql`)

## Getting Started

```bash
npm install
npm run dev
```

Nestwise runs immediately with realistic Canadian-dollar (`CA$`) sample data and includes an inline **CA$ / ₹ INR** switcher so both currencies can be previewed cleanly.

## Optional Supabase Setup

1. Copy `.env.example` to `.env` and fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
2. Run `supabase/schema.sql` in your Supabase SQL Editor to create the tables and Row Level Security (RLS) policies enforcing private `personal` vs. shared `household` transaction visibility.
