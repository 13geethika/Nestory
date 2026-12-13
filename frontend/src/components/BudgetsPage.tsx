import { useState } from 'react';
import { AlertCircle, Bell, Calendar, Pencil, Plus, Trash2 } from 'lucide-react';
import {
  BUILTIN_EXPENSE_CATEGORIES,
  getIconComponent,
  resolveCategoryVisual,
} from '../lib/categoryRegistry';
import {
  formatMoney,
  getCurrencyPrefix,
  getTodayLocalIso,
  roundCurrencyAmount,
} from '../lib/currency';
import { getNearLimitThreshold, type DerivedMetrics } from '../lib/financeSelectors';
import { getTranslations } from '../lib/i18n';
import { formatShortMonthYear, getMonthOptions } from '../lib/periodUtils';
import type {
  BudgetCategory,
  BudgetPlan,
  CurrencyCode,
  Household,
  LanguageCode,
  Member,
  MonthKey,
  SpaceKind,
  UserCategory,
} from '../types/finance';
import { BudgetDetailsModal, ConfirmDialogModal } from './Modals';
import { Pagination } from './Pagination';
import shared from './SharedStyles.module.css';

interface BudgetsPageProps {
  space: SpaceKind;
  householdName?: string;
  households: Household[];
  activeHousehold: Household | null;
  selectedMonth: MonthKey;
  onChangeMonth: (month: MonthKey) => void;
  currency: CurrencyCode;
  language: LanguageCode;
  currentUser: Member;
  customCategories: UserCategory[];
  isDark?: boolean;
  metrics: DerivedMetrics;
  budgetPlans: BudgetPlan[];
  onUpdateBudgetPlan: (
    budgetId: string,
    updates: {
      category: string;
      limitAmount: number;
      alertThresholds: number[];
      scope: SpaceKind;
      householdId?: string;
    }
  ) => void;
  onAddBudgetCategory: (
    category: string,
    limitAmount: number,
    alertThresholds?: number[],
    options?: { scope?: SpaceKind; householdId?: string }
  ) => void;
  onDeleteBudgetCategory: (budgetId: string) => void;
}

interface BudgetRingGaugeProps {
  pct: number;
  rawPct: number;
  strokeColor: string;
  trackColor: string;
}

function BudgetRingGauge({ pct, rawPct, strokeColor, trackColor }: BudgetRingGaugeProps) {
  const size = 58;
  const strokeWidth = 6;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (Math.min(100, Math.max(0, pct)) / 100) * circumference;

  return (
    <div style={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }} aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={trackColor}
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
        />
      </svg>
      <span
        className="tabular-nums"
        style={{
          position: 'absolute',
          inset: 0,
          display: 'grid',
          placeItems: 'center',
          fontSize: 12.5,
          fontWeight: 700,
          color: 'var(--text-primary)',
        }}
      >
        {rawPct}%
      </span>
    </div>
  );
}

