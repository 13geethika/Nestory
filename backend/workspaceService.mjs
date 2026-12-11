import { DEFAULT_OVERVIEW_WIDGETS } from './db.mjs';

function parseJsonSafe(raw, fallback) {
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function mapUserRow(row, role = 'owner') {
  return {
    id: row.id,
    name: row.name,
    firstName: row.first_name,
    initials: row.initials,
    role,
    email: row.email,
    language: row.language,
  };
}

export function isUserHouseholdMember(db, householdId, userId) {
  if (!householdId || !userId) return false;
  const row = db
    .prepare('SELECT role FROM household_members WHERE household_id = ? AND user_id = ?')
    .get(householdId, userId);
  return row ?? null;
}

export function buildBootstrapPayload(db, userId) {
  const userRow = db
    .prepare(
      `SELECT id, name, first_name, initials, email, preferred_currency,
              language, theme, overview_widgets_json
       FROM users WHERE id = ?`
    )
    .get(userId);

  if (!userRow) return null;

  const memberships = db
    .prepare(
      `SELECT h.id, h.name, h.country, h.currency
       FROM household_members hm
       JOIN households h ON h.id = hm.household_id
       WHERE hm.user_id = ?
       ORDER BY h.created_at ASC`
    )
    .all(userId);

  const householdIds = memberships.map((h) => h.id);

  const households = memberships.map((hh) => {
    const memberRows = db
      .prepare(
        `SELECT u.id, u.name, u.first_name, u.initials, u.email, u.language, hm.role
         FROM household_members hm
         JOIN users u ON u.id = hm.user_id
         WHERE hm.household_id = ?
         ORDER BY CASE WHEN hm.role = 'owner' THEN 0 ELSE 1 END, hm.joined_at ASC`
      )
      .all(hh.id);

    return {
      id: hh.id,
      name: hh.name,
      country: hh.country,
      currency: hh.currency,
      members: memberRows.map((m) => mapUserRow(m, m.role)),
    };
  });

  const hhPlaceholders = householdIds.map(() => '?').join(',');

  const txRows = householdIds.length
    ? db
        .prepare(
          `SELECT * FROM transactions
           WHERE payer_id = ?
              OR (visibility = 'shared' AND household_id IN (${hhPlaceholders}))
           ORDER BY occurred_on DESC, created_at DESC`
        )
        .all(userId, ...householdIds)
    : db
        .prepare(
          `SELECT * FROM transactions
           WHERE payer_id = ?
           ORDER BY occurred_on DESC, created_at DESC`
        )
        .all(userId);

  const transactions = txRows.map((r) => ({
    id: r.id,
    ...(r.household_id ? { householdId: r.household_id } : {}),
    monthKey: r.month_key,
    occurredOn: r.occurred_on,
    title: r.title,
    category: r.category,
    kind: r.kind,
    visibility: r.visibility,
    payerId: r.payer_id,
    payerName: r.payer_name,
    amount: Number(r.amount),
    ...(r.payment_method ? { paymentMethod: r.payment_method } : {}),
    ...(r.recurring ? { recurring: r.recurring } : {}),
    ...(r.note ? { note: r.note } : {}),
    ...(r.linked_goal_id ? { linkedGoalId: r.linked_goal_id } : {}),
    ...(r.linked_contribution_id ? { linkedContributionId: r.linked_contribution_id } : {}),
  }));

  const budgetRows = householdIds.length
    ? db
        .prepare(
          `SELECT * FROM budget_plans
           WHERE (scope = 'personal' AND owner_id = ?)
              OR (scope = 'household' AND household_id IN (${hhPlaceholders}))
           ORDER BY created_at ASC`
        )
        .all(userId, ...householdIds)
    : db
        .prepare(
          `SELECT * FROM budget_plans
           WHERE scope = 'personal' AND owner_id = ?
           ORDER BY created_at ASC`
        )
        .all(userId);

  const budgetPlans = budgetRows.map((r) => ({
    id: r.id,
    ...(r.household_id ? { householdId: r.household_id } : {}),
    ...(r.owner_id ? { ownerId: r.owner_id } : {}),
    scope: r.scope,
    category: r.category,
    limitAmount: Number(r.limit_amount),
    alertThresholds: parseJsonSafe(r.alert_thresholds_json, [80, 90, 100]),
  }));

  const goalRows = householdIds.length
    ? db
        .prepare(
          `SELECT * FROM savings_goals
           WHERE owner_id = ?
              OR (scope = 'household' AND household_id IN (${hhPlaceholders}))
           ORDER BY created_at DESC`
        )
        .all(userId, ...householdIds)
    : db
        .prepare(
          `SELECT * FROM savings_goals
           WHERE owner_id = ?
           ORDER BY created_at DESC`
        )
        .all(userId);

  const goalIds = goalRows.map((g) => g.id);
  const contribsByGoal = new Map();
  if (goalIds.length > 0) {
    const goalPlaceholders = goalIds.map(() => '?').join(',');
    const contribRows = db
      .prepare(
        `SELECT * FROM goal_contributions
         WHERE goal_id IN (${goalPlaceholders})
         ORDER BY date_iso ASC, created_at ASC`
      )
      .all(...goalIds);

    for (const c of contribRows) {
      const list = contribsByGoal.get(c.goal_id) ?? [];
      list.push({
        id: c.id,
        memberId: c.member_id,
        memberName: c.member_name,
        amount: Number(c.amount),
        dateIso: c.date_iso,
        ...(c.note ? { note: c.note } : {}),
        ...(c.linked_transaction_id ? { linkedTransactionId: c.linked_transaction_id } : {}),
      });
      contribsByGoal.set(c.goal_id, list);
    }
  }

  const goals = goalRows.map((g) => ({
    id: g.id,
    ...(g.household_id ? { householdId: g.household_id } : {}),
    ownerId: g.owner_id,
    scope: g.scope,
    title: g.title,
    targetAmount: Number(g.target_amount),
    timeframe: g.timeframe,
    ...(g.target_date ? { targetDate: g.target_date } : {}),
    contributions: contribsByGoal.get(g.id) ?? [],
  }));

  const customCatRows = db
    .prepare('SELECT * FROM custom_categories WHERE owner_id = ? ORDER BY created_at ASC')
    .all(userId);

  const customCategories = customCatRows.map((c) => ({
    id: c.id,
    ownerId: c.owner_id,
    name: c.name,
    kind: c.kind,
    icon: c.icon,
    color: c.color,
    archived: Boolean(c.archived),
  }));

  const invRows = householdIds.length
    ? db
        .prepare(
          `SELECT i.*, hh.name AS household_name
           FROM invitations i
           JOIN households hh ON hh.id = i.household_id
           JOIN users target_u ON LOWER(target_u.email) = LOWER(i.email)
           WHERE i.status = 'pending'
             AND (i.household_id IN (${hhPlaceholders}) OR LOWER(i.email) = LOWER(?))
           ORDER BY i.created_at DESC`
        )
        .all(...householdIds, userRow.email)
    : db
        .prepare(
          `SELECT i.*, hh.name AS household_name
           FROM invitations i
           JOIN households hh ON hh.id = i.household_id
           JOIN users target_u ON LOWER(target_u.email) = LOWER(i.email)
           WHERE i.status = 'pending'
             AND LOWER(i.email) = LOWER(?)
           ORDER BY i.created_at DESC`
        )
        .all(userRow.email);

  const invitations = invRows.map((i) => ({
    id: i.id,
    householdId: i.household_id,
    householdName: i.household_name,
    email: i.email,
    role: i.role,
    status: i.status,
    sentAtLabel: formatRelativeLabel(i.created_at),
  }));

  const notifRows = householdIds.length
    ? db
        .prepare(
          `SELECT * FROM notifications
           WHERE (scope = 'personal' AND user_id = ?)
              OR (scope = 'household' AND household_id IN (${hhPlaceholders}))
           ORDER BY created_at DESC
           LIMIT 50`
        )
        .all(userId, ...householdIds)
    : db
        .prepare(
          `SELECT * FROM notifications
           WHERE scope = 'personal' AND user_id = ?
           ORDER BY created_at DESC
           LIMIT 50`
        )
        .all(userId);

  const notifications = notifRows.map((n) => ({
    id: n.id,
    scope: n.scope,
    ...(n.household_id ? { householdId: n.household_id } : {}),
    title: n.title,
    detail: n.detail,
    timeLabel: n.time_label || formatRelativeLabel(n.created_at),
    unread: Boolean(n.unread),
  }));

  const directoryRows = db
    .prepare('SELECT id, name, first_name, initials, email, language FROM users ORDER BY name ASC')
    .all();

  const knownAccounts = directoryRows.map((u) => mapUserRow(u, 'member'));

  return {
    user: mapUserRow(userRow, 'owner'),
    currency: userRow.preferred_currency,
    theme: userRow.theme,
    overviewWidgets: parseJsonSafe(userRow.overview_widgets_json, DEFAULT_OVERVIEW_WIDGETS),
    knownAccounts,
    households,
    transactions,
    budgetPlans,
    goals,
    customCategories,
    invitations,
    notifications,
  };
}

function formatRelativeLabel(isoString) {
  const diffMs = Date.now() - Date.parse(isoString);
  if (Number.isNaN(diffMs) || diffMs < 60_000) return 'Just now';
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export function evaluateServerBudgetAlerts(db, { userId, scope, householdId, monthKey, currency }) {
  if (!monthKey) return;
  if (scope === 'household' && !householdId) return;

  const plans =
    scope === 'personal'
      ? db
          .prepare("SELECT * FROM budget_plans WHERE scope = 'personal' AND owner_id = ?")
          .all(userId)
      : db
          .prepare("SELECT * FROM budget_plans WHERE scope = 'household' AND household_id = ?")
          .all(householdId);

  if (plans.length === 0) return;

  const txs =
    scope === 'personal'
      ? db
          .prepare(
            "SELECT category, amount FROM transactions WHERE payer_id = ? AND visibility = 'personal' AND kind = 'expense' AND month_key = ?"
          )
          .all(userId, monthKey)
      : db
          .prepare(
            "SELECT category, amount FROM transactions WHERE household_id = ? AND visibility = 'shared' AND kind = 'expense' AND month_key = ?"
          )
          .all(householdId, monthKey);

  const spentByCat = new Map();
  for (const t of txs) {
    spentByCat.set(t.category, (spentByCat.get(t.category) ?? 0) + Number(t.amount));
  }

  const scopeKey = scope === 'personal' ? userId : householdId;
  const prefix = currency === 'INR' ? '₹' : 'CA$';
  const nowIso = new Date().toISOString();

  for (const bp of plans) {
    const limit = Number(bp.limit_amount);
    if (limit <= 0) continue;
    const spent = spentByCat.get(bp.category) ?? 0;
    const pct = Math.round((spent / limit) * 100);
    const thresholds = parseJsonSafe(bp.alert_thresholds_json, [80, 90, 100]).sort((a, b) => a - b);

    const crossed = thresholds.filter((th) => {
      if (pct < th) return false;
      const alertKey = `${scope}:${scopeKey}:${monthKey}:${bp.id}:${th}`;
      const existing = db.prepare('SELECT 1 FROM alert_triggers WHERE alert_key = ?').get(alertKey);
      return !existing;
    });

    if (crossed.length === 0) continue;

    for (const th of crossed) {
      const alertKey = `${scope}:${scopeKey}:${monthKey}:${bp.id}:${th}`;
      db.prepare('INSERT OR IGNORE INTO alert_triggers (alert_key, created_at) VALUES (?, ?)').run(
        alertKey,
        nowIso
      );
    }

    const highest = crossed[crossed.length - 1];
    const notifId = `notif-budget-${bp.id}-${monthKey}-${highest}-${Date.now()}`;
    const title =
      highest >= 100
        ? `${bp.category} budget reached ${pct}%`
        : `${bp.category} budget crossed ${highest}%`;
    const detail = `${prefix}${Math.round(spent).toLocaleString()} spent of ${prefix}${Math.round(limit).toLocaleString()} limit for ${monthKey}.`;

    db.prepare(
      `INSERT INTO notifications (id, user_id, scope, household_id, dedupe_key, title, detail, time_label, unread, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'Just now', 1, ?)`
    ).run(
      notifId,
      userId,
      scope,
      scope === 'household' ? householdId : null,
      `${scope}:${scopeKey}:${monthKey}:${bp.id}:${highest}`,
      title,
      detail,
      nowIso
    );
  }
}

export function evaluateServerGoalCompletion(db, { goalId, actorUserId, currency }) {
  const goal = db.prepare('SELECT * FROM savings_goals WHERE id = ?').get(goalId);
  if (!goal) return;

  const sumRow = db
    .prepare('SELECT COALESCE(SUM(amount), 0) AS total FROM goal_contributions WHERE goal_id = ?')
    .get(goalId);
  const totalSaved = Number(sumRow?.total ?? 0);
  const target = Number(goal.target_amount);
  if (target <= 0 || totalSaved < target) return;

  const dedupeKey = `goal:${goalId}:reached`;
  const already = db.prepare('SELECT 1 FROM alert_triggers WHERE alert_key = ?').get(dedupeKey);
  if (already) return;

  const nowIso = new Date().toISOString();
  db.prepare('INSERT OR IGNORE INTO alert_triggers (alert_key, created_at) VALUES (?, ?)').run(
    dedupeKey,
    nowIso
  );

  const prefix = currency === 'INR' ? '₹' : 'CA$';
  const notifId = `notif-goal-${goalId}-${Date.now()}`;
  db.prepare(
    `INSERT INTO notifications (id, user_id, scope, household_id, dedupe_key, title, detail, time_label, unread, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'Just now', 1, ?)`
  ).run(
    notifId,
    actorUserId,
    goal.scope,
    goal.scope === 'household' ? goal.household_id : null,
    dedupeKey,
    `Goal reached: ${goal.title}`,
    `Saved ${prefix}${Math.round(totalSaved).toLocaleString()} of ${prefix}${Math.round(target).toLocaleString()}.`,
    nowIso
  );
}
