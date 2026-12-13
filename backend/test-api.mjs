import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { hashPassword } from './auth.mjs';
import { classifyDatabaseError, createPgPool, ensureSchema, loadLocalEnv } from './db.mjs';
import { migrateSqliteToPg } from './migrate-sqlite-to-pg.mjs';
import { createAppServer } from './server.mjs';

const execFileAsync = promisify(execFile);
const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function requestJson(baseUrl, pathname, { method = 'GET', token, body } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  const res = await fetch(`${baseUrl}${pathname}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  return { status: res.status, data };
}

async function testMissingDatabaseUrlFailsFast() {
  const serverPath = path.join(__dirname, 'server.mjs');
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nestwise-no-db-'));
  const cleanEnv = { ...process.env, NESTWISE_DISABLE_DOTENV: '1' };
  delete cleanEnv.DATABASE_URL;

  try {
    let failed = false;
    try {
      await execFileAsync(process.execPath, [serverPath], {
        cwd: tmpDir,
        env: cleanEnv,
        timeout: 10_000,
      });
    } catch (err) {
      failed = true;
      const combined = `${err.stdout || ''}\n${err.stderr || ''}`;
      assert.match(combined, /DATABASE_URL/i, 'Startup failure should mention missing DATABASE_URL');
    }

    // If backend/.env exists on the developer machine, loadLocalEnv() loads backend/.env even from tmpDir.
    const localEnvExists = fs.existsSync(path.join(__dirname, '.env'));
    if (!localEnvExists) {
      assert.equal(failed, true, 'Server must fail fast when DATABASE_URL is missing');
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

async function testDatabaseSuspendedErrorHandling() {
  const errSample = Object.assign(
    new Error('getaddrinfo ENOTFOUND dpg-dcenpgd9fdbs73fndavg-a'),
    { code: 'ENOTFOUND' }
  );
  const classified = classifyDatabaseError(errSample);
  assert.ok(classified, 'ENOTFOUND must be classified as a database availability error');
  assert.equal(classified.statusCode, 503);
  assert.equal(classified.code, 'DB_SUSPENDED');
  assert.equal(classified.publicMessage.includes('dpg-'), false);

  const failingPool = {
    query: async () => {
      throw errSample;
    },
    connect: async () => {
      throw errSample;
    },
  };

  const srv = await startServerOnEphemeralPort(failingPool);
  try {
    const health = await requestJson(srv.baseUrl, '/api/health');
    assert.equal(health.status, 503);
    assert.equal(health.data.connected, false);
    assert.equal(health.data.code, 'DB_SUSPENDED');
    assert.equal(health.data.error.includes('dpg-'), false);

    const login = await requestJson(srv.baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: 'user@example.com', password: 'Password123!' },
    });
    assert.equal(login.status, 503);
    assert.equal(login.data.code, 'DB_SUSPENDED');
    assert.equal(login.data.error.includes('dpg-'), false);
  } finally {
    await srv.close();
  }
}

async function startServerOnEphemeralPort(pool) {
  const server = createAppServer(pool);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  const baseUrl = `http://127.0.0.1:${address.port}`;
  return {
    server,
    baseUrl,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

function createSampleSqliteFile(sqlitePath) {
  const sqlite = new DatabaseSync(sqlitePath);
  sqlite.exec(`
    CREATE TABLE users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      first_name TEXT NOT NULL,
      initials TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      preferred_currency TEXT NOT NULL,
      language TEXT NOT NULL,
      theme TEXT NOT NULL,
      overview_widgets_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE households (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      country TEXT NOT NULL,
      currency TEXT NOT NULL,
      created_by TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE household_members (
      household_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      role TEXT NOT NULL,
      joined_at TEXT NOT NULL,
      PRIMARY KEY (household_id, user_id)
    );
    CREATE TABLE custom_categories (
      id TEXT PRIMARY KEY,
      owner_id TEXT NOT NULL,
      name TEXT NOT NULL,
      kind TEXT NOT NULL,
      icon TEXT NOT NULL,
      color TEXT NOT NULL,
      archived INTEGER NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE notifications (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      scope TEXT NOT NULL,
      household_id TEXT,
      dedupe_key TEXT,
      title TEXT NOT NULL,
      detail TEXT NOT NULL,
      time_label TEXT NOT NULL,
      unread INTEGER NOT NULL,
      created_at TEXT NOT NULL
    );
  `);

  const now = '2026-12-01T10:00:00.000Z';
  sqlite
    .prepare(
      `INSERT INTO users VALUES (?, ?, ?, ?, ?, ?, 'INR', 'en', 'dark', '[{"id":"summary","enabled":true}]', ?)`
    )
    .run('usr-migrated', 'Meera Rao', 'Meera', 'MR', 'meera@example.com', hashPassword('Secret123!'), now);

  sqlite
    .prepare('INSERT INTO households VALUES (?, ?, ?, ?, ?, ?)')
    .run('hh-migrated', 'Rao Family', 'IN', 'INR', 'usr-migrated', now);

  sqlite
    .prepare('INSERT INTO household_members VALUES (?, ?, ?, ?)')
    .run('hh-migrated', 'usr-migrated', 'owner', now);

  sqlite
    .prepare('INSERT INTO custom_categories VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .run('cat-migrated', 'usr-migrated', 'Pet Care', 'expense', 'paw', '#1F5744', 0, now);

  sqlite
    .prepare('INSERT INTO notifications VALUES (?, ?, ?, NULL, NULL, ?, ?, ?, ?, ?)')
    .run('notif-migrated', 'usr-migrated', 'personal', 'Welcome', 'Imported notification', 'Just now', 1, now);

  sqlite.close();
}

async function main() {
  loadLocalEnv();
  await testMissingDatabaseUrlFailsFast();
  console.log('[PASS] Missing DATABASE_URL fail-fast check');

  await testDatabaseSuspendedErrorHandling();
  console.log('[PASS] Database suspended / ENOTFOUND sanitized 503 error check');

  const testDbUrl = (process.env.TEST_DATABASE_URL || process.env.DATABASE_URL || '').trim();
  if (!testDbUrl) {
    console.error(
      'ERROR: Set TEST_DATABASE_URL (or DATABASE_URL) to a PostgreSQL connection string to run PostgreSQL API & migration tests.'
    );
    process.exit(1);
  }

  const suffix = `${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
  const apiSchema = `nestwise_test_api_${suffix}`;
  const migSchema = `nestwise_test_mig_${suffix}`;

  const adminPool = createPgPool(testDbUrl);
  let apiPool;
  let apiPool2;
  let migPool;

  const tmpSqliteDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nestwise-mig-'));
  const tmpSqlitePath = path.join(tmpSqliteDir, 'sample.sqlite');

  try {
    await adminPool.query(`CREATE SCHEMA "${apiSchema}"`);
    await adminPool.query(`CREATE SCHEMA "${migSchema}"`);

    // 1. Schema idempotency & API lifecycle
    apiPool = createPgPool(testDbUrl, { searchPath: apiSchema });
    await ensureSchema(apiPool);
    await ensureSchema(apiPool); // second run must be safe and preserve data

    let srv = await startServerOnEphemeralPort(apiPool);

    const healthEmpty = await requestJson(srv.baseUrl, '/api/health');
    assert.equal(healthEmpty.status, 200);
    assert.equal(healthEmpty.data.ok, true);
    assert.equal(healthEmpty.data.database, 'postgresql');
    assert.equal(healthEmpty.data.connected, true);
    assert.equal(healthEmpty.data.usersCount, 0);

    // 2. Registration + hashed password check
    const reg1 = await requestJson(srv.baseUrl, '/api/auth/register', {
      method: 'POST',
      body: {
        name: 'Arjun Patel',
        email: 'Arjun@Example.com',
        password: 'Password123!',
        preferredCurrency: 'CAD',
      },
    });
    assert.equal(reg1.status, 201);
    assert.ok(reg1.data.token);
    assert.equal(reg1.data.bootstrap.user.email, 'arjun@example.com');

    const { rows: dbUserRows } = await apiPool.query(
      'SELECT password_hash FROM users WHERE id = $1',
      [reg1.data.bootstrap.user.id]
    );
    assert.equal(dbUserRows.length, 1);
    assert.match(dbUserRows[0].password_hash, /^[0-9a-f]{32}:[0-9a-f]{128}$/);
    assert.notEqual(dbUserRows[0].password_hash, 'Password123!');

    // Duplicate email rejected
    const dupReg = await requestJson(srv.baseUrl, '/api/auth/register', {
      method: 'POST',
      body: {
        name: 'Arjun Clone',
        email: 'arjun@example.com',
        password: 'Password123!',
      },
    });
    assert.equal(dupReg.status, 409);

    // Wrong password rejected
    const badLogin = await requestJson(srv.baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: 'arjun@example.com', password: 'WrongPassword' },
    });
    assert.equal(badLogin.status, 401);

    // 3. Persistence across Pool / server restart (simulating Render redeploy)
    await srv.close();
    await apiPool.end();

    apiPool2 = createPgPool(testDbUrl, { searchPath: apiSchema });
    srv = await startServerOnEphemeralPort(apiPool2);

    const healthAfterRestart = await requestJson(srv.baseUrl, '/api/health');
    assert.equal(healthAfterRestart.status, 200);
    assert.equal(healthAfterRestart.data.connected, true);
    assert.equal(healthAfterRestart.data.usersCount, 1);

    const bootstrapExistingToken = await requestJson(srv.baseUrl, '/api/bootstrap', {
      token: reg1.data.token,
    });
    assert.equal(bootstrapExistingToken.status, 200);
    assert.equal(bootstrapExistingToken.data.bootstrap.user.email, 'arjun@example.com');

    const goodLogin = await requestJson(srv.baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: 'ARJUN@example.com', password: 'Password123!' },
    });
    assert.equal(goodLogin.status, 200);
    const token1 = goodLogin.data.token;

    // 4. Transactions, budgets, goals (including decimals), alerts & household invitations
    const goalRes = await requestJson(srv.baseUrl, '/api/goals', {
      method: 'POST',
      token: token1,
      body: {
        title: 'Emergency fund',
        targetAmount: 1000.5,
        scope: 'personal',
      },
    });
    assert.equal(goalRes.status, 201);
    assert.equal(goalRes.data.goal.targetAmount, 1000.5);
    const goalId = goalRes.data.goalId;

    const budgetRes = await requestJson(srv.baseUrl, '/api/budgets', {
      method: 'POST',
      token: token1,
      body: {
        category: 'Groceries',
        limitAmount: 500.75,
        scope: 'personal',
        alertThresholds: [80, 100],
        monthKey: '2026-11',
      },
    });
    assert.equal(budgetRes.status, 201);
    assert.equal(budgetRes.data.bootstrap.budgetPlans[0].limitAmount, 500.75);

    const dupBudgetRes = await requestJson(srv.baseUrl, '/api/budgets', {
      method: 'POST',
      token: token1,
      body: {
        category: 'groceries',
        limitAmount: 300,
        scope: 'personal',
      },
    });
    assert.equal(dupBudgetRes.status, 409, 'Duplicate budget category should be rejected');

    const badBudgetCatRes = await requestJson(srv.baseUrl, '/api/budgets', {
      method: 'POST',
      token: token1,
      body: {
        category: 'NonExistentCategoryXYZ',
        limitAmount: 300,
        scope: 'personal',
      },
    });
    assert.equal(badBudgetCatRes.status, 400, 'Non-existent expense category budget should be rejected');

    const txExpenseRes = await requestJson(srv.baseUrl, '/api/transactions', {
      method: 'POST',
      token: token1,
      body: {
        title: 'Weekly grocery run',
        category: 'Groceries',
        kind: 'expense',
        visibility: 'personal',
        occurredOn: '2026-11-15',
        monthKey: '2026-11',
        amount: 450.25,
      },
    });
    assert.equal(txExpenseRes.status, 201);

    const txGoalRes = await requestJson(srv.baseUrl, '/api/transactions', {
      method: 'POST',
      token: token1,
      body: {
        title: 'Emergency fund',
        category: 'Goal contribution',
        kind: 'goal_contribution',
        visibility: 'personal',
        occurredOn: '2026-11-16',
        monthKey: '2026-11',
        amount: 1000.5,
        linkedGoalId: goalId,
      },
    });
    assert.equal(txGoalRes.status, 201);
    assert.equal(txGoalRes.data.bootstrap.transactions.length, 2);
    assert.equal(txGoalRes.data.bootstrap.transactions[0].amount, 1000.5);
    assert.ok(
      txGoalRes.data.bootstrap.notifications.some((n) => n.title.includes('Groceries budget')),
      'Budget alert notification should persist in PostgreSQL'
    );
    assert.ok(
      txGoalRes.data.bootstrap.notifications.some((n) => n.title.includes('Goal reached')),
      'Goal completion notification should persist in PostgreSQL'
    );

    const reg2 = await requestJson(srv.baseUrl, '/api/auth/register', {
      method: 'POST',
      body: {
        name: 'Priya Nair',
        email: 'priya@example.com',
        password: 'Password123!',
      },
    });
    assert.equal(reg2.status, 201);

    const hhRes = await requestJson(srv.baseUrl, '/api/households', {
      method: 'POST',
      token: token1,
      body: {
        name: 'Patel Household',
        country: 'CA',
        currency: 'CAD',
        invitedEmails: ['priya@example.com'],
      },
    });
    assert.equal(hhRes.status, 201);
    const invId = hhRes.data.bootstrap.invitations[0].id;

    const previewRes = await requestJson(srv.baseUrl, `/api/invitations/${invId}/preview`);
    assert.equal(previewRes.status, 200);
    assert.equal(previewRes.data.invitation.hasAccount, true);

    const acceptRes = await requestJson(srv.baseUrl, `/api/invitations/${invId}/accept`, {
      method: 'POST',
      token: reg2.data.token,
    });
    assert.equal(acceptRes.status, 200);
    assert.equal(acceptRes.data.bootstrap.households[0].members.length, 2);

    const logoutRes = await requestJson(srv.baseUrl, '/api/auth/logout', {
      method: 'POST',
      token: token1,
    });
    assert.equal(logoutRes.status, 200);

    const afterLogout = await requestJson(srv.baseUrl, '/api/bootstrap', { token: token1 });
    assert.equal(afterLogout.status, 401);

    // 4b. Forgot password + 6-digit OTP reset & email outbox verification
    const forgotRes = await requestJson(srv.baseUrl, '/api/auth/forgot-password', {
      method: 'POST',
      body: { email: 'arjun@example.com' },
    });
    assert.equal(forgotRes.status, 200);
    assert.match(forgotRes.data.previewOtp || '', /^\d{6}$/);

    const badOtpRes = await requestJson(srv.baseUrl, '/api/auth/reset-password', {
      method: 'POST',
      body: { email: 'arjun@example.com', otp: '000000', newPassword: 'NewPassword123!' },
    });
    if (forgotRes.data.previewOtp !== '000000') {
      assert.equal(badOtpRes.status, 400);
    }

    const resetRes = await requestJson(srv.baseUrl, '/api/auth/reset-password', {
      method: 'POST',
      body: {
        email: 'arjun@example.com',
        otp: forgotRes.data.previewOtp,
        newPassword: 'NewPassword123!',
      },
    });
    assert.equal(resetRes.status, 200);

    const loginAfterReset = await requestJson(srv.baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: 'arjun@example.com', password: 'NewPassword123!' },
    });
    assert.equal(loginAfterReset.status, 200);

    const { rows: mailRows } = await apiPool2.query(
      'SELECT kind FROM email_outbox WHERE LOWER(recipient_email) = LOWER($1)',
      ['arjun@example.com']
    );
    const mailKinds = new Set(mailRows.map((r) => r.kind));
    assert.ok(mailKinds.has('welcome'), 'Welcome email should be recorded');
    assert.ok(mailKinds.has('password_reset_otp'), 'OTP reset email should be recorded');
    assert.ok(mailKinds.has('password_changed'), 'Password changed email should be recorded');
    assert.ok(mailKinds.has('notification'), 'Alert notification email should be recorded');

    await srv.close();
    console.log('[PASS] PostgreSQL API persistence, decimals, OTP password reset, emails & households');

    // 5. SQLite -> PostgreSQL migration verification
    createSampleSqliteFile(tmpSqlitePath);
    const beforeStat = fs.statSync(tmpSqlitePath);

    migPool = createPgPool(testDbUrl, { searchPath: migSchema });
    await ensureSchema(migPool);

    const firstMig = await migrateSqliteToPg(tmpSqlitePath, migPool);
    assert.equal(firstMig.users.inserted, 1);
    assert.equal(firstMig.households.inserted, 1);
    assert.equal(firstMig.household_members.inserted, 1);
    assert.equal(firstMig.custom_categories.inserted, 1);
    assert.equal(firstMig.notifications.inserted, 1);

    const secondMig = await migrateSqliteToPg(tmpSqlitePath, migPool);
    assert.equal(secondMig.users.inserted, 0, 'Migration should be idempotent');

    const afterStat = fs.statSync(tmpSqlitePath);
    assert.equal(afterStat.size, beforeStat.size, 'Source SQLite file must remain unmodified');

    const migSrv = await startServerOnEphemeralPort(migPool);
    const migLogin = await requestJson(migSrv.baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: 'meera@example.com', password: 'Secret123!' },
    });
    assert.equal(migLogin.status, 200);
    assert.equal(migLogin.data.bootstrap.households[0].name, 'Rao Family');
    assert.equal(migLogin.data.bootstrap.customCategories[0].archived, false);
    assert.equal(migLogin.data.bootstrap.notifications[0].unread, true);
    await migSrv.close();

    console.log('[PASS] SQLite -> PostgreSQL migration script & idempotency');
  } finally {
    if (apiPool2) await apiPool2.end().catch(() => {});
    if (migPool) await migPool.end().catch(() => {});
    await adminPool.query(`DROP SCHEMA IF EXISTS "${apiSchema}" CASCADE`).catch(() => {});
    await adminPool.query(`DROP SCHEMA IF EXISTS "${migSchema}" CASCADE`).catch(() => {});
    await adminPool.end().catch(() => {});
    fs.rmSync(tmpSqliteDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  const dbErr = classifyDatabaseError(err);
  if (dbErr) {
    console.error('[TEST FAILED - DB UNAVAILABLE]', dbErr.publicMessage);
  } else {
    console.error('[TEST FAILED]', err instanceof Error ? err.message : err);
  }
  process.exitCode = 1;
});
