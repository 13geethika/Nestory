import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Pool } from 'pg';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LOCAL_ENV_PATH = path.join(__dirname, '.env');

export const DEFAULT_OVERVIEW_WIDGETS = [
  { id: 'summary', enabled: true },
  { id: 'expense_pie', enabled: true },
  { id: 'goal_preview', enabled: true },
  { id: 'recent_tx', enabled: true },
  { id: 'budget_preview', enabled: false },
  { id: 'splits_preview', enabled: false },
];

export function loadLocalEnv() {
  if (process.env.NESTWISE_DISABLE_DOTENV === '1') return;
  if (fs.existsSync(LOCAL_ENV_PATH) && typeof process.loadEnvFile === 'function') {
    try {
      process.loadEnvFile(LOCAL_ENV_PATH);
    } catch {
      // ignore invalid or unreadable local .env
    }
  }
}

function resolveSslConfig(connectionString) {
  const lower = connectionString.toLowerCase();
  if (lower.includes('sslmode=disable')) {
    return false;
  }
  const isLocalHost =
    lower.includes('@localhost') ||
    lower.includes('://localhost') ||
    lower.includes('@127.0.0.1') ||
    lower.includes('://127.0.0.1');

  if (isLocalHost && !lower.includes('sslmode=require') && process.env.PGSSLMODE !== 'require') {
    return false;
  }

  return {
    rejectUnauthorized: process.env.PG_SSL_REJECT_UNAUTHORIZED === 'true',
  };
}

export function createPgPool(connectionString = process.env.DATABASE_URL, options = {}) {
  loadLocalEnv();
  const resolvedUrl = (connectionString ?? process.env.DATABASE_URL ?? '').trim();
  if (!resolvedUrl) {
    throw new Error(
      'Missing DATABASE_URL environment variable. Configure a PostgreSQL connection string (e.g. Neon) in backend/.env or Render environment variables.'
    );
  }

  const pool = new Pool({
    connectionString: resolvedUrl,
    ssl: resolveSslConfig(resolvedUrl),
    max: Number(process.env.PG_POOL_MAX || 10),
    idleTimeoutMillis: Number(process.env.PG_IDLE_TIMEOUT_MS || 30_000),
    connectionTimeoutMillis: Number(process.env.PG_CONNECTION_TIMEOUT_MS || 10_000),
    ...(options.searchPath ? { options: `-c search_path=${options.searchPath}` } : {}),
  });

  pool.on('error', (err) => {
    console.error('[Nestwise PostgreSQL pool error]', err.message);
  });

  return pool;
}

