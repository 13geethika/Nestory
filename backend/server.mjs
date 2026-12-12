import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  createSession,
  deleteSession,
  deriveNameParts,
  extractBearerToken,
  hashPassword,
  resolveSessionUser,
  verifyPassword,
} from './auth.mjs';
import { DEFAULT_OVERVIEW_WIDGETS, initDatabase, runInTransaction } from './db.mjs';
import {
  buildBootstrapPayload,
  evaluateServerBudgetAlerts,
  evaluateServerGoalCompletion,
  isUserHouseholdMember,
} from './workspaceService.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, '..', 'frontend', 'dist');

function resolveCorsOrigin(reqOrigin) {
  const configured = (process.env.FRONTEND_ORIGIN || '*').trim();
  if (!configured || configured === '*' || configured === 'https://your-app.vercel.app') {
    return '*';
  }
  const normalizedReqOrigin = reqOrigin ? reqOrigin.replace(/\/+$/, '') : '';
  const allowed = configured
    .split(',')
    .map((s) => s.trim().replace(/^["']|["']$/g, '').replace(/\/+$/, ''))
    .filter(Boolean);

  if (allowed.includes('*')) return '*';
  if (normalizedReqOrigin) {
    for (const pattern of allowed) {
      if (pattern === normalizedReqOrigin) return reqOrigin;
      if (pattern.startsWith('https://*.') && normalizedReqOrigin.startsWith('https://')) {
        const suffix = pattern.slice('https://*'.length);
        if (normalizedReqOrigin.endsWith(suffix)) return reqOrigin;
      }
    }
  }
  return allowed[0] || '*';
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.json': 'application/json; charset=utf-8',
  '.woff2': 'font/woff2',
};

const BUILTIN_EXPENSE_LOWER = new Set([
  'home & bills',
  'groceries',
  'subscriptions & utilities',
  'transport',
  'eating out',
  'household & wellness',
  'personal & gear',
  'other',
]);

const BUILTIN_INCOME_LOWER = new Set(['salary', 'consulting', 'freelance', 'gift', 'other']);

function sendJson(res, status, data) {
  const payload = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(payload);
}

function readJsonBody(req, maxBytes = 1_048_576) {
  return new Promise((resolve, reject) => {
    let bytes = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      bytes += chunk.length;
      if (bytes > maxBytes) {
        reject(Object.assign(new Error('Request payload too large.'), { statusCode: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (chunks.length === 0) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(Object.assign(new Error('Invalid JSON body.'), { statusCode: 400 }));
      }
    });
    req.on('error', reject);
  });
}

async function getEffectiveCurrency(db, user, scope, householdId) {
  if (scope === 'household' && householdId) {
    const { rows } = await db.query('SELECT currency FROM households WHERE id = $1', [householdId]);
    if (rows[0]?.currency) return rows[0].currency;
  }
  return user.preferred_currency || 'CAD';
}

function serveStaticFile(res, urlPathname) {
  if (!fs.existsSync(DIST_DIR)) {
    if (urlPathname === '/' || urlPathname === '/healthz') {
      sendJson(res, 200, {
        ok: true,
        service: 'nestwise-backend',
        database: 'postgresql',
        endpoints: ['/api/health', '/api/auth/register', '/api/auth/login'],
      });
      return;
    }
    sendJson(res, 404, {
      error: 'Frontend is hosted separately. API routes live under /api/*.',
    });
    return;
  }

  const safePath = path.normalize(urlPathname === '/' ? '/index.html' : urlPathname);
  let targetFile = path.join(DIST_DIR, safePath);

  if (
    !targetFile.startsWith(DIST_DIR) ||
    !fs.existsSync(targetFile) ||
    fs.statSync(targetFile).isDirectory()
  ) {
    targetFile = path.join(DIST_DIR, 'index.html');
  }

  const ext = path.extname(targetFile).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  res.writeHead(200, { 'Content-Type': contentType });
  fs.createReadStream(targetFile).pipe(res);
}

export function createAppServer(db) {
  if (!db || typeof db.query !== 'function') {
    throw new Error('createAppServer requires an initialized PostgreSQL Pool.');
  }

  const startedAt = Date.now();

  const server = http.createServer(async (req, res) => {
    const corsOrigin = resolveCorsOrigin(req.headers.origin);
    res.setHeader('Access-Control-Allow-Origin', corsOrigin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.setHeader('Access-Control-Max-Age', '86400');

    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    const reqUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const pathname = reqUrl.pathname;

    if (!pathname.startsWith('/api/')) {
      serveStaticFile(res, pathname);
      return;
    }

    try {
      // Health check
      if (req.method === 'GET' && pathname === '/api/health') {
        try {
          const { rows } = await db.query('SELECT COUNT(*)::int AS cnt FROM users');
          const usersCount = rows[0]?.cnt ?? 0;
          sendJson(res, 200, {
            ok: true,
            database: 'postgresql',
            connected: true,
            usersCount,
            uptimeSeconds: Math.round((Date.now() - startedAt) / 1000),
          });
        } catch {
          sendJson(res, 503, {
            ok: false,
            database: 'postgresql',
            connected: false,
            error: 'Database connection check failed.',
            uptimeSeconds: Math.round((Date.now() - startedAt) / 1000),
          });
        }
        return;
      }

      // Public invitation preview for copy-link sign-in / create-account redirect
      const invPreviewMatch = pathname.match(/^\/api\/invitations\/([^/]+)\/preview$/);
      if (req.method === 'GET' && invPreviewMatch) {
        const invId = decodeURIComponent(invPreviewMatch[1]);
        const { rows } = await db.query(
          `SELECT i.id, i.household_id, i.email, i.role, i.status, hh.name AS household_name
           FROM invitations i
           JOIN households hh ON hh.id = i.household_id
           WHERE i.id = $1`,
          [invId]
        );
        const row = rows[0];
        if (!row) {
          sendJson(res, 404, { error: 'This invitation link is invalid or has been revoked.' });
          return;
        }
        const { rows: existingUsers } = await db.query(
          'SELECT id FROM users WHERE LOWER(email) = LOWER($1)',
          [row.email]
        );
        sendJson(res, 200, {
          invitation: {
            id: row.id,
            householdId: row.household_id,
            householdName: row.household_name,
            email: row.email,
            role: row.role,
            status: row.status,
            hasAccount: existingUsers.length > 0,
          },
        });
        return;
      }

      // Auth: Register
      if (req.method === 'POST' && pathname === '/api/auth/register') {
        const body = await readJsonBody(req);
        const rawName = String(body.name ?? '').trim();
        const email = String(body.email ?? '').trim().toLowerCase();
        const password = String(body.password ?? '');
        const currency = body.preferredCurrency === 'INR' ? 'INR' : 'CAD';
        const language = ['en', 'hi', 'te', 'fr'].includes(body.language) ? body.language : 'en';

        if (!rawName || rawName.length < 2) {
          sendJson(res, 400, { error: 'Please enter your full name (at least 2 characters).' });
          return;
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          sendJson(res, 400, { error: 'Please enter a valid email address.' });
          return;
        }
        if (password.length < 6) {
          sendJson(res, 400, { error: 'Password must be at least 6 characters.' });
          return;
        }

        const { rows: existing } = await db.query(
          'SELECT id FROM users WHERE LOWER(email) = LOWER($1)',
          [email]
        );
        if (existing.length > 0) {
          sendJson(res, 409, { error: 'An account with this email already exists.' });
          return;
        }

        const { name, firstName, initials } = deriveNameParts(rawName);
        const userId = `usr-${crypto.randomUUID()}`;
        const nowIso = new Date().toISOString();

        await db.query(
          `INSERT INTO users (id, name, first_name, initials, email, password_hash, preferred_currency, language, theme, overview_widgets_json, created_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'system', $9, $10)`,
          [
            userId,
            name,
            firstName,
            initials,
            email,
            hashPassword(password),
            currency,
            language,
            JSON.stringify(DEFAULT_OVERVIEW_WIDGETS),
            nowIso,
          ]
        );

        const token = await createSession(db, userId);
        const bootstrap = await buildBootstrapPayload(db, userId);
        sendJson(res, 201, { token, bootstrap });
        return;
      }

      // Auth: Login
      if (req.method === 'POST' && pathname === '/api/auth/login') {
        const body = await readJsonBody(req);
        const email = String(body.email ?? '').trim().toLowerCase();
        const password = String(body.password ?? '');

        const { rows: userRows } = await db.query(
          'SELECT id, password_hash FROM users WHERE LOWER(email) = LOWER($1)',
          [email]
        );
        const userRow = userRows[0];

        if (!userRow) {
          const { rows: countRows } = await db.query('SELECT COUNT(*)::int AS cnt FROM users');
          const totalUsers = countRows[0]?.cnt ?? 0;
          if (totalUsers === 0) {
            sendJson(res, 401, {
              error: 'No accounts exist in the database yet. Please create a new account.',
            });
            return;
          }
          sendJson(res, 401, {
            error: `No account found for "${email}". Switch to Create account to register.`,
          });
          return;
        }

        if (!verifyPassword(password, userRow.password_hash)) {
          sendJson(res, 401, { error: 'Incorrect password. Please try again.' });
          return;
        }

        const token = await createSession(db, userRow.id);
        const bootstrap = await buildBootstrapPayload(db, userRow.id);
        sendJson(res, 200, { token, bootstrap });
        return;
      }

      // Auth: Logout
      if (req.method === 'POST' && pathname === '/api/auth/logout') {
        const token = extractBearerToken(req);
        await deleteSession(db, token);
        sendJson(res, 200, { ok: true });
        return;
      }

      // Protected routes require valid session
      const sessionUser = await resolveSessionUser(db, req);
      if (!sessionUser) {
        sendJson(res, 401, { error: 'Authentication required. Please sign in.' });
        return;
      }

      // GET /api/bootstrap
      if (req.method === 'GET' && pathname === '/api/bootstrap') {
        sendJson(res, 200, { bootstrap: await buildBootstrapPayload(db, sessionUser.id) });
        return;
      }

      // PATCH /api/account
      if (req.method === 'PATCH' && pathname === '/api/account') {
        const body = await readJsonBody(req);
        const nextNameRaw =
          typeof body.name === 'string' && body.name.trim().length > 0
            ? body.name.trim()
            : sessionUser.name;
        const { name, firstName, initials } = deriveNameParts(nextNameRaw);
        const language = ['en', 'hi', 'te', 'fr'].includes(body.language)
          ? body.language
          : sessionUser.language;
        const preferredCurrency =
          body.preferredCurrency === 'CAD' || body.preferredCurrency === 'INR'
            ? body.preferredCurrency
            : sessionUser.preferred_currency;
        const theme = ['system', 'light', 'dark'].includes(body.theme)
          ? body.theme
          : sessionUser.theme;
        const widgetsJson = Array.isArray(body.overviewWidgets)
          ? JSON.stringify(body.overviewWidgets)
          : sessionUser.overview_widgets_json;

        await runInTransaction(db, async (client) => {
          await client.query(
            `UPDATE users
             SET name = $1, first_name = $2, initials = $3, language = $4, preferred_currency = $5, theme = $6, overview_widgets_json = $7
             WHERE id = $8`,
            [name, firstName, initials, language, preferredCurrency, theme, widgetsJson, sessionUser.id]
          );

          if (firstName !== sessionUser.first_name) {
            await client.query('UPDATE transactions SET payer_name = $1 WHERE payer_id = $2', [
              firstName,
              sessionUser.id,
            ]);
            await client.query('UPDATE goal_contributions SET member_name = $1 WHERE member_id = $2', [
              firstName,
              sessionUser.id,
            ]);
          }
        });

        sendJson(res, 200, { bootstrap: await buildBootstrapPayload(db, sessionUser.id) });
        return;
      }

      // POST /api/transactions
      if (req.method === 'POST' && pathname === '/api/transactions') {
        const body = await readJsonBody(req);
        const title = String(body.title ?? '').trim();
        const category = String(body.category ?? '').trim();
        const kind = body.kind;
        const visibility = body.visibility === 'shared' ? 'shared' : 'personal';
        const householdId = visibility === 'shared' ? body.householdId || null : null;
        const occurredOn = String(body.occurredOn ?? '').slice(0, 10);
        const monthKey = String(body.monthKey ?? occurredOn.slice(0, 7));
        const amount = Number(body.amount);

        if (!title || !category || !['income', 'expense', 'transfer', 'goal_contribution'].includes(kind)) {
          sendJson(res, 400, { error: 'Invalid transaction payload.' });
          return;
        }
        if (!Number.isFinite(amount) || amount <= 0) {
          sendJson(res, 400, { error: 'Amount must be greater than zero.' });
          return;
        }
        if (!/^\d{4}-\d{2}-\d{2}$/.test(occurredOn)) {
          sendJson(res, 400, { error: 'Valid occurrence date (YYYY-MM-DD) is required.' });
          return;
        }
        if (visibility === 'shared' && !(await isUserHouseholdMember(db, householdId, sessionUser.id))) {
          sendJson(res, 403, { error: 'You are not a member of the selected group.' });
          return;
        }

        const txId = `tx-${crypto.randomUUID()}`;
        const nowIso = new Date().toISOString();
        let contribId = null;

        await runInTransaction(db, async (client) => {
          if (kind === 'goal_contribution' && body.linkedGoalId) {
            const { rows: goalRows } = await client.query(
              'SELECT id, scope, household_id, owner_id FROM savings_goals WHERE id = $1',
              [body.linkedGoalId]
            );
            const goal = goalRows[0];
            if (!goal) {
              throw Object.assign(new Error('Selected savings goal not found.'), { statusCode: 404 });
            }
            const allowedGoal =
              goal.owner_id === sessionUser.id ||
              (goal.scope === 'household' &&
                (await isUserHouseholdMember(client, goal.household_id, sessionUser.id)));
            if (!allowedGoal) {
              throw Object.assign(new Error('Access denied to linked goal.'), { statusCode: 403 });
            }

            contribId = `gc-${crypto.randomUUID()}`;
            await client.query(
              `INSERT INTO goal_contributions (id, goal_id, member_id, member_name, amount, date_iso, note, linked_transaction_id, created_at)
               VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
              [
                contribId,
                goal.id,
                sessionUser.id,
                sessionUser.first_name,
                amount,
                occurredOn,
                body.note ? String(body.note) : null,
                txId,
                nowIso,
              ]
            );
          }

          await client.query(
            `INSERT INTO transactions
              (id, household_id, month_key, occurred_on, title, category, kind, visibility, payer_id, payer_name, amount, payment_method, recurring, note, linked_goal_id, linked_contribution_id, created_at)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)`,
            [
              txId,
              householdId,
              monthKey,
              occurredOn,
              title,
              category,
              kind,
              visibility,
              sessionUser.id,
              sessionUser.first_name,
              amount,
              body.paymentMethod ? String(body.paymentMethod) : null,
              body.recurring ? String(body.recurring) : null,
              body.note ? String(body.note) : null,
              body.linkedGoalId || null,
              contribId,
              nowIso,
            ]
          );

          const currency = await getEffectiveCurrency(
            client,
            sessionUser,
            visibility === 'shared' ? 'household' : 'personal',
            householdId
          );
          if (kind === 'expense') {
            await evaluateServerBudgetAlerts(client, {
              userId: sessionUser.id,
              scope: visibility === 'shared' ? 'household' : 'personal',
              householdId,
              monthKey,
              currency,
            });
          } else if (kind === 'goal_contribution' && body.linkedGoalId) {
            await evaluateServerGoalCompletion(client, {
              goalId: body.linkedGoalId,
              actorUserId: sessionUser.id,
              currency,
            });
          }
        });

        sendJson(res, 201, { txId, bootstrap: await buildBootstrapPayload(db, sessionUser.id) });
        return;
      }

      // POST /api/transactions/restore
      if (req.method === 'POST' && pathname === '/api/transactions/restore') {
        const body = await readJsonBody(req);
        const tx = body.transaction;
        const contrib = body.contribution;
        if (!tx || !tx.id || tx.payerId !== sessionUser.id) {
          sendJson(res, 400, { error: 'Invalid restore payload.' });
          return;
        }
        const nowIso = new Date().toISOString();
        await runInTransaction(db, async (client) => {
          await client.query(
            `INSERT INTO transactions
              (id, household_id, month_key, occurred_on, title, category, kind, visibility, payer_id, payer_name, amount, payment_method, recurring, note, linked_goal_id, linked_contribution_id, created_at)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)
             ON CONFLICT (id) DO NOTHING`,
            [
              tx.id,
              tx.householdId || null,
              tx.monthKey,
              tx.occurredOn,
              tx.title,
              tx.category,
              tx.kind,
              tx.visibility,
              sessionUser.id,
              tx.payerName || sessionUser.first_name,
              Number(tx.amount),
              tx.paymentMethod || null,
              tx.recurring || null,
              tx.note || null,
              tx.linkedGoalId || null,
              tx.linkedContributionId || null,
              nowIso,
            ]
          );

          if (contrib && tx.linkedGoalId) {
            const { rows: goalExists } = await client.query(
              'SELECT id FROM savings_goals WHERE id = $1',
              [tx.linkedGoalId]
            );
            if (goalExists.length > 0) {
              await client.query(
                `INSERT INTO goal_contributions (id, goal_id, member_id, member_name, amount, date_iso, note, linked_transaction_id, created_at)
                 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
                 ON CONFLICT (id) DO NOTHING`,
                [
                  contrib.id,
                  tx.linkedGoalId,
                  contrib.memberId || sessionUser.id,
                  contrib.memberName || sessionUser.first_name,
                  Number(contrib.amount),
                  contrib.dateIso,
                  contrib.note || null,
                  tx.id,
                  nowIso,
                ]
              );
            }
          }
        });

        sendJson(res, 200, { bootstrap: await buildBootstrapPayload(db, sessionUser.id) });
        return;
      }

      // PUT /api/transactions/:id
      const txMatch = pathname.match(/^\/api\/transactions\/([^/]+)$/);
      if (req.method === 'PUT' && txMatch) {
        const txId = decodeURIComponent(txMatch[1]);
        const { rows: prevRows } = await db.query('SELECT * FROM transactions WHERE id = $1', [txId]);
        const prevTx = prevRows[0];
        if (!prevTx) {
          sendJson(res, 404, { error: 'Transaction not found.' });
          return;
        }
        if (prevTx.payer_id !== sessionUser.id) {
          sendJson(res, 403, { error: 'Only the creator can edit this transaction.' });
          return;
        }

        const body = await readJsonBody(req);
        const title = String(body.title ?? '').trim();
        const category = String(body.category ?? '').trim();
        const kind = body.kind;
        const visibility = body.visibility === 'shared' ? 'shared' : 'personal';
        const householdId = visibility === 'shared' ? body.householdId || null : null;
        const occurredOn = String(body.occurredOn ?? '').slice(0, 10);
        const monthKey = String(body.monthKey ?? occurredOn.slice(0, 7));
        const amount = Number(body.amount);

        if (!title || !category || !['income', 'expense', 'transfer', 'goal_contribution'].includes(kind)) {
          sendJson(res, 400, { error: 'Invalid transaction payload.' });
          return;
        }
        if (!Number.isFinite(amount) || amount <= 0) {
          sendJson(res, 400, { error: 'Amount must be greater than zero.' });
          return;
        }
        if (visibility === 'shared' && !(await isUserHouseholdMember(db, householdId, sessionUser.id))) {
          sendJson(res, 403, { error: 'You are not a member of the selected group.' });
          return;
        }

        const nowIso = new Date().toISOString();

        await runInTransaction(db, async (client) => {
          let nextContribId = prevTx.linked_contribution_id;

          if (prevTx.linked_goal_id && prevTx.linked_contribution_id) {
            if (kind === 'goal_contribution' && body.linkedGoalId === prevTx.linked_goal_id) {
              await client.query(
                'UPDATE goal_contributions SET amount = $1, date_iso = $2, note = $3 WHERE id = $4',
                [amount, occurredOn, body.note ? String(body.note) : null, prevTx.linked_contribution_id]
              );
            } else {
              await client.query('DELETE FROM goal_contributions WHERE id = $1', [
                prevTx.linked_contribution_id,
              ]);
              nextContribId = null;
              if (kind === 'goal_contribution' && body.linkedGoalId) {
                nextContribId = `gc-${crypto.randomUUID()}`;
                await client.query(
                  `INSERT INTO goal_contributions (id, goal_id, member_id, member_name, amount, date_iso, note, linked_transaction_id, created_at)
                   VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
                  [
                    nextContribId,
                    body.linkedGoalId,
                    sessionUser.id,
                    sessionUser.first_name,
                    amount,
                    occurredOn,
                    body.note ? String(body.note) : null,
                    txId,
                    nowIso,
                  ]
                );
              }
            }
          } else if (kind === 'goal_contribution' && body.linkedGoalId) {
            nextContribId = `gc-${crypto.randomUUID()}`;
            await client.query(
              `INSERT INTO goal_contributions (id, goal_id, member_id, member_name, amount, date_iso, note, linked_transaction_id, created_at)
               VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
              [
                nextContribId,
                body.linkedGoalId,
                sessionUser.id,
                sessionUser.first_name,
                amount,
                occurredOn,
                body.note ? String(body.note) : null,
                txId,
                nowIso,
              ]
            );
          }

          await client.query(
            `UPDATE transactions
             SET household_id = $1, month_key = $2, occurred_on = $3, title = $4, category = $5, kind = $6,
                 visibility = $7, amount = $8, payment_method = $9, recurring = $10, note = $11,
                 linked_goal_id = $12, linked_contribution_id = $13
             WHERE id = $14`,
            [
              householdId,
              monthKey,
              occurredOn,
              title,
              category,
              kind,
              visibility,
              amount,
              body.paymentMethod ? String(body.paymentMethod) : null,
              body.recurring ? String(body.recurring) : null,
              body.note ? String(body.note) : null,
              kind === 'goal_contribution' ? body.linkedGoalId || null : null,
              nextContribId,
              txId,
            ]
          );

          const currency = await getEffectiveCurrency(
            client,
            sessionUser,
            visibility === 'shared' ? 'household' : 'personal',
            householdId
          );
          if (kind === 'expense') {
            await evaluateServerBudgetAlerts(client, {
              userId: sessionUser.id,
              scope: visibility === 'shared' ? 'household' : 'personal',
              householdId,
              monthKey,
              currency,
            });
          } else if (kind === 'goal_contribution' && body.linkedGoalId) {
            await evaluateServerGoalCompletion(client, {
              goalId: body.linkedGoalId,
              actorUserId: sessionUser.id,
              currency,
            });
          }
        });

        sendJson(res, 200, { bootstrap: await buildBootstrapPayload(db, sessionUser.id) });
        return;
      }

      // PATCH /api/transactions/:id/visibility
      const txVisMatch = pathname.match(/^\/api\/transactions\/([^/]+)\/visibility$/);
      if (req.method === 'PATCH' && txVisMatch) {
        const txId = decodeURIComponent(txVisMatch[1]);
        const { rows: prevRows } = await db.query('SELECT * FROM transactions WHERE id = $1', [txId]);
        const prevTx = prevRows[0];
        if (!prevTx) {
          sendJson(res, 404, { error: 'Transaction not found.' });
          return;
        }
        if (prevTx.payer_id !== sessionUser.id) {
          sendJson(res, 403, { error: 'Only the creator can change visibility.' });
          return;
        }

        const body = await readJsonBody(req);
        const visibility = body.visibility === 'shared' ? 'shared' : 'personal';
        const householdId = visibility === 'shared' ? body.householdId || null : null;
        if (visibility === 'shared' && !(await isUserHouseholdMember(db, householdId, sessionUser.id))) {
          sendJson(res, 403, { error: 'You are not a member of the target group.' });
          return;
        }

        await db.query('UPDATE transactions SET visibility = $1, household_id = $2 WHERE id = $3', [
          visibility,
          householdId,
          txId,
        ]);

        sendJson(res, 200, { bootstrap: await buildBootstrapPayload(db, sessionUser.id) });
        return;
      }

      // DELETE /api/transactions/:id
      if (req.method === 'DELETE' && txMatch) {
        const txId = decodeURIComponent(txMatch[1]);
        const { rows: prevRows } = await db.query('SELECT * FROM transactions WHERE id = $1', [txId]);
        const prevTx = prevRows[0];
        if (!prevTx) {
          sendJson(res, 404, { error: 'Transaction not found.' });
          return;
        }
        if (prevTx.payer_id !== sessionUser.id) {
          sendJson(res, 403, { error: 'Only the creator can delete this transaction.' });
          return;
        }

        await runInTransaction(db, async (client) => {
          if (prevTx.linked_contribution_id) {
            await client.query('DELETE FROM goal_contributions WHERE id = $1', [
              prevTx.linked_contribution_id,
            ]);
          }
          await client.query('DELETE FROM transactions WHERE id = $1', [txId]);
        });

        sendJson(res, 200, { bootstrap: await buildBootstrapPayload(db, sessionUser.id) });
        return;
      }

      // POST /api/budgets
      if (req.method === 'POST' && pathname === '/api/budgets') {
        const body = await readJsonBody(req);
        const category = String(body.category ?? '').trim();
        const limitAmount = Math.round(Number(body.limitAmount));
        const scope = body.scope === 'household' ? 'household' : 'personal';
        const householdId = scope === 'household' ? body.householdId || null : null;
        const alertThresholds =
          Array.isArray(body.alertThresholds) && body.alertThresholds.length > 0
            ? body.alertThresholds
            : [80, 90, 100];

        if (!category || !Number.isFinite(limitAmount) || limitAmount <= 0) {
          sendJson(res, 400, { error: 'Category and positive budget limit are required.' });
          return;
        }
        if (scope === 'household' && !(await isUserHouseholdMember(db, householdId, sessionUser.id))) {
          sendJson(res, 403, { error: 'You are not a member of the target group.' });
          return;
        }

        const budgetId = `bp-${crypto.randomUUID()}`;
        const nowIso = new Date().toISOString();
        await db.query(
          `INSERT INTO budget_plans (id, household_id, owner_id, scope, category, limit_amount, alert_thresholds_json, created_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
          [
            budgetId,
            householdId,
            sessionUser.id,
            scope,
            category,
            limitAmount,
            JSON.stringify(alertThresholds),
            nowIso,
          ]
        );

        if (body.monthKey) {
          const currency = await getEffectiveCurrency(db, sessionUser, scope, householdId);
          await evaluateServerBudgetAlerts(db, {
            userId: sessionUser.id,
            scope,
            householdId,
            monthKey: String(body.monthKey),
            currency,
          });
        }

        sendJson(res, 201, { budgetId, bootstrap: await buildBootstrapPayload(db, sessionUser.id) });
        return;
      }

      // PUT /api/budgets/:id
      const budgetMatch = pathname.match(/^\/api\/budgets\/([^/]+)$/);
      if (req.method === 'PUT' && budgetMatch) {
        const budgetId = decodeURIComponent(budgetMatch[1]);
        const { rows: prevRows } = await db.query('SELECT * FROM budget_plans WHERE id = $1', [
          budgetId,
        ]);
        const prev = prevRows[0];
        if (!prev) {
          sendJson(res, 404, { error: 'Budget not found.' });
          return;
        }
        const canEdit =
          prev.owner_id === sessionUser.id ||
          (prev.scope === 'household' &&
            !prev.owner_id &&
            (await isUserHouseholdMember(db, prev.household_id, sessionUser.id)));
        if (!canEdit) {
          sendJson(res, 403, { error: 'Permission denied to edit this budget.' });
          return;
        }

        const body = await readJsonBody(req);
        const category = String(body.category ?? prev.category).trim();
        const limitAmount = Math.max(1, Math.round(Number(body.limitAmount)));
        const scope = body.scope === 'household' ? 'household' : 'personal';
        const householdId = scope === 'household' ? body.householdId || null : null;
        const alertThresholds = Array.isArray(body.alertThresholds)
          ? body.alertThresholds
          : JSON.parse(prev.alert_thresholds_json || '[80,90,100]');

        if (scope === 'household' && !(await isUserHouseholdMember(db, householdId, sessionUser.id))) {
          sendJson(res, 403, { error: 'You are not a member of the target group.' });
          return;
        }

        await db.query(
          `UPDATE budget_plans
           SET category = $1, limit_amount = $2, alert_thresholds_json = $3, scope = $4, household_id = $5, owner_id = $6
           WHERE id = $7`,
          [
            category,
            limitAmount,
            JSON.stringify(alertThresholds),
            scope,
            householdId,
            prev.owner_id || sessionUser.id,
            budgetId,
          ]
        );

        if (body.monthKey) {
          const currency = await getEffectiveCurrency(db, sessionUser, scope, householdId);
          await evaluateServerBudgetAlerts(db, {
            userId: sessionUser.id,
            scope,
            householdId,
            monthKey: String(body.monthKey),
            currency,
          });
        }

        sendJson(res, 200, { bootstrap: await buildBootstrapPayload(db, sessionUser.id) });
        return;
      }

      // DELETE /api/budgets/:id
      if (req.method === 'DELETE' && budgetMatch) {
        const budgetId = decodeURIComponent(budgetMatch[1]);
        const { rows: prevRows } = await db.query('SELECT * FROM budget_plans WHERE id = $1', [
          budgetId,
        ]);
        const prev = prevRows[0];
        if (!prev) {
          sendJson(res, 404, { error: 'Budget not found.' });
          return;
        }
        const canDelete =
          prev.owner_id === sessionUser.id ||
          (prev.scope === 'household' &&
            (await isUserHouseholdMember(db, prev.household_id, sessionUser.id)));
        if (!canDelete) {
          sendJson(res, 403, { error: 'Permission denied to delete this budget.' });
          return;
        }
        await db.query('DELETE FROM budget_plans WHERE id = $1', [budgetId]);
        sendJson(res, 200, { bootstrap: await buildBootstrapPayload(db, sessionUser.id) });
        return;
      }

      // POST /api/goals
      if (req.method === 'POST' && pathname === '/api/goals') {
        const body = await readJsonBody(req);
        const title = String(body.title ?? '').trim();
        const targetAmount = Math.round(Number(body.targetAmount));
        const scope = body.scope === 'household' ? 'household' : 'personal';
        const householdId = scope === 'household' ? body.householdId || null : null;
        const targetDate = body.targetDate ? String(body.targetDate).trim() : null;
        const timeframe = body.timeframe || 'target_date';

        if (!title || !Number.isFinite(targetAmount) || targetAmount <= 0) {
          sendJson(res, 400, { error: 'Goal name and positive target amount are required.' });
          return;
        }
        if (scope === 'household' && !(await isUserHouseholdMember(db, householdId, sessionUser.id))) {
          sendJson(res, 403, { error: 'You are not a member of the target group.' });
          return;
        }

        const goalId = `sg-${crypto.randomUUID()}`;
        const nowIso = new Date().toISOString();

        await runInTransaction(db, async (client) => {
          await client.query(
            `INSERT INTO savings_goals (id, household_id, owner_id, scope, title, target_amount, timeframe, target_date, created_at)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
            [
              goalId,
              householdId,
              sessionUser.id,
              scope,
              title,
              targetAmount,
              timeframe,
              targetDate || null,
              nowIso,
            ]
          );

          const initialContribs = Array.isArray(body.contributions) ? body.contributions : [];
          for (const c of initialContribs) {
            const amt = Number(c.amount);
            if (!amt || amt <= 0) continue;
            const contribId = `gc-${crypto.randomUUID()}`;
            const txId = `tx-${crypto.randomUUID()}`;
            const dateIso = String(c.dateIso || nowIso.slice(0, 10));

            await client.query(
              `INSERT INTO goal_contributions (id, goal_id, member_id, member_name, amount, date_iso, note, linked_transaction_id, created_at)
               VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
              [
                contribId,
                goalId,
                sessionUser.id,
                sessionUser.first_name,
                amt,
                dateIso,
                c.note || null,
                txId,
                nowIso,
              ]
            );

            await client.query(
              `INSERT INTO transactions
                (id, household_id, month_key, occurred_on, title, category, kind, visibility, payer_id, payer_name, amount, payment_method, note, linked_goal_id, linked_contribution_id, created_at)
               VALUES ($1, $2, $3, $4, $5, 'Goal contribution', 'goal_contribution', $6, $7, $8, $9, 'Bank transfer', $10, $11, $12, $13)`,
              [
                txId,
                householdId,
                dateIso.slice(0, 7),
                dateIso,
                title,
                scope === 'household' ? 'shared' : 'personal',
                sessionUser.id,
                sessionUser.first_name,
                amt,
                c.note || null,
                goalId,
                contribId,
                nowIso,
              ]
            );
          }

          const currency = await getEffectiveCurrency(client, sessionUser, scope, householdId);
          await evaluateServerGoalCompletion(client, { goalId, actorUserId: sessionUser.id, currency });
        });

        const bootstrap = await buildBootstrapPayload(db, sessionUser.id);
        const createdGoal = bootstrap.goals.find((g) => g.id === goalId) || null;
        sendJson(res, 201, { goalId, goal: createdGoal, bootstrap });
        return;
      }

      // PUT /api/goals/:id
      const goalMatch = pathname.match(/^\/api\/goals\/([^/]+)$/);
      if (req.method === 'PUT' && goalMatch) {
        const goalId = decodeURIComponent(goalMatch[1]);
        const { rows: prevRows } = await db.query('SELECT * FROM savings_goals WHERE id = $1', [
          goalId,
        ]);
        const prev = prevRows[0];
        if (!prev) {
          sendJson(res, 404, { error: 'Goal not found.' });
          return;
        }
        if (prev.owner_id !== sessionUser.id) {
          sendJson(res, 403, { error: 'Only the goal creator can edit this goal.' });
          return;
        }

        const body = await readJsonBody(req);
        const title = String(body.title ?? prev.title).trim();
        const targetAmount = Math.max(1, Math.round(Number(body.targetAmount)));
        const targetDate = body.targetDate ? String(body.targetDate).trim() : null;
        const scope = body.scope === 'household' ? 'household' : 'personal';
        const householdId = scope === 'household' ? body.householdId || null : null;

        if (!title) {
          sendJson(res, 400, { error: 'Goal title cannot be empty.' });
          return;
        }
        if (scope === 'household' && !(await isUserHouseholdMember(db, householdId, sessionUser.id))) {
          sendJson(res, 403, { error: 'You are not a member of the selected group.' });
          return;
        }

        const nextVis = scope === 'household' ? 'shared' : 'personal';
        await runInTransaction(db, async (client) => {
          await client.query(
            `UPDATE savings_goals
             SET title = $1, target_amount = $2, target_date = $3, scope = $4, household_id = $5
             WHERE id = $6`,
            [title, targetAmount, targetDate, scope, householdId, goalId]
          );

          await client.query(
            `UPDATE transactions
             SET title = $1, visibility = $2, household_id = $3
             WHERE linked_goal_id = $4`,
            [title, nextVis, householdId, goalId]
          );

          const currency = await getEffectiveCurrency(client, sessionUser, scope, householdId);
          await evaluateServerGoalCompletion(client, { goalId, actorUserId: sessionUser.id, currency });
        });

        sendJson(res, 200, { bootstrap: await buildBootstrapPayload(db, sessionUser.id) });
        return;
      }

      // DELETE /api/goals/:id
      if (req.method === 'DELETE' && goalMatch) {
        const goalId = decodeURIComponent(goalMatch[1]);
        const { rows: prevRows } = await db.query('SELECT * FROM savings_goals WHERE id = $1', [
          goalId,
        ]);
        const prev = prevRows[0];
        if (!prev) {
          sendJson(res, 404, { error: 'Goal not found.' });
          return;
        }
        if (prev.owner_id !== sessionUser.id) {
          sendJson(res, 403, { error: 'Only the goal creator can delete this goal.' });
          return;
        }

        await runInTransaction(db, async (client) => {
          await client.query(
            `UPDATE transactions
             SET title = $1, linked_goal_id = NULL, linked_contribution_id = NULL
             WHERE linked_goal_id = $2`,
            [prev.title, goalId]
          );

          await client.query('DELETE FROM savings_goals WHERE id = $1', [goalId]);
        });

        sendJson(res, 200, { bootstrap: await buildBootstrapPayload(db, sessionUser.id) });
        return;
      }

      // POST /api/categories
      if (req.method === 'POST' && pathname === '/api/categories') {
        const body = await readJsonBody(req);
        const name = String(body.name ?? '').trim();
        const kind = body.kind === 'income' ? 'income' : 'expense';
        const icon = String(body.icon || 'wallet');
        const color = String(body.color || '#1F5744');
        const lower = name.toLowerCase();

        if (!name) {
          sendJson(res, 400, { error: 'Category name cannot be blank.' });
          return;
        }
        if (lower === 'goal contribution' || lower === 'goals / savings' || lower === 'transfer') {
          sendJson(res, 400, { error: `"${name}" is a built-in transaction category.` });
          return;
        }
        const builtins = kind === 'income' ? BUILTIN_INCOME_LOWER : BUILTIN_EXPENSE_LOWER;
        if (builtins.has(lower)) {
          sendJson(res, 400, { error: `"${name}" already exists as a built-in category.` });
          return;
        }
        const { rows: dupRows } = await db.query(
          'SELECT name FROM custom_categories WHERE owner_id = $1 AND kind = $2 AND archived = FALSE AND LOWER(name) = LOWER($3)',
          [sessionUser.id, kind, name]
        );
        if (dupRows[0]) {
          sendJson(res, 409, { error: `You already have a "${dupRows[0].name}" category.` });
          return;
        }

        const id = `cat-${crypto.randomUUID()}`;
        const nowIso = new Date().toISOString();
        await db.query(
          `INSERT INTO custom_categories (id, owner_id, name, kind, icon, color, archived, created_at)
           VALUES ($1, $2, $3, $4, $5, $6, FALSE, $7)`,
          [id, sessionUser.id, name, kind, icon, color, nowIso]
        );

        const saved = { id, ownerId: sessionUser.id, name, kind, icon, color, archived: false };
        sendJson(res, 201, {
          category: saved,
          bootstrap: await buildBootstrapPayload(db, sessionUser.id),
        });
        return;
      }

      // PUT /api/categories/:id
      const catMatch = pathname.match(/^\/api\/categories\/([^/]+)$/);
      if (req.method === 'PUT' && catMatch) {
        const catId = decodeURIComponent(catMatch[1]);
        const { rows: prevRows } = await db.query(
          'SELECT * FROM custom_categories WHERE id = $1 AND owner_id = $2',
          [catId, sessionUser.id]
        );
        const prev = prevRows[0];
        if (!prev) {
          sendJson(res, 404, { error: 'Category not found.' });
          return;
        }

        const body = await readJsonBody(req);
        const name = String(body.name ?? prev.name).trim();
        const kind = body.kind === 'income' ? 'income' : 'expense';
        const icon = String(body.icon || prev.icon);
        const color = String(body.color || prev.color);
        const lower = name.toLowerCase();

        if (!name) {
          sendJson(res, 400, { error: 'Category name cannot be blank.' });
          return;
        }
        const builtins = kind === 'income' ? BUILTIN_INCOME_LOWER : BUILTIN_EXPENSE_LOWER;
        if (builtins.has(lower) || lower === 'goal contribution' || lower === 'transfer') {
          sendJson(res, 400, { error: `"${name}" already exists as a built-in category.` });
          return;
        }
        const { rows: dupRows } = await db.query(
          'SELECT name FROM custom_categories WHERE id != $1 AND owner_id = $2 AND kind = $3 AND archived = FALSE AND LOWER(name) = LOWER($4)',
          [catId, sessionUser.id, kind, name]
        );
        if (dupRows[0]) {
          sendJson(res, 409, { error: `You already have a "${dupRows[0].name}" category.` });
          return;
        }

        await runInTransaction(db, async (client) => {
          await client.query(
            'UPDATE custom_categories SET name = $1, kind = $2, icon = $3, color = $4 WHERE id = $5',
            [name, kind, icon, color, catId]
          );

          if (prev.name !== name) {
            await client.query(
              'UPDATE transactions SET category = $1 WHERE payer_id = $2 AND category = $3',
              [name, sessionUser.id, prev.name]
            );
            await client.query(
              'UPDATE budget_plans SET category = $1 WHERE owner_id = $2 AND category = $3',
              [name, sessionUser.id, prev.name]
            );
          }
        });

        const saved = { id: catId, ownerId: sessionUser.id, name, kind, icon, color, archived: false };
        sendJson(res, 200, {
          category: saved,
          bootstrap: await buildBootstrapPayload(db, sessionUser.id),
        });
        return;
      }

      // PATCH /api/categories/:id/archive
      const catArchMatch = pathname.match(/^\/api\/categories\/([^/]+)\/archive$/);
      if (req.method === 'PATCH' && catArchMatch) {
        const catId = decodeURIComponent(catArchMatch[1]);
        await db.query('UPDATE custom_categories SET archived = TRUE WHERE id = $1 AND owner_id = $2', [
          catId,
          sessionUser.id,
        ]);
        sendJson(res, 200, { bootstrap: await buildBootstrapPayload(db, sessionUser.id) });
        return;
      }

      // POST /api/households
      if (req.method === 'POST' && pathname === '/api/households') {
        const body = await readJsonBody(req);
        const name = String(body.name ?? '').trim();
        const country = body.country === 'IN' ? 'IN' : 'CA';
        const currency = body.currency === 'INR' ? 'INR' : 'CAD';
        const rawInvited = Array.isArray(body.invitedEmails)
          ? body.invitedEmails.map((e) => String(e).trim().toLowerCase()).filter(Boolean)
          : [];
        const invitedEmails = Array.from(
          new Set(rawInvited.filter((em) => em !== sessionUser.email.toLowerCase()))
        );

        if (!name) {
          sendJson(res, 400, { error: 'Group name is required.' });
          return;
        }

        for (const em of invitedEmails) {
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) {
            sendJson(res, 400, { error: `"${em}" is not a valid email address.` });
            return;
          }
        }

        const householdId = `hh-${crypto.randomUUID()}`;
        const nowIso = new Date().toISOString();
        const starterScale = currency === 'INR' ? 20 : 1;

        await runInTransaction(db, async (client) => {
          await client.query(
            'INSERT INTO households (id, name, country, currency, created_by, created_at) VALUES ($1, $2, $3, $4, $5, $6)',
            [householdId, name, country, currency, sessionUser.id, nowIso]
          );

          await client.query(
            "INSERT INTO household_members (household_id, user_id, role, joined_at) VALUES ($1, $2, 'owner', $3)",
            [householdId, sessionUser.id, nowIso]
          );

          const starterCategories = [
            { category: 'Home & bills', limitAmount: 2000 * starterScale },
            { category: 'Groceries', limitAmount: 800 * starterScale },
            { category: 'Transport', limitAmount: 500 * starterScale },
          ];
          for (const starter of starterCategories) {
            await client.query(
              `INSERT INTO budget_plans (id, household_id, owner_id, scope, category, limit_amount, alert_thresholds_json, created_at)
               VALUES ($1, $2, $3, 'household', $4, $5, '[80,90,100]', $6)`,
              [
                `bp-${crypto.randomUUID()}`,
                householdId,
                sessionUser.id,
                starter.category,
                starter.limitAmount,
                nowIso,
              ]
            );
          }

          for (const em of invitedEmails) {
            const { rows: targetUsers } = await client.query(
              'SELECT id, email FROM users WHERE LOWER(email) = LOWER($1)',
              [em]
            );
            const targetUser = targetUsers[0];
            const canonicalEmail = targetUser?.email ?? em;

            await client.query(
              `INSERT INTO invitations (id, household_id, email, role, status, invited_by, created_at)
               VALUES ($1, $2, $3, 'member', 'pending', $4, $5)`,
              [`inv-${crypto.randomUUID()}`, householdId, canonicalEmail, sessionUser.id, nowIso]
            );

            if (targetUser) {
              await client.query(
                `INSERT INTO notifications (id, user_id, scope, household_id, title, detail, time_label, unread, created_at)
                 VALUES ($1, $2, 'personal', NULL, $3, $4, 'Just now', TRUE, $5)`,
                [
                  `notif-inv-${crypto.randomUUID()}`,
                  targetUser.id,
                  `Group invitation: ${name}`,
                  `${sessionUser.first_name} invited you to join ${name}.`,
                  nowIso,
                ]
              );
            }
          }
        });

        sendJson(res, 201, {
          householdId,
          bootstrap: await buildBootstrapPayload(db, sessionUser.id),
        });
        return;
      }

      // PATCH /api/households/:id
      const hhMatch = pathname.match(/^\/api\/households\/([^/]+)$/);
      if (req.method === 'PATCH' && hhMatch) {
        const householdId = decodeURIComponent(hhMatch[1]);
        const membership = await isUserHouseholdMember(db, householdId, sessionUser.id);
        if (!membership || membership.role !== 'owner') {
          sendJson(res, 403, { error: 'Only the group owner can update group settings.' });
          return;
        }
        const body = await readJsonBody(req);
        const { rows: prevRows } = await db.query('SELECT * FROM households WHERE id = $1', [
          householdId,
        ]);
        const prev = prevRows[0];
        if (!prev) {
          sendJson(res, 404, { error: 'Group not found.' });
          return;
        }
        const name = typeof body.name === 'string' && body.name.trim() ? body.name.trim() : prev.name;
        const currency =
          body.currency === 'CAD' || body.currency === 'INR' ? body.currency : prev.currency;
        await db.query('UPDATE households SET name = $1, currency = $2 WHERE id = $3', [
          name,
          currency,
          householdId,
        ]);
        sendJson(res, 200, { bootstrap: await buildBootstrapPayload(db, sessionUser.id) });
        return;
      }

      // DELETE /api/households/:id
      if (req.method === 'DELETE' && hhMatch) {
        const householdId = decodeURIComponent(hhMatch[1]);
        const membership = await isUserHouseholdMember(db, householdId, sessionUser.id);
        if (!membership || membership.role !== 'owner') {
          sendJson(res, 403, { error: 'Only the group owner can delete this group.' });
          return;
        }

        await runInTransaction(db, async (client) => {
          await client.query(
            "UPDATE transactions SET visibility = 'personal', household_id = NULL WHERE household_id = $1",
            [householdId]
          );
          await client.query(
            "UPDATE savings_goals SET scope = 'personal', household_id = NULL WHERE household_id = $1",
            [householdId]
          );
          await client.query('DELETE FROM households WHERE id = $1', [householdId]);
        });

        sendJson(res, 200, { bootstrap: await buildBootstrapPayload(db, sessionUser.id) });
        return;
      }

      // POST /api/households/:id/invitations
      const hhInviteMatch = pathname.match(/^\/api\/households\/([^/]+)\/invitations$/);
      if (req.method === 'POST' && hhInviteMatch) {
        const householdId = decodeURIComponent(hhInviteMatch[1]);
        const actor = await isUserHouseholdMember(db, householdId, sessionUser.id);
        if (!actor || actor.role !== 'owner') {
          sendJson(res, 403, { error: 'Only the group owner can send invitations.' });
          return;
        }
        const { rows: hhRows } = await db.query('SELECT name FROM households WHERE id = $1', [
          householdId,
        ]);
        const householdRow = hhRows[0];
        const body = await readJsonBody(req);
        const email = String(body.email ?? '').trim().toLowerCase();
        const role = body.role === 'owner' ? 'owner' : 'member';

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          sendJson(res, 400, { error: 'Enter a valid email address.' });
          return;
        }
        if (email === sessionUser.email.toLowerCase()) {
          sendJson(res, 400, { error: 'You are already a member of this group.' });
          return;
        }

        const { rows: targetUsers } = await db.query(
          'SELECT id, email FROM users WHERE LOWER(email) = LOWER($1)',
          [email]
        );
        const targetUser = targetUsers[0];
        if (targetUser && (await isUserHouseholdMember(db, householdId, targetUser.id))) {
          sendJson(res, 409, { error: 'This user is already a member of this group.' });
          return;
        }
        const { rows: existingPending } = await db.query(
          "SELECT id FROM invitations WHERE household_id = $1 AND status = 'pending' AND LOWER(email) = LOWER($2)",
          [householdId, email]
        );
        if (existingPending.length > 0) {
          sendJson(res, 409, { error: 'An invitation is already pending for this email.' });
          return;
        }

        const invitationId = `inv-${crypto.randomUUID()}`;
        const canonicalEmail = targetUser?.email ?? email;
        const nowIso = new Date().toISOString();
        await runInTransaction(db, async (client) => {
          await client.query(
            `INSERT INTO invitations (id, household_id, email, role, status, invited_by, created_at)
             VALUES ($1, $2, $3, $4, 'pending', $5, $6)`,
            [invitationId, householdId, canonicalEmail, role, sessionUser.id, nowIso]
          );

          if (targetUser) {
            await client.query(
              `INSERT INTO notifications (id, user_id, scope, household_id, title, detail, time_label, unread, created_at)
               VALUES ($1, $2, 'personal', NULL, $3, $4, 'Just now', TRUE, $5)`,
              [
                `notif-inv-${crypto.randomUUID()}`,
                targetUser.id,
                `Group invitation: ${householdRow?.name ?? 'Shared group'}`,
                `${sessionUser.first_name} invited you to join ${householdRow?.name ?? 'a shared group'}.`,
                nowIso,
              ]
            );
          }
        });

        sendJson(res, 201, {
          invitationId,
          bootstrap: await buildBootstrapPayload(db, sessionUser.id),
        });
        return;
      }

      // POST /api/invitations/:id/accept
      const invAcceptMatch = pathname.match(/^\/api\/invitations\/([^/]+)\/accept$/);
      if (req.method === 'POST' && invAcceptMatch) {
        const invId = decodeURIComponent(invAcceptMatch[1]);
        const { rows: invRows } = await db.query('SELECT * FROM invitations WHERE id = $1', [invId]);
        const inv = invRows[0];
        if (!inv) {
          sendJson(res, 404, { error: 'Invitation not found.' });
          return;
        }
        if (inv.status !== 'pending') {
          sendJson(res, 400, { error: 'This invitation has already been processed.' });
          return;
        }
        if (inv.email.toLowerCase() !== sessionUser.email.toLowerCase()) {
          sendJson(res, 403, { error: 'Only the invited Nestwise account can accept this invitation.' });
          return;
        }

        const { rows: invitedUsers } = await db.query(
          'SELECT id FROM users WHERE LOWER(email) = LOWER($1)',
          [inv.email]
        );
        const invitedUser = invitedUsers[0];
        if (!invitedUser) {
          sendJson(res, 404, {
            error: 'Only registered Nestwise accounts can become group members.',
          });
          return;
        }

        await runInTransaction(db, async (client) => {
          await client.query("UPDATE invitations SET status = 'accepted' WHERE id = $1", [invId]);
          await client.query(
            `INSERT INTO household_members (household_id, user_id, role, joined_at)
             VALUES ($1, $2, $3, $4)
             ON CONFLICT (household_id, user_id) DO NOTHING`,
            [inv.household_id, invitedUser.id, inv.role, new Date().toISOString()]
          );
        });

        sendJson(res, 200, { bootstrap: await buildBootstrapPayload(db, sessionUser.id) });
        return;
      }

      // POST /api/invitations/:id/decline
      const invDeclineMatch = pathname.match(/^\/api\/invitations\/([^/]+)\/decline$/);
      if (req.method === 'POST' && invDeclineMatch) {
        const invId = decodeURIComponent(invDeclineMatch[1]);
        const { rows: invRows } = await db.query('SELECT * FROM invitations WHERE id = $1', [invId]);
        const inv = invRows[0];
        if (!inv) {
          sendJson(res, 404, { error: 'Invitation not found.' });
          return;
        }
        if (inv.email.toLowerCase() !== sessionUser.email.toLowerCase()) {
          sendJson(res, 403, { error: 'Only the invited account can decline this invitation.' });
          return;
        }
        await db.query("UPDATE invitations SET status = 'declined' WHERE id = $1", [invId]);
        sendJson(res, 200, { bootstrap: await buildBootstrapPayload(db, sessionUser.id) });
        return;
      }

      // DELETE /api/invitations/:id (owner revokes a pending invite)
      const invDeleteMatch = pathname.match(/^\/api\/invitations\/([^/]+)$/);
      if (req.method === 'DELETE' && invDeleteMatch) {
        const invId = decodeURIComponent(invDeleteMatch[1]);
        const { rows: invRows } = await db.query('SELECT * FROM invitations WHERE id = $1', [invId]);
        const inv = invRows[0];
        if (!inv) {
          sendJson(res, 404, { error: 'Invitation not found.' });
          return;
        }
        const actor = await isUserHouseholdMember(db, inv.household_id, sessionUser.id);
        if (!actor || actor.role !== 'owner') {
          sendJson(res, 403, { error: 'Only the group owner can cancel invitations.' });
          return;
        }
        await db.query('DELETE FROM invitations WHERE id = $1', [invId]);
        sendJson(res, 200, { bootstrap: await buildBootstrapPayload(db, sessionUser.id) });
        return;
      }

      // DELETE /api/households/:id/members/:memberId
      const hhMemberMatch = pathname.match(/^\/api\/households\/([^/]+)\/members\/([^/]+)$/);
      if (req.method === 'DELETE' && hhMemberMatch) {
        const householdId = decodeURIComponent(hhMemberMatch[1]);
        const memberId = decodeURIComponent(hhMemberMatch[2]);
        const actor = await isUserHouseholdMember(db, householdId, sessionUser.id);
        if (!actor) {
          sendJson(res, 403, { error: 'Not a member of this group.' });
          return;
        }
        const isSelfLeave = memberId === sessionUser.id && actor.role !== 'owner';
        const isOwnerRemove = actor.role === 'owner' && memberId !== sessionUser.id;
        if (!isSelfLeave && !isOwnerRemove) {
          sendJson(res, 403, { error: 'Operation not permitted.' });
          return;
        }

        await db.query('DELETE FROM household_members WHERE household_id = $1 AND user_id = $2', [
          householdId,
          memberId,
        ]);
        sendJson(res, 200, { bootstrap: await buildBootstrapPayload(db, sessionUser.id) });
        return;
      }

      // POST /api/notifications/mark-read
      if (req.method === 'POST' && pathname === '/api/notifications/mark-read') {
        const body = await readJsonBody(req);
        if (body.scope === 'household' && body.householdId) {
          if (await isUserHouseholdMember(db, body.householdId, sessionUser.id)) {
            await db.query(
              "UPDATE notifications SET unread = FALSE WHERE scope = 'household' AND household_id = $1",
              [body.householdId]
            );
          }
        } else {
          await db.query(
            "UPDATE notifications SET unread = FALSE WHERE scope = 'personal' AND user_id = $1",
            [sessionUser.id]
          );
        }
        sendJson(res, 200, { bootstrap: await buildBootstrapPayload(db, sessionUser.id) });
        return;
      }

      sendJson(res, 404, { error: `Unknown endpoint: ${req.method} ${pathname}` });
    } catch (err) {
      const status = typeof err?.statusCode === 'number' ? err.statusCode : 500;
      const message = err instanceof Error ? err.message : 'Internal server error';
      if (status >= 500) {
        console.error('[Nestwise API error]', err);
      }
      sendJson(res, status, { error: message });
    }
  });

  return server;
}

const isEntrypoint =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

async function startServer() {
  const port = Number(process.env.PORT || 4000);
  const host = process.env.HOST || '0.0.0.0';

  const db = await initDatabase();
  const server = createAppServer(db);

  const shutdown = async () => {
    server.close(async () => {
      try {
        await db.end();
      } catch {
        // Ignore pool shutdown errors
      }
      process.exit(0);
    });
  };
  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);

  server.listen(port, host, () => {
    console.log(`Nestwise API & server listening on http://${host}:${port} (PostgreSQL)`);
  });
}

if (isEntrypoint) {
  startServer().catch((err) => {
    console.error('[Nestwise startup failed]', err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
