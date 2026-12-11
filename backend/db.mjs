import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const DEFAULT_DB_PATH = path.join(__dirname, 'data', 'nestwise.sqlite');

export const DEFAULT_OVERVIEW_WIDGETS = [
  { id: 'summary', enabled: true },
  { id: 'expense_pie', enabled: true },
  { id: 'goal_preview', enabled: true },
  { id: 'recent_tx', enabled: true },
  { id: 'budget_preview', enabled: false },
  { id: 'splits_preview', enabled: false },
];

export function initDatabase(dbPath = process.env.NESTWISE_DB_PATH || DEFAULT_DB_PATH) {
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath);

  db.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      first_name TEXT NOT NULL,
      initials TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_hash TEXT NOT NULL,
      preferred_currency TEXT NOT NULL DEFAULT 'CAD' CHECK (preferred_currency IN ('CAD', 'INR')),
      language TEXT NOT NULL DEFAULT 'en' CHECK (language IN ('en', 'hi', 'te', 'fr')),
      theme TEXT NOT NULL DEFAULT 'system' CHECK (theme IN ('system', 'light', 'dark')),
      overview_widgets_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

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
      email TEXT NOT NULL COLLATE NOCASE,
      role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('owner', 'member')),
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined')),
      invited_by TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS custom_categories (
      id TEXT PRIMARY KEY,
      owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      kind TEXT NOT NULL CHECK (kind IN ('expense', 'income')),
      icon TEXT NOT NULL,
      color TEXT NOT NULL,
      archived INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS budget_plans (
      id TEXT PRIMARY KEY,
      household_id TEXT REFERENCES households(id) ON DELETE CASCADE,
      owner_id TEXT REFERENCES users(id) ON DELETE CASCADE,
      scope TEXT NOT NULL CHECK (scope IN ('personal', 'household')),
      category TEXT NOT NULL,
      limit_amount REAL NOT NULL CHECK (limit_amount > 0),
      alert_thresholds_json TEXT NOT NULL DEFAULT '[80,90,100]',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS savings_goals (
      id TEXT PRIMARY KEY,
      household_id TEXT REFERENCES households(id) ON DELETE SET NULL,
      owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      scope TEXT NOT NULL CHECK (scope IN ('personal', 'household')),
      title TEXT NOT NULL,
      target_amount REAL NOT NULL CHECK (target_amount > 0),
      timeframe TEXT NOT NULL DEFAULT 'target_date',
      target_date TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS goal_contributions (
      id TEXT PRIMARY KEY,
      goal_id TEXT NOT NULL REFERENCES savings_goals(id) ON DELETE CASCADE,
      member_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      member_name TEXT NOT NULL,
      amount REAL NOT NULL CHECK (amount > 0),
      date_iso TEXT NOT NULL,
      note TEXT,
      linked_transaction_id TEXT,
      created_at TEXT NOT NULL
    );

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
      amount REAL NOT NULL CHECK (amount >= 0),
      payment_method TEXT,
      recurring TEXT,
      note TEXT,
      linked_goal_id TEXT,
      linked_contribution_id TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      scope TEXT NOT NULL CHECK (scope IN ('personal', 'household')),
      household_id TEXT REFERENCES households(id) ON DELETE CASCADE,
      dedupe_key TEXT,
      title TEXT NOT NULL,
      detail TEXT NOT NULL,
      time_label TEXT NOT NULL DEFAULT 'Just now',
      unread INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS alert_triggers (
      alert_key TEXT PRIMARY KEY,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_tx_payer ON transactions(payer_id, occurred_on DESC);
    CREATE INDEX IF NOT EXISTS idx_tx_household ON transactions(household_id, occurred_on DESC);
    CREATE INDEX IF NOT EXISTS idx_budgets_owner ON budget_plans(owner_id);
    CREATE INDEX IF NOT EXISTS idx_budgets_hh ON budget_plans(household_id);
    CREATE INDEX IF NOT EXISTS idx_goals_owner ON savings_goals(owner_id);
    CREATE INDEX IF NOT EXISTS idx_goals_hh ON savings_goals(household_id);
    CREATE INDEX IF NOT EXISTS idx_contribs_goal ON goal_contributions(goal_id);
  `);

  return db;
}

export function runInTransaction(db, work) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = work();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}
