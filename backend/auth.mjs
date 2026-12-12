import crypto from 'node:crypto';

const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password, storedHash) {
  const [salt, hexKey] = String(storedHash).split(':');
  if (!salt || !hexKey) return false;
  const candidate = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(hexKey, 'hex');
  if (candidate.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(candidate, storedBuf);
}

export async function createSession(db, userId) {
  const token = crypto.randomBytes(32).toString('hex');
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_MS).toISOString();
  await db.query(
    'INSERT INTO sessions (token, user_id, expires_at, created_at) VALUES ($1, $2, $3, $4)',
    [token, userId, expiresAt, now.toISOString()]
  );
  return token;
}

export function extractBearerToken(req) {
  const auth = req.headers.authorization;
  if (!auth || typeof auth !== 'string') return null;
  if (!auth.startsWith('Bearer ')) return null;
  return auth.slice(7).trim() || null;
}

export async function resolveSessionUser(db, req) {
  const token = extractBearerToken(req);
  if (!token) return null;

  const { rows } = await db.query(
    `SELECT u.id, u.name, u.first_name, u.initials, u.email, u.preferred_currency,
            u.language, u.theme, u.overview_widgets_json, s.expires_at
     FROM sessions s
     JOIN users u ON u.id = s.user_id
     WHERE s.token = $1`,
    [token]
  );

  const row = rows[0];
  if (!row) return null;
  if (row.expires_at < new Date().toISOString()) {
    await db.query('DELETE FROM sessions WHERE token = $1', [token]);
    return null;
  }

  return row;
}

export async function deleteSession(db, token) {
  if (!token) return;
  await db.query('DELETE FROM sessions WHERE token = $1', [token]);
}

export function deriveNameParts(fullName) {
  const trimmed = String(fullName ?? '').trim();
  const parts = trimmed.split(/\s+/).filter(Boolean);
  const firstName = parts[0] || 'User';
  const initials =
    parts
      .map((p) => p[0])
      .join('')
      .slice(0, 2)
      .toUpperCase() || 'U';
  return { name: trimmed, firstName, initials };
}
