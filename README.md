# Nestwise — Enterprise Personal & Shared Household Finance

A production-ready full-stack web application built with **React 19 + TypeScript + Vite**, backed by a **Node.js REST API + SQLite database** (`node:sqlite`).

## Architecture

- **Frontend (`src/`)**: React 19, TypeScript, CSS Modules with Light/Dark/System design tokens (`src/styles/tokens.css`), Recharts visualizations, and REST integration (`src/lib/apiClient.ts`).
- **Backend (`backend/`)**:
  - `backend/server.mjs`: Native Node HTTP REST API (`/api/*`) + static production asset server (`dist/`).
  - `backend/db.mjs`: Relational SQLite schema (`backend/data/nestwise.sqlite`) using Node's built-in `node:sqlite` (`DatabaseSync`) with foreign keys, WAL mode, and atomic transactions.
  - `backend/auth.mjs`: Salted `scrypt` password hashing (`timingSafeEqual`) and bearer session tokens.
  - `backend/workspaceService.mjs`: Workspace hydration, multi-tenant personal/household scoping, and server-side budget threshold & goal completion alerts.

## Prerequisites

- **Node.js v22.5+** (tested on Node v24.14.0 — required for built-in `node:sqlite`).

## How to Run

### Option 1: Development mode (API server + Vite HMR)

```bash
npm install
npm run dev:full
```

- Frontend runs on `http://localhost:5173` (automatically proxies `/api/*` requests to port `4000`).
- Backend REST API runs on `http://127.0.0.1:4000`.

You can also start them in two separate terminals:

```bash
# Terminal 1 (Backend API)
npm run server

# Terminal 2 (Frontend Vite dev server)
npm run dev
```

### Option 2: Production build (Single server)

```bash
npm install
npm run start
```

This builds `dist/` (`tsc -b && vite build`) and launches `node backend/server.mjs` on `http://127.0.0.1:4000`, serving both the compiled frontend and `/api/*` endpoints from one process.

## Getting Started in the App

1. Open the app in your browser and switch to **Create account** to register your workspace (data is saved persistently to `backend/data/nestwise.sqlite`).
2. Add transactions, monthly category budgets, savings goals, or create a shared household group and invite a second registered account by email.