export async function ensureSchema(dbOrClient) {
  await dbOrClient.query(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      first_name TEXT NOT NULL,
      initials TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      preferred_currency TEXT NOT NULL DEFAULT 'CAD' CHECK (preferred_currency IN ('CAD', 'INR')),
      language TEXT NOT NULL DEFAULT 'en' CHECK (language IN ('en', 'hi', 'te', 'fr')),
      theme TEXT NOT NULL DEFAULT 'system' CHECK (theme IN ('system', 'light', 'dark')),
      overview_widgets_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_lower ON users (LOWER(email));

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

    CREATE TABLE IF NOT EXISTS households (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      country TEXT NOT NULL DEFAULT 'CA' CHECK (country IN ('CA', 'IN')),
      currency TEXT NOT NULL DEFAULT 'CAD' CHECK (currency IN ('CAD', 'INR')),
      created_by TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS household_members (
      household_id TEXT NOT NULL REFERENCES households(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('owner', 'member')),
      joined_at TEXT NOT NULL,
      PRIMARY KEY (household_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS invitations (
      id TEXT PRIMARY KEY,
      household_id TEXT NOT NULL REFERENCES households(id) ON DELETE CASCADE,
      email TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('owner', 'member')),
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined')),
      invited_by TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_invitations_email_lower ON invitations (LOWER(email));
    CREATE INDEX IF NOT EXISTS idx_invitations_hh ON invitations(household_id);

    CREATE TABLE IF NOT EXISTS custom_categories (
      id TEXT PRIMARY KEY,
      owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      kind TEXT NOT NULL CHECK (kind IN ('expense', 'income')),
      icon TEXT NOT NULL,
      color TEXT NOT NULL,
      archived BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_custom_categories_owner ON custom_categories(owner_id);

    CREATE TABLE IF NOT EXISTS budget_plans (
      id TEXT PRIMARY KEY,
      household_id TEXT REFERENCES households(id) ON DELETE CASCADE,
      owner_id TEXT REFERENCES users(id) ON DELETE CASCADE,
      scope TEXT NOT NULL CHECK (scope IN ('personal', 'household')),
      category TEXT NOT NULL,
      limit_amount DOUBLE PRECISION NOT NULL CHECK (limit_amount > 0),
      alert_thresholds_json TEXT NOT NULL DEFAULT '[80,90,100]',
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_budgets_owner ON budget_plans(owner_id);
    CREATE INDEX IF NOT EXISTS idx_budgets_hh ON budget_plans(household_id);

    CREATE TABLE IF NOT EXISTS savings_goals (
      id TEXT PRIMARY KEY,
      household_id TEXT REFERENCES households(id) ON DELETE SET NULL,
      owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      scope TEXT NOT NULL CHECK (scope IN ('personal', 'household')),
      title TEXT NOT NULL,
      target_amount DOUBLE PRECISION NOT NULL CHECK (target_amount > 0),
      timeframe TEXT NOT NULL DEFAULT 'target_date',
      target_date TEXT,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_goals_owner ON savings_goals(owner_id);
    CREATE INDEX IF NOT EXISTS idx_goals_hh ON savings_goals(household_id);

    CREATE TABLE IF NOT EXISTS goal_contributions (
      id TEXT PRIMARY KEY,
      goal_id TEXT NOT NULL REFERENCES savings_goals(id) ON DELETE CASCADE,
      member_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      member_name TEXT NOT NULL,
      amount DOUBLE PRECISION NOT NULL CHECK (amount > 0),
      date_iso TEXT NOT NULL,
      note TEXT,
      linked_transaction_id TEXT,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_contribs_goal ON goal_contributions(goal_id);

    CREATE TABLE IF NOT EXISTS transactions (
      id TEXT PRIMARY KEY,
      household_id TEXT REFERENCES households(id) ON DELETE SET NULL,
      month_key TEXT NOT NULL,
      occurred_on TEXT NOT NULL,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      kind TEXT NOT NULL CHECK (kind IN ('income', 'expense', 'transfer', 'goal_contribution')),
      visibility TEXT NOT NULL DEFAULT 'personal' CHECK (visibility IN ('personal', 'shared')),
      payer_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      payer_name TEXT NOT NULL,
      amount DOUBLE PRECISION NOT NULL CHECK (amount >= 0),
      payment_method TEXT,
      recurring TEXT,
      note TEXT,
      linked_goal_id TEXT,
      linked_contribution_id TEXT,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_tx_payer ON transactions(payer_id, occurred_on DESC);
    CREATE INDEX IF NOT EXISTS idx_tx_household ON transactions(household_id, occurred_on DESC);

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      scope TEXT NOT NULL CHECK (scope IN ('personal', 'household')),
      household_id TEXT REFERENCES households(id) ON DELETE CASCADE,
      dedupe_key TEXT,
      title TEXT NOT NULL,
      detail TEXT NOT NULL,
      time_label TEXT NOT NULL DEFAULT 'Just now',
      unread BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, created_at DESC);

    CREATE TABLE IF NOT EXISTS alert_triggers (
      alert_key TEXT PRIMARY KEY,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS password_reset_otps (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      email TEXT NOT NULL,
      otp_hash TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      attempts INTEGER NOT NULL DEFAULT 0,
      used_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_reset_otps_email ON password_reset_otps (LOWER(email), created_at DESC);

    CREATE TABLE IF NOT EXISTS email_outbox (
      id TEXT PRIMARY KEY,
      recipient_email TEXT NOT NULL,
      subject TEXT NOT NULL,
      text_body TEXT NOT NULL,
      kind TEXT NOT NULL,
      delivery_mode TEXT NOT NULL,
      delivery_status TEXT NOT NULL,
      error_note TEXT,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_email_outbox_recipient ON email_outbox (LOWER(recipient_email), created_at DESC);
  `);
}

export function classifyDatabaseError(err) {
  if (!err) return null;

  const candidates = Array.isArray(err.errors) && err.errors.length > 0 ? [err, ...err.errors] : [err];
  const codes = new Set();
  const messages = [];

  for (const item of candidates) {
    if (!item) continue;
    if (typeof item.code === 'string') codes.add(item.code.toUpperCase());
    if (typeof item.message === 'string') messages.push(item.message.toLowerCase());
  }

  const combinedMsg = messages.join(' | ');

  if (
    codes.has('ENOTFOUND') ||
    codes.has('EAI_AGAIN') ||
    combinedMsg.includes('getaddrinfo enotfound') ||
    combinedMsg.includes('endpoint is disabled') ||
    combinedMsg.includes('endpoint has been suspended') ||
    combinedMsg.includes('suspended') ||
    codes.has('57P03') ||
    codes.has('57P01') ||
    codes.has('57P02')
  ) {
    return {
      isDbError: true,
      statusCode: 503,
      code: 'DB_SUSPENDED',
      publicMessage:
        'The database is currently suspended, paused, or unreachable. Please wake/restore your PostgreSQL database service and try again in a moment.',
    };
  }

  if (
    codes.has('ECONNREFUSED') ||
    codes.has('ECONNRESET') ||
    codes.has('ETIMEDOUT') ||
    codes.has('EHOSTUNREACH') ||
    codes.has('ENETUNREACH') ||
    codes.has('53300') ||
    codes.has('08000') ||
    codes.has('08001') ||
    codes.has('08003') ||
    codes.has('08006') ||
    combinedMsg.includes('timeout exceeded when trying to connect') ||
    combinedMsg.includes('connection terminated unexpectedly') ||
    combinedMsg.includes('remaining connection slots are reserved') ||
    combinedMsg.includes('database connection')
  ) {
    return {
      isDbError: true,
      statusCode: 503,
      code: 'DB_UNAVAILABLE',
      publicMessage:
        'Unable to connect to the Nestwise PostgreSQL database right now. If your database is waking up from sleep, please wait a few seconds and retry.',
    };
  }

  return null;
}

export async function initDatabase(connectionString = process.env.DATABASE_URL, options = {}) {
  const pool = createPgPool(connectionString, options);
  await ensureSchema(pool);
  return pool;
}

export async function runInTransaction(pool, work) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    try {
      await client.query('ROLLBACK');
    } catch {
      // ignore rollback errors after disconnect
    }
    throw err;
  } finally {
    client.release();
  }
}
