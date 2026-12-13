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

export async function isUserHouseholdMember(db, householdId, userId) {
  if (!householdId || !userId) return false;
  const { rows } = await db.query(
    'SELECT role FROM household_members WHERE household_id = $1 AND user_id = $2',
    [householdId, userId]
  );
  return rows[0] ?? null;
}

export async function buildBootstrapPayload(db, userId) {
  const { rows: userRows } = await db.query(
    `SELECT id, name, first_name, initials, email, preferred_currency,
            language, theme, overview_widgets_json
     FROM users WHERE id = $1`,
    [userId]
  );
  const userRow = userRows[0];
  if (!userRow) return null;

  const { rows: memberships } = await db.query(
    `SELECT h.id, h.name, h.country, h.currency
     FROM household_members hm
     JOIN households h ON h.id = hm.household_id
     WHERE hm.user_id = $1
     ORDER BY h.created_at ASC`,
    [userId]
  );

  const householdIds = memberships.map((h) => h.id);

  const membersByHousehold = new Map();
  if (householdIds.length > 0) {
    const { rows: memberRows } = await db.query(
      `SELECT hm.household_id, u.id, u.name, u.first_name, u.initials, u.email, u.language, hm.role
       FROM household_members hm
       JOIN users u ON u.id = hm.user_id
       WHERE hm.household_id = ANY($1::text[])
       ORDER BY CASE WHEN hm.role = 'owner' THEN 0 ELSE 1 END, hm.joined_at ASC`,
      [householdIds]
    );
    for (const m of memberRows) {
      const list = membersByHousehold.get(m.household_id) ?? [];
      list.push(mapUserRow(m, m.role));
      membersByHousehold.set(m.household_id, list);
    }
  }

  const households = memberships.map((hh) => ({
    id: hh.id,
    name: hh.name,
    country: hh.country,
    currency: hh.currency,
    members: membersByHousehold.get(hh.id) ?? [],
  }));

  const { rows: txRows } = householdIds.length
    ? await db.query(
        `SELECT * FROM transactions
         WHERE payer_id = $1
            OR (visibility = 'shared' AND household_id = ANY($2::text[]))
         ORDER BY occurred_on DESC, created_at DESC`,
        [userId, householdIds]
      )
    : await db.query(
        `SELECT * FROM transactions
         WHERE payer_id = $1
         ORDER BY occurred_on DESC, created_at DESC`,
        [userId]
      );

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

  const { rows: budgetRows } = householdIds.length
    ? await db.query(
        `SELECT * FROM budget_plans
         WHERE (scope = 'personal' AND owner_id = $1)
            OR (scope = 'household' AND household_id = ANY($2::text[]))
         ORDER BY created_at ASC`,
        [userId, householdIds]
      )
    : await db.query(
        `SELECT * FROM budget_plans
         WHERE scope = 'personal' AND owner_id = $1
         ORDER BY created_at ASC`,
        [userId]
      );

  const budgetPlans = budgetRows.map((r) => ({
    id: r.id,
    ...(r.household_id ? { householdId: r.household_id } : {}),
    ...(r.owner_id ? { ownerId: r.owner_id } : {}),
    scope: r.scope,
    category: r.category,
    limitAmount: Number(r.limit_amount),
    alertThresholds: parseJsonSafe(r.alert_thresholds_json, [80, 90, 100]),
  }));

  const { rows: goalRows } = householdIds.length
    ? await db.query(
        `SELECT * FROM savings_goals
         WHERE owner_id = $1
            OR (scope = 'household' AND household_id = ANY($2::text[]))
         ORDER BY created_at DESC`,
        [userId, householdIds]
      )
    : await db.query(
        `SELECT * FROM savings_goals
         WHERE owner_id = $1
         ORDER BY created_at DESC`,
        [userId]
      );

  const goalIds = goalRows.map((g) => g.id);
  const contribsByGoal = new Map();
  if (goalIds.length > 0) {
    const { rows: contribRows } = await db.query(
      `SELECT * FROM goal_contributions
       WHERE goal_id = ANY($1::text[])
       ORDER BY date_iso ASC, created_at ASC`,
      [goalIds]
    );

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

  const { rows: customCatRows } = await db.query(
    'SELECT * FROM custom_categories WHERE owner_id = $1 ORDER BY created_at ASC',
    [userId]
  );

  const customCategories = customCatRows.map((c) => ({
    id: c.id,
    ownerId: c.owner_id,
    name: c.name,
    kind: c.kind,
    icon: c.icon,
    color: c.color,
    archived: Boolean(c.archived),
  }));

  const { rows: invRows } = householdIds.length
    ? await db.query(
        `SELECT i.*, hh.name AS household_name
         FROM invitations i
         JOIN households hh ON hh.id = i.household_id
         WHERE i.status = 'pending'
           AND (i.household_id = ANY($1::text[]) OR LOWER(i.email) = LOWER($2))
         ORDER BY i.created_at DESC`,
        [householdIds, userRow.email]
      )
    : await db.query(
        `SELECT i.*, hh.name AS household_name
         FROM invitations i
         JOIN households hh ON hh.id = i.household_id
         WHERE i.status = 'pending'
           AND LOWER(i.email) = LOWER($1)
         ORDER BY i.created_at DESC`,
        [userRow.email]
      );

  const invitations = invRows.map((i) => ({
    id: i.id,
    householdId: i.household_id,
    householdName: i.household_name,
    email: i.email,
    role: i.role,
    status: i.status,
    sentAtLabel: formatRelativeLabel(i.created_at),
  }));

  const { rows: notifRows } = householdIds.length
    ? await db.query(
        `SELECT * FROM notifications
         WHERE (scope = 'personal' AND user_id = $1)
            OR (scope = 'household' AND household_id = ANY($2::text[]))
         ORDER BY created_at DESC
         LIMIT 50`,
        [userId, householdIds]
      )
    : await db.query(
        `SELECT * FROM notifications
         WHERE scope = 'personal' AND user_id = $1
         ORDER BY created_at DESC
         LIMIT 50`,
        [userId]
      );

  const notifications = notifRows.map((n) => ({
    id: n.id,
    scope: n.scope,
    ...(n.household_id ? { householdId: n.household_id } : {}),
    title: n.title,
    detail: n.detail,
    timeLabel: n.time_label || formatRelativeLabel(n.created_at),
    unread: Boolean(n.unread),
  }));

  const { rows: directoryRows } = await db.query(
    'SELECT id, name, first_name, initials, email, language FROM users ORDER BY name ASC'
  );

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

function formatNotificationAmount(amount, currency) {
  const prefix = currency === 'INR' ? '₹' : 'CA$';
  const rounded = Math.round((Number(amount) + Number.EPSILON) * 100) / 100;
  const hasDecimals = Math.abs(rounded - Math.round(rounded)) > 1e-6;
  const locale = currency === 'INR' ? 'en-IN' : 'en-CA';
  const formatted = new Intl.NumberFormat(locale, {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(rounded);
  return `${prefix}${formatted}`;
}

export async function evaluateServerBudgetAlerts(
  db,
  { userId, scope, householdId, monthKey, currency }
) {
  const created = [];
  if (!monthKey) return created;
  if (scope === 'household' && !householdId) return created;

  const { rows: plans } =
    scope === 'personal'
      ? await db.query("SELECT * FROM budget_plans WHERE scope = 'personal' AND owner_id = $1", [
          userId,
        ])
      : await db.query("SELECT * FROM budget_plans WHERE scope = 'household' AND household_id = $1", [
          householdId,
        ]);

  if (plans.length === 0) return created;

  const { rows: txs } =
    scope === 'personal'
      ? await db.query(
          "SELECT category, amount FROM transactions WHERE payer_id = $1 AND visibility = 'personal' AND kind = 'expense' AND month_key = $2",
          [userId, monthKey]
        )
      : await db.query(
          "SELECT category, amount FROM transactions WHERE household_id = $1 AND visibility = 'shared' AND kind = 'expense' AND month_key = $2",
          [householdId, monthKey]
        );

  const spentByCat = new Map();
  for (const t of txs) {
    spentByCat.set(t.category, (spentByCat.get(t.category) ?? 0) + Number(t.amount));
  }

  const scopeKey = scope === 'personal' ? userId : householdId;
  const nowIso = new Date().toISOString();

  for (const bp of plans) {
    const limit = Number(bp.limit_amount);
    if (limit <= 0) continue;
    const spent = spentByCat.get(bp.category) ?? 0;
    const pct = Math.round((spent / limit) * 100);
    const thresholds = parseJsonSafe(bp.alert_thresholds_json, [80, 90, 100]).sort((a, b) => a - b);

    const crossed = [];
    for (const th of thresholds) {
      if (pct < th) continue;
      const alertKey = `${scope}:${scopeKey}:${monthKey}:${bp.id}:${th}`;
      const { rows: existing } = await db.query(
        'SELECT 1 FROM alert_triggers WHERE alert_key = $1',
        [alertKey]
      );
      if (existing.length === 0) {
        crossed.push(th);
      }
    }

    if (crossed.length === 0) continue;

    for (const th of crossed) {
      const alertKey = `${scope}:${scopeKey}:${monthKey}:${bp.id}:${th}`;
      await db.query(
        'INSERT INTO alert_triggers (alert_key, created_at) VALUES ($1, $2) ON CONFLICT (alert_key) DO NOTHING',
        [alertKey, nowIso]
      );
    }

    const highest = crossed[crossed.length - 1];
    const notifId = `notif-budget-${bp.id}-${monthKey}-${highest}-${Date.now()}`;
    const title =
      highest >= 100
        ? `${bp.category} budget reached ${pct}%`
        : `${bp.category} budget crossed ${highest}%`;
    const detail = `${formatNotificationAmount(spent, currency)} spent of ${formatNotificationAmount(limit, currency)} limit for ${monthKey}.`;

    await db.query(
      `INSERT INTO notifications (id, user_id, scope, household_id, dedupe_key, title, detail, time_label, unread, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'Just now', TRUE, $8)`,
      [
        notifId,
        userId,
        scope,
        scope === 'household' ? householdId : null,
        `${scope}:${scopeKey}:${monthKey}:${bp.id}:${highest}`,
        title,
        detail,
        nowIso,
      ]
    );

    created.push({
      userId,
      scope,
      householdId: scope === 'household' ? householdId : null,
      title,
      detail,
    });
  }

  return created;
}

export async function evaluateServerGoalCompletion(db, { goalId, actorUserId, currency }) {
  const { rows: goalRows } = await db.query('SELECT * FROM savings_goals WHERE id = $1', [goalId]);
  const goal = goalRows[0];
  if (!goal) return null;

  const { rows: sumRows } = await db.query(
    'SELECT COALESCE(SUM(amount), 0) AS total FROM goal_contributions WHERE goal_id = $1',
    [goalId]
  );
  const totalSaved = Number(sumRows[0]?.total ?? 0);
  const target = Number(goal.target_amount);
  if (target <= 0 || totalSaved < target) return null;

  const dedupeKey = `goal:${goalId}:reached`;
  const { rows: already } = await db.query('SELECT 1 FROM alert_triggers WHERE alert_key = $1', [
    dedupeKey,
  ]);
  if (already.length > 0) return null;

  const nowIso = new Date().toISOString();
  await db.query(
    'INSERT INTO alert_triggers (alert_key, created_at) VALUES ($1, $2) ON CONFLICT (alert_key) DO NOTHING',
    [dedupeKey, nowIso]
  );

  const notifId = `notif-goal-${goalId}-${Date.now()}`;
  const title = `Goal reached: ${goal.title}`;
  const detail = `Saved ${formatNotificationAmount(totalSaved, currency)} of ${formatNotificationAmount(target, currency)}.`;
  await db.query(
    `INSERT INTO notifications (id, user_id, scope, household_id, dedupe_key, title, detail, time_label, unread, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, 'Just now', TRUE, $8)`,
    [
      notifId,
      actorUserId,
      goal.scope,
      goal.scope === 'household' ? goal.household_id : null,
      dedupeKey,
      title,
      detail,
      nowIso,
    ]
  );

  return {
    userId: actorUserId,
    scope: goal.scope,
    householdId: goal.scope === 'household' ? goal.household_id : null,
    title,
    detail,
  };
}
