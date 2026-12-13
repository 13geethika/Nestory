# Nestwise — Enterprise Personal & Shared Household Finance

A full-stack personal and shared household finance platform organized into separate `frontend/` and `backend/` applications, backed by **PostgreSQL** (Neon-ready).

## Project Structure

```text
MoneySharingApp/
├── frontend/                 # React 19 + TypeScript + Vite SPA (Vercel-ready)
│   ├── src/
│   ├── public/
│   ├── index.html
│   ├── package.json
│   ├── vercel.json
│   ├── vite.config.ts
│   └── .env.example
├── backend/                  # Node.js HTTP + PostgreSQL (pg) REST API (Render-ready)
│   ├── server.mjs
│   ├── db.mjs
│   ├── auth.mjs
│   ├── workspaceService.mjs
│   ├── init-db.mjs
│   ├── migrate-sqlite-to-pg.mjs
│   ├── test-api.mjs
│   ├── dev-runner.mjs
│   ├── package.json
│   └── .env.example
└── package.json              # Root workspace scripts
```

## Prerequisites

- **Node.js v22.5+**
- **PostgreSQL database** (e.g., a free [Neon](https://neon.tech) PostgreSQL project, or a local PostgreSQL instance)

---

## Local Development Setup

1. Install dependencies:
   ```powershell
   cd MoneySharingApp
   npm install
   ```
2. Configure `backend/.env` from `backend/.env.example`:
   ```powershell
   Copy-Item backend\.env.example backend\.env
   ```
   Edit `backend/.env` and set `DATABASE_URL` to your Neon or local PostgreSQL connection string (for Neon, include `?sslmode=require`):
   ```dotenv
   DATABASE_URL=postgresql://USER:PASSWORD@HOST/DATABASE?sslmode=require
   ```
   > Startup intentionally fails with a clear error if `DATABASE_URL` is missing (there is no SQLite fallback).
3. Initialize the PostgreSQL schema (safe & idempotent; preserves existing data):
   ```powershell
   npm --prefix backend run db:init
   ```
   *(Optional one-time migration)* If you previously stored local accounts/transactions in `backend/data/nestwise.sqlite`, copy them into PostgreSQL without modifying or deleting the SQLite file:
   ```powershell
   npm --prefix backend run migrate:sqlite
   ```
4. Start frontend + backend together:
   ```powershell
   npm run dev:full
   ```
   - **Frontend (`http://localhost:5173`)**: Vite dev server proxies `/api/*` requests to `http://127.0.0.1:4000`.
   - **Backend (`http://127.0.0.1:4000`)**: Connects to `DATABASE_URL` with SSL (`sslmode=require`) and connection pooling.

---

## Deploying to Production (Neon PostgreSQL + Render Backend + Vercel Frontend)

### 1. Create a Neon PostgreSQL database

1. Sign in at [Neon](https://neon.tech) and create a new project (e.g. `nestwise`).
2. Copy the **Connection String** (the pooled endpoint ending in `-pooler...neon.tech/...?sslmode=require` works well with Render). Keep credentials secret—never commit them to Git.

### 2. Deploy the Backend (`backend/`) on Render

1. Create a new **Web Service** pointing to this repository.
2. Set **Root Directory** to `backend`.
3. Set **Build Command** to `npm install && npm run build` (installs `pg` and verifies all backend modules).
4. Set **Start Command** to `npm start` (runs `node server.mjs`, which verifies/initializes required tables and indexes cleanly on startup).
5. Ensure Node `>=22.5` is selected (configured in `backend/package.json` `"engines"`).
6. Add **Environment Variables** in Render:
   - `DATABASE_URL`: your Neon PostgreSQL connection string (`postgresql://...?sslmode=require`). *(Do not use an expired or suspended Render internal `dpg-...-a` hostname; if a database is suspended or unreachable, the API cleanly responds with HTTP `503` and an explanatory UI message).*
   - `FRONTEND_ORIGIN`: your Vercel URL, e.g. `https://your-app.vercel.app` (or comma-separated origins / `https://*.vercel.app`).
   - *(Optional free emails)* Add `GMAIL_USER` + `GMAIL_APP_PASSWORD` (or `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`) to deliver real welcome emails, 6-digit password-reset OTPs, and alert emails at zero cost. If omitted, Nestwise operates in built-in preview mode (`email_outbox`) and displays the OTP code in the UI during password reset.
7. Redeploy and verify `GET https://your-backend.onrender.com/api/health` returns:
   ```json
   { "ok": true, "database": "postgresql", "connected": true, "usersCount": 0, "uptimeSeconds": 12 }
   ```
   Data now persists in Neon across Render deploys and free-tier sleep/wake cycles.

### 3. Configure the Frontend on Vercel (`frontend/`)

1. In Vercel **Settings → General**:
   - Set **Root Directory** to `frontend`.
   - Framework Preset: **Vite** (`npm run build`, output directory `dist`).
2. In Vercel **Settings → Environment Variables**:
   - Set `VITE_API_URL` = `https://your-deployed-backend-url` *(no trailing slash)*.
3. Redeploy on Vercel. `frontend/vercel.json` handles SPA rewrites so `?invite=...` links open directly into Sign In / Create Account.

---

## Running Backend Tests

Provide a temporary/test PostgreSQL database via `TEST_DATABASE_URL` (or `DATABASE_URL` — tests run inside an isolated temporary PostgreSQL schema and drop only that temporary schema afterward):

```powershell
cd MoneySharingApp\backend
$env:TEST_DATABASE_URL="postgresql://USER:PASSWORD@localhost:5432/nestwise_test"
npm test
```
