import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { initDatabase, runInTransaction } from './db.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_SQLITE_PATH = path.join(__dirname, 'data', 'nestwise.sqlite');

function sqliteTableExists(sqlite, tableName) {
  const row = sqlite
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?")
    .get(tableName);
  return Boolean(row);
}

function readSqliteRows(sqlite, tableName) {
  if (!sqliteTableExists(sqlite, tableName)) return [];
  return sqlite.prepare(`SELECT * FROM ${tableName}`).all();
}

export async function migrateSqliteToPg(sqlitePath = DEFAULT_SQLITE_PATH, existingPool = null) {
  const resolvedPath = path.resolve(sqlitePath);
  if (!fs.existsSync(resolvedPath)) {
    throw new Error(
      `SQLite file not found at ${resolvedPath}. If starting fresh, run "npm run db:init" to initialize PostgreSQL tables.`
    );
  }

  const sqlite = new DatabaseSync(resolvedPath, { readOnly: true });
  const pg = existingPool ?? (await initDatabase());
  const ownsPool = !existingPool;

  const summary = {};

  try {
    await runInTransaction(pg, async (client) => {
      const insertRows = async (tableName, columns, conflictTarget, transform = (r) => r) => {
        const rows = readSqliteRows(sqlite, tableName);
        let inserted = 0;

        const placeholders = columns.map((_, idx) => `$${idx + 1}`).join(', ');
        const sql = `INSERT INTO ${tableName} (${columns.join(', ')}) VALUES (${placeholders}) ON CONFLICT (${conflictTarget}) DO NOTHING`;

        for (const rawRow of rows) {
          const row = transform(rawRow);
          const values = columns.map((col) => row[col] ?? null);
          const res = await client.query(sql, values);
          inserted += res.rowCount ?? 0;
        }

        summary[tableName] = { source: rows.length, inserted };
      };

      await insertRows(
        'users',
        [
          'id',
          'name',
          'first_name',
          'initials',
          'email',
          'password_hash',
          'preferred_currency',
          'language',
          'theme',
          'overview_widgets_json',
          'created_at',
        ],
        'id'
      );

      await insertRows('sessions', ['token', 'user_id', 'expires_at', 'created_at'], 'token');

      await insertRows(
        'households',
        ['id', 'name', 'country', 'currency', 'created_by', 'created_at'],
        'id'
      );

      await insertRows(
        'household_members',
        ['household_id', 'user_id', 'role', 'joined_at'],
        'household_id, user_id'
      );

      await insertRows(
        'invitations',
        ['id', 'household_id', 'email', 'role', 'status', 'invited_by', 'created_at'],
        'id'
      );

      await insertRows(
        'custom_categories',
        ['id', 'owner_id', 'name', 'kind', 'icon', 'color', 'archived', 'created_at'],
        'id',
        (row) => ({ ...row, archived: Boolean(row.archived) })
      );

      await insertRows(
        'budget_plans',
        [
          'id',
          'household_id',
          'owner_id',
          'scope',
          'category',
          'limit_amount',
          'alert_thresholds_json',
          'created_at',
        ],
        'id'
      );

      await insertRows(
        'savings_goals',
        [
          'id',
          'household_id',
          'owner_id',
          'scope',
          'title',
          'target_amount',
          'timeframe',
          'target_date',
          'created_at',
        ],
        'id'
      );

      await insertRows(
        'goal_contributions',
        [
          'id',
          'goal_id',
          'member_id',
          'member_name',
          'amount',
          'date_iso',
          'note',
          'linked_transaction_id',
          'created_at',
        ],
        'id'
      );

      await insertRows(
        'transactions',
        [
          'id',
          'household_id',
          'month_key',
          'occurred_on',
          'title',
          'category',
          'kind',
          'visibility',
          'payer_id',
          'payer_name',
          'amount',
          'payment_method',
          'recurring',
          'note',
          'linked_goal_id',
          'linked_contribution_id',
          'created_at',
        ],
        'id'
      );

      await insertRows(
        'notifications',
        [
          'id',
          'user_id',
          'scope',
          'household_id',
          'dedupe_key',
          'title',
          'detail',
          'time_label',
          'unread',
          'created_at',
        ],
        'id',
        (row) => ({ ...row, unread: Boolean(row.unread) })
      );

      await insertRows('alert_triggers', ['alert_key', 'created_at'], 'alert_key');
    });

    return summary;
  } finally {
    sqlite.close();
    if (ownsPool) {
      await pg.end();
    }
  }
}

const isEntrypoint =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isEntrypoint) {
  const pathArg = process.argv.find((arg) => arg.startsWith('--sqlite-path='));
  const sqlitePath = pathArg ? pathArg.slice('--sqlite-path='.length) : DEFAULT_SQLITE_PATH;

  migrateSqliteToPg(sqlitePath)
    .then((summary) => {
      console.log('SQLite -> PostgreSQL migration completed (source SQLite file preserved read-only):');
      for (const [table, counts] of Object.entries(summary)) {
        console.log(`  - ${table}: ${counts.inserted} inserted (source rows: ${counts.source})`);
      }
      process.exit(0);
    })
    .catch((err) => {
      console.error('[SQLite -> PostgreSQL migration failed]', err instanceof Error ? err.message : err);
      process.exit(1);
    });
}
