# Nestwise — Enterprise Personal & Shared Household Finance

A full-stack personal and shared household finance platform organized into separate `frontend/` and `backend/` applications.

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
├── backend/                  # Node.js HTTP + node:sqlite REST API (Render/Railway-ready)
│   ├── server.mjs
│   ├── db.mjs
│   ├── auth.mjs
│   ├── workspaceService.mjs
│   ├── dev-runner.mjs
│   ├── package.json
│   └── .env.example
└── package.json              # Root workspace scripts
```

## Prerequisites

- **Node.js v22.5+** (tested on Node v24.14.0 — required for built-in `node:sqlite`).

---

## Running Locally

```powershell
cd MoneySharingApp
npm install
npm run dev:full
```

- **Frontend (`http://localhost:5173`)**: Vite dev server automatically proxies `/api/*` requests to `http://127.0.0.1:4000`.
- **Backend (`http://127.0.0.1:4000`)**: Persists data to `backend/data/nestwise.sqlite`.

---

## Deploying to Production (Vercel Frontend + Render/Railway Backend)

### 1. Deploy the Backend (`backend/`) first

Any Node 22.5+ host works with **zero external npm dependencies** (e.g., **Render** or **Railway**):

1. Create a new **Web Service** pointing to this repository.
2. Set **Root Directory** to `backend`.
3. Set **Build Command** to `npm install && npm run build` (runs syntax verification on all backend modules).
4. Set **Start Command** to `npm start` (runs `node server.mjs`).
5. Ensure Node `>=22.5` is selected (specified in `backend/package.json` `"engines"`).
6. Add Environment Variables:
   - `FRONTEND_ORIGIN`: your Vercel URL, e.g. `https://your-app.vercel.app` (or `*` while testing).
   - `NESTWISE_DB_PATH`: mount a persistent disk (e.g. `/var/data/nestwise.sqlite`) so SQLite data survives redeploys.
7. Copy your deployed backend URL (e.g. `https://nestwise-api.onrender.com`) and verify `GET https://nestwise-api.onrender.com/api/health` returns `{"ok":true,"database":"sqlite",...}`.

### 2. Update the Frontend on Vercel (`frontend/`)

1. In your Vercel project **Settings → General**:
   - Set **Root Directory** to `frontend`.
   - Framework Preset: **Vite** (`npm run build`, output directory `dist`).
2. In Vercel **Settings → Environment Variables**:
   - Add `VITE_API_URL` = `https://your-deployed-backend-url` *(no trailing slash)*.
3. Redeploy on Vercel. All `/api/*` requests from the browser now go straight to your deployed backend, and `frontend/vercel.json` handles SPA rewrites so copied `?invite=...` links open directly into Sign In / Create Account.