export function BudgetsPage({
  space,
  householdName,
  households,
  activeHousehold,
  selectedMonth,
  onChangeMonth,
  currency,
  language,
  currentUser,
  customCategories,
  isDark = false,
  metrics,
  budgetPlans,
  onUpdateBudgetPlan,
  onAddBudgetCategory,
  onDeleteBudgetCategory,
}: BudgetsPageProps) {
  const [adding, setAdding] = useState(false);
  const [newCategory, setNewCategory] = useState('');
  const [newLimit, setNewLimit] = useState('');
  const [addError, setAddError] = useState<string | null>(null);
  const [detailsBudgetId, setDetailsBudgetId] = useState<string | null>(null);
  const [confirmDeleteBudget, setConfirmDeleteBudget] = useState<BudgetCategory | null>(null);
  const [page, setPage] = useState(1);

  const currentUserId = currentUser.id;
  const dismissedStorageKey = `nestwise-dismissed-adhoc-budgets:${currentUserId}`;

  const [dismissedAdhocKeys, setDismissedAdhocKeys] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem(dismissedStorageKey);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  const makeAdhocKey = (category: string) =>
    `${space}:${space === 'household' ? activeHousehold?.id ?? 'none' : 'personal'}:${selectedMonth}:${category.toLowerCase()}`;

  const visibleCategoryBudgets = metrics.categoryBudgets.filter(
    (b) => !b.id.startsWith('adhoc-') || !dismissedAdhocKeys.includes(makeAdhocKey(b.category))
  );

  const pageSize = 10;
  const totalPages = Math.max(1, Math.ceil(visibleCategoryBudgets.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedBudgets = visibleCategoryBudgets.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize
  );

  const t = getTranslations(language);
  const isOver = metrics.budgetRemaining < 0;

  const scopedSavedPlans = budgetPlans.filter((bp) => {
    if (bp.scope !== space) return false;
    if (space === 'personal') return bp.ownerId === currentUserId;
    return bp.householdId === activeHousehold?.id;
  });

  const allExistingExpenseCategories = Array.from(
    new Set([
      ...BUILTIN_EXPENSE_CATEGORIES.map((c) => c.name),
      ...customCategories
        .filter((c) => c.ownerId === currentUserId && c.kind === 'expense' && !c.archived)
        .map((c) => c.name),
    ])
  );

  const availableExpenseCategories = allExistingExpenseCategories.filter(
    (name) => !scopedSavedPlans.some((bp) => bp.category.toLowerCase() === name.toLowerCase())
  );

  const effectiveNewCategory = availableExpenseCategories.includes(newCategory)
    ? newCategory
    : availableExpenseCategories[0] ?? '';

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const chosen = effectiveNewCategory.trim();
    const num = roundCurrencyAmount(Number(newLimit));
    if (!chosen) {
      setAddError('Choose an existing expense category.');
      return;
    }
    if (scopedSavedPlans.some((bp) => bp.category.toLowerCase() === chosen.toLowerCase())) {
      setAddError(`A budget for "${chosen}" already exists in this space.`);
      return;
    }
    if (!Number.isFinite(num) || num <= 0) {
      setAddError('Enter a monthly limit greater than 0.');
      return;
    }
    onAddBudgetCategory(chosen, num, [80, 90, 100]);
    setNewCategory('');
    setNewLimit('');
    setAddError(null);
    setAdding(false);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-end',
          justifyContent: 'space-between',
          gap: 16,
          flexWrap: 'wrap',
        }}
      >
        <div>
          <h1 style={{ fontSize: 24, fontWeight: 700, letterSpacing: '-0.025em' }}>
            {t.navBudgets}
          </h1>
          <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', marginTop: 4 }}>
            {space === 'personal'
              ? `Monthly spending limits for ${formatShortMonthYear(selectedMonth)} (${currency}).`
              : `Shared monthly budget for ${householdName ?? 'your household'} · ${formatShortMonthYear(selectedMonth)} (${currency}).`}
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '6.5px 10px',
              borderRadius: 9,
              border: '1px solid var(--border-subtle)',
              background: 'var(--bg-surface)',
            }}
          >
            <Calendar size={13} color="var(--accent-forest)" />
            <select
              aria-label="Select budget month"
              value={selectedMonth}
              onChange={(e) => {
                setPage(1);
                onChangeMonth(e.target.value);
              }}
              style={{
                border: 'none',
                background: 'transparent',
                fontSize: 12.5,
                fontWeight: 600,
                color: 'var(--text-primary)',
                cursor: 'pointer',
              }}
            >
              {getMonthOptions(getTodayLocalIso().slice(0, 7), 14).map((m) => (
                <option key={m.key} value={m.key}>
                  {formatShortMonthYear(m.key)}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            className={shared.primaryBtn}
            onClick={() => setAdding((prev) => !prev)}
          >
            <Plus size={15} />
            <span>Add budget</span>
          </button>
        </div>
      </div>

      {/* Single compact period summary: Budgeted, Spent, Remaining */}
      <section
        aria-label="Budget summary"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
          gap: 12,
        }}
      >
        <div
          style={{
            padding: '12px 15px',
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-subtle)',
            borderRadius: 12,
            boxShadow: 'var(--shadow-card)',
          }}
        >
          <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', fontWeight: 500 }}>Budgeted</div>
          <div
            className="tabular-nums"
            style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-primary)', marginTop: 3 }}
          >
            {formatMoney(metrics.totalBudgetLimit, currency)}
          </div>
          <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>
            {formatShortMonthYear(selectedMonth)} plan
          </div>
        </div>

        <div
          style={{
            padding: '12px 15px',
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-subtle)',
            borderRadius: 12,
            boxShadow: 'var(--shadow-card)',
          }}
        >
          <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', fontWeight: 500 }}>Spent</div>
          <div
            className="tabular-nums"
            style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-primary)', marginTop: 3 }}
          >
            {formatMoney(metrics.spent, currency)}
          </div>
          <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>
            {metrics.totalBudgetLimit > 0
              ? `${Math.round((metrics.spent / metrics.totalBudgetLimit) * 100)}% of budgeted`
              : 'Tracked expenses'}
          </div>
        </div>

        <div
          style={{
            padding: '12px 15px',
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-subtle)',
            borderRadius: 12,
            boxShadow: 'var(--shadow-card)',
          }}
        >
          <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', fontWeight: 500 }}>Remaining</div>
          <div
            className="tabular-nums"
            style={{
              fontSize: 18,
              fontWeight: 700,
              color: isOver ? 'var(--accent-terracotta)' : 'var(--accent-forest)',
              marginTop: 3,
            }}
          >
            {isOver
              ? `-${formatMoney(Math.abs(metrics.budgetRemaining), currency)}`
              : formatMoney(metrics.budgetRemaining, currency)}
          </div>
          <div style={{ fontSize: 11.5, color: isOver ? 'var(--accent-terracotta)' : 'var(--text-muted)', marginTop: 2 }}>
            {isOver ? 'Over planned total' : 'Left in plan'}
          </div>
        </div>
      </section>

      {adding && (
        <form
          onSubmit={handleAddSubmit}
          className={shared.card}
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
            maxWidth: 680,
          }}
        >
          {availableExpenseCategories.length === 0 ? (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                All existing expense categories already have a budget in this space. Edit an existing budget or add a custom expense category from Add transaction.
              </span>
              <button
                type="button"
                className={shared.secondaryBtn}
                onClick={() => {
                  setAdding(false);
                  setAddError(null);
                }}
              >
                Close
              </button>
            </div>
          ) : (
            <>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                  gap: 12,
                  alignItems: 'end',
                }}
              >
                <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 12.5 }}>
                  <span style={{ fontWeight: 600, color: 'var(--text-secondary)' }}>
                    Expense category
                  </span>
                  <select
                    required
                    value={effectiveNewCategory}
                    onChange={(e) => {
                      setNewCategory(e.target.value);
                      setAddError(null);
                    }}
                    style={{
                      padding: '8px 10px',
                      borderRadius: 8,
                      border: '1px solid var(--border-subtle)',
                      background: 'var(--bg-field)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    {availableExpenseCategories.map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                  </select>
                </label>
                <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 12.5 }}>
                  <span style={{ fontWeight: 600, color: 'var(--text-secondary)' }}>
                    Monthly limit ({getCurrencyPrefix(currency)})
                  </span>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    inputMode="decimal"
                    required
                    value={newLimit}
                    onChange={(e) => {
                      setNewLimit(e.target.value);
                      setAddError(null);
                    }}
                    placeholder="0.00"
                    style={{
                      padding: '8px 10px',
                      borderRadius: 8,
                      border: '1px solid var(--border-subtle)',
                      background: 'var(--bg-field)',
                      color: 'var(--text-primary)',
                    }}
                  />
                </label>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="submit" className={shared.primaryBtn}>
                    Save
                  </button>
                  <button
                    type="button"
                    className={shared.secondaryBtn}
                    onClick={() => {
                      setAdding(false);
                      setAddError(null);
                    }}
                  >
                    Cancel
                  </button>
                </div>
              </div>
              {addError && (
                <div
                  role="alert"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    fontSize: 12.5,
                    color: 'var(--accent-terracotta)',
                  }}
                >
                  <AlertCircle size={14} />
                  <span>{addError}</span>
                </div>
              )}
            </>
          )}
        </form>
      )}

      {/* Creative responsive grid of category budget cards with radial progress rings */}
      {visibleCategoryBudgets.length === 0 ? (
        <section className={shared.card} style={{ maxWidth: 480 }}>
          <h2 className={shared.cardTitle}>No category budgets yet</h2>
          <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', marginTop: 6, marginBottom: 14 }}>
            Set monthly limits for categories like Home &amp; bills, Groceries, or Transport to track spending and get threshold alerts.
          </p>
          <button type="button" className={shared.primaryBtn} onClick={() => setAdding(true)}>
            <Plus size={15} />
            <span>Add your first budget</span>
          </button>
        </section>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 320px))',
            gap: 14,
            alignItems: 'stretch',
          }}
        >
          {pagedBudgets.map((b) => {
          const rawPct = b.limitCad > 0 ? Math.round((b.spentCad / b.limitCad) * 100) : 0;
          const pct = Math.min(100, rawPct);
          const remaining = b.limitCad - b.spentCad;
          const nearThreshold = getNearLimitThreshold(b.alertThresholds);
          const isAdhoc = b.id.startsWith('adhoc-');
          const status = isAdhoc
            ? 'Unplanned'
            : b.spentCad > b.limitCad
              ? 'Over budget'
              : rawPct >= nearThreshold
                ? 'Near limit'
                : 'On track';

          const strokeColor =
            status === 'Over budget'
              ? 'var(--accent-terracotta)'
              : status === 'Near limit'
                ? 'var(--accent-ochre)'
                : status === 'Unplanned'
                  ? 'var(--text-muted)'
                  : 'var(--accent-forest)';

          const trackColor =
            status === 'Over budget'
              ? 'var(--accent-terracotta-soft)'
              : status === 'Near limit'
                ? 'var(--accent-ochre-soft)'
                : 'var(--bg-progress-track)';

          const statusBadgeStyle =
            status === 'Over budget'
              ? {
                  background: 'var(--accent-terracotta-soft)',
                  color: 'var(--accent-terracotta)',
                  border: '1px solid var(--accent-terracotta-border)',
                }
              : status === 'Near limit'
                ? {
                    background: 'var(--accent-ochre-soft)',
                    color: 'var(--accent-ochre-deep)',
                    border: '1px solid var(--accent-ochre-border)',
                  }
                : status === 'Unplanned'
                  ? {
                      background: 'var(--bg-inset)',
                      color: 'var(--text-secondary)',
                      border: '1px solid var(--border-subtle)',
                    }
                  : {
                      background: 'var(--accent-forest-soft)',
                      color: 'var(--accent-forest)',
                      border: '1px solid var(--accent-forest-border)',
                    };

          const visual = resolveCategoryVisual(b.category, customCategories, isDark);
          const CatIcon = getIconComponent(visual.icon);
          const plan = !isAdhoc ? budgetPlans.find((bp) => bp.id === b.id) ?? null : null;
          const canDeleteCard =
            isAdhoc ||
            (Boolean(plan) &&
              (!plan?.ownerId || plan.ownerId === currentUserId || space === 'household'));

          return (
            <article
              key={b.id}
              className={shared.card}
              style={{
                padding: '14px 16px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: 12,
                borderTop:
                  status === 'Over budget'
                    ? '3px solid var(--accent-terracotta)'
                    : status === 'Near limit'
                      ? '3px solid var(--accent-ochre)'
                      : '1px solid var(--border-subtle)',
              }}
            >
              {/* Card Header: Symbol + Category Name + Status Pill */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  justifyContent: 'space-between',
                  gap: 8,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0 }}>
                  <CatIcon size={17} color={visual.color} style={{ flexShrink: 0 }} />
                  <h2
                    style={{
                      fontSize: 14.5,
                      fontWeight: 700,
                      color: 'var(--text-primary)',
                      lineHeight: 1.25,
                    }}
                  >
                    {b.category}
                  </h2>
                </div>

                <span
                  style={{
                    padding: '2px 8px',
                    borderRadius: 999,
                    fontSize: 11,
                    fontWeight: 600,
                    whiteSpace: 'nowrap',
                    flexShrink: 0,
                    ...statusBadgeStyle,
                  }}
                >
                  {status}
                </span>
              </div>

              {/* Centerpiece: SVG Ring Gauge + Spent / Limit / Remaining */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 15 }}>
                <BudgetRingGauge
                  pct={pct}
                  rawPct={rawPct}
                  strokeColor={strokeColor}
                  trackColor={trackColor}
                />

                <div style={{ minWidth: 0, flex: 1 }}>
                  <div
                    className="tabular-nums"
                    style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.2 }}
                  >
                    {formatMoney(b.spentCad, currency)}
                  </div>
                  <div
                    className="tabular-nums"
                    style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}
                  >
                    {isAdhoc
                      ? 'Spent without a set limit'
                      : `of ${formatMoney(b.limitCad, currency)} limit`}
                  </div>
                  <div
                    className="tabular-nums"
                    style={{
                      fontSize: 12.5,
                      fontWeight: 600,
                      marginTop: 5,
                      color:
                        remaining < 0
                          ? 'var(--accent-terracotta)'
                          : status === 'Near limit'
                            ? 'var(--accent-ochre-deep)'
                            : 'var(--accent-forest)',
                    }}
                  >
                    {remaining < 0
                      ? `${formatMoney(Math.abs(remaining), currency)} over limit`
                      : `${formatMoney(remaining, currency)} remaining`}
                  </div>
                </div>
              </div>

              {/* Read-only summary + Single Edit details entry point */}
              <div
                style={{
                  paddingTop: 10,
                  borderTop: '1px solid var(--border-divider)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                }}
              >
                <span
                  className="tabular-nums"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    fontSize: 11.5,
                    color: 'var(--text-muted)',
                  }}
                >
                  <Bell size={11.5} />
                  <span>
                    {b.alertThresholds.length > 0
                      ? `Alerts: ${b.alertThresholds.join('%, ')}%`
                      : 'Alerts off'}
                  </span>
                </span>

                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <button
                    type="button"
                    onClick={() => setDetailsBudgetId(b.id)}
                    aria-label={`Edit ${b.category} budget`}
                    title="Edit budget details"
                    style={{
                      width: 30,
                      height: 30,
                      borderRadius: 8,
                      border: '1px solid var(--border-subtle)',
                      background: 'var(--bg-field)',
                      color: 'var(--text-secondary)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Pencil size={13.5} />
                  </button>
                  {canDeleteCard && (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteBudget(b)}
                      aria-label={`Delete ${b.category} budget`}
                      title="Delete budget"
                      style={{
                        width: 30,
                        height: 30,
                        borderRadius: 8,
                        border: '1px solid var(--accent-terracotta-border)',
                        background: 'var(--accent-terracotta-soft)',
                        color: 'var(--accent-terracotta)',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Trash2 size={13.5} />
                    </button>
                  )}
                </div>
              </div>
            </article>
          );
        })}
        </div>
      )}

      <Pagination
        currentPage={safePage}
        totalItems={visibleCategoryBudgets.length}
        onPageChange={setPage}
      />

      {(() => {
        const selectedBudget = detailsBudgetId
          ? metrics.categoryBudgets.find((item) => item.id === detailsBudgetId) ?? null
          : null;
        const selectedPlan =
          selectedBudget && !selectedBudget.id.startsWith('adhoc-')
            ? budgetPlans.find((bp) => bp.id === selectedBudget.id) ?? null
            : null;
        const allCategorySuggestions = Array.from(
          new Set([
            ...BUILTIN_EXPENSE_CATEGORIES.map((c) => c.name),
            ...customCategories
              .filter((c) => c.ownerId === currentUserId && c.kind === 'expense' && !c.archived)
              .map((c) => c.name),
          ])
        );

        return (
          <BudgetDetailsModal
            key={selectedBudget?.id ?? 'closed'}
            open={Boolean(selectedBudget)}
            onClose={() => setDetailsBudgetId(null)}
            budget={selectedBudget}
            budgetPlan={selectedPlan}
            existingBudgetPlans={budgetPlans}
            selectedMonth={selectedMonth}
            onChangeMonth={(nextMonth) => {
              setPage(1);
              onChangeMonth(nextMonth);
            }}
            space={space}
            households={households}
            activeHousehold={activeHousehold}
            currentUser={currentUser}
            currency={currency}
            suggestedCategories={allCategorySuggestions}
            onSave={(updates) => {
              if (!selectedBudget) return;
              if (selectedPlan) {
                onUpdateBudgetPlan(selectedPlan.id, updates);
              } else {
                onAddBudgetCategory(updates.category, updates.limitAmount, updates.alertThresholds, {
                  scope: updates.scope,
                  householdId: updates.householdId,
                });
              }
            }}
            onRequestDelete={
              selectedBudget
                ? () => setConfirmDeleteBudget(selectedBudget)
                : undefined
            }
          />
        );
      })()}

      <ConfirmDialogModal
        open={Boolean(confirmDeleteBudget)}
        title={
          confirmDeleteBudget
            ? confirmDeleteBudget.id.startsWith('adhoc-')
              ? `Delete "${confirmDeleteBudget.category}" unplanned budget?`
              : `Delete "${confirmDeleteBudget.category}" budget?`
            : 'Delete budget?'
        }
        description={
          confirmDeleteBudget
            ? confirmDeleteBudget.id.startsWith('adhoc-')
              ? `This removes the unplanned budget card for "${confirmDeleteBudget.category}" in ${formatShortMonthYear(selectedMonth)}. Your associated transaction history will remain intact and will not be deleted.`
              : `This removes the spending limit and alert thresholds for "${confirmDeleteBudget.category}". Your associated transaction history will remain intact and will not be deleted.`
            : ''
        }
        confirmLabel="Delete budget"
        onCancel={() => setConfirmDeleteBudget(null)}
        onConfirm={() => {
          if (confirmDeleteBudget) {
            if (confirmDeleteBudget.id.startsWith('adhoc-')) {
              const key = makeAdhocKey(confirmDeleteBudget.category);
              setDismissedAdhocKeys((prev) => {
                const next = prev.includes(key) ? prev : [...prev, key];
                try {
                  window.localStorage.setItem(dismissedStorageKey, JSON.stringify(next));
                } catch {
                  // ignore storage errors
                }
                return next;
              });
            } else {
              onDeleteBudgetCategory(confirmDeleteBudget.id);
            }
            setDetailsBudgetId(null);
          }
          setConfirmDeleteBudget(null);
        }}
      />
    </div>
  );
}
