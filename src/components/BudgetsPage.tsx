import { useEffect, useState } from 'react';
import { Bell, Calendar, MoreHorizontal, Pencil, Plus, Trash2 } from 'lucide-react';
import { MONTH_OPTIONS } from '../data/sampleData';
import {
  BUILTIN_EXPENSE_CATEGORIES,
  getIconComponent,
  resolveCategoryVisual,
} from '../lib/categoryRegistry';
import { formatMoney, getCurrencyPrefix } from '../lib/currency';
import { getNearLimitThreshold, type DerivedMetrics } from '../lib/financeSelectors';
import { getTranslations } from '../lib/i18n';
import { formatShortMonthYear } from '../lib/periodUtils';
import type {
  BudgetCategory,
  CurrencyCode,
  LanguageCode,
  MonthKey,
  SpaceKind,
  UserCategory,
} from '../types/finance';
import { ConfirmDialogModal } from './Modals';
import { Pagination } from './Pagination';
import shared from './SharedStyles.module.css';

interface BudgetsPageProps {
  space: SpaceKind;
  householdName?: string;
  selectedMonth: MonthKey;
  onChangeMonth: (month: MonthKey) => void;
  currency: CurrencyCode;
  language: LanguageCode;
  currentUserId: string;
  customCategories: UserCategory[];
  isDark?: boolean;
  metrics: DerivedMetrics;
  onSetBudgetLimit: (budgetId: string, limitAmount: number, alertThresholds?: number[]) => void;
  onAddBudgetCategory: (category: string, limitAmount: number, alertThresholds?: number[]) => void;
  onDeleteBudgetCategory: (budgetId: string) => void;
}

interface BudgetRingGaugeProps {
  pct: number;
  rawPct: number;
  strokeColor: string;
  trackColor: string;
}

function BudgetRingGauge({ pct, rawPct, strokeColor, trackColor }: BudgetRingGaugeProps) {
  const size = 66;
  const strokeWidth = 6.5;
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
  selectedMonth,
  onChangeMonth,
  currency,
  language,
  currentUserId,
  customCategories,
  isDark = false,
  metrics,
  onSetBudgetLimit,
  onAddBudgetCategory,
  onDeleteBudgetCategory,
}: BudgetsPageProps) {
  const [adding, setAdding] = useState(false);
  const [newCategory, setNewCategory] = useState('');
  const [newLimit, setNewLimit] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingValue, setEditingValue] = useState('');
  const [editingAlerts, setEditingAlerts] = useState<number[]>([80, 90, 100]);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [confirmDeleteBudget, setConfirmDeleteBudget] = useState<BudgetCategory | null>(null);
  const [page, setPage] = useState(1);

  useEffect(() => {
    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (!target.closest('[data-budget-menu]')) {
        setOpenMenuId(null);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpenMenuId(null);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const ALERT_PRESETS = [75, 80, 90, 100];

  const pageSize = 10;
  const totalPages = Math.max(1, Math.ceil(metrics.categoryBudgets.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedBudgets = metrics.categoryBudgets.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize
  );

  const t = getTranslations(language);
  const isOver = metrics.budgetRemaining < 0;

  const suggestedExpenseCategories = Array.from(
    new Set([
      ...BUILTIN_EXPENSE_CATEGORIES.map((c) => c.name),
      ...customCategories
        .filter((c) => c.ownerId === currentUserId && c.kind === 'expense' && !c.archived)
        .map((c) => c.name),
    ])
  ).filter(
    (name) => !metrics.categoryBudgets.some((b) => b.category.toLowerCase() === name.toLowerCase())
  );

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(newLimit);
    if (!newCategory.trim() || !num || num <= 0) return;
    onAddBudgetCategory(newCategory.trim(), Math.round(num), [80, 90, 100]);
    setNewCategory('');
    setNewLimit('');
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
              {MONTH_OPTIONS.map((m) => (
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
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
            gap: 12,
            alignItems: 'end',
          }}
        >
          <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 12.5 }}>
            <span style={{ fontWeight: 600, color: 'var(--text-secondary)' }}>Category name</span>
            <input
              type="text"
              required
              list="budget-category-suggestions"
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              placeholder="e.g. Education or Childcare"
              style={{
                padding: '8px 10px',
                borderRadius: 8,
                border: '1px solid var(--border-subtle)',
                background: 'var(--bg-field)',
                color: 'var(--text-primary)',
              }}
            />
            <datalist id="budget-category-suggestions">
              {suggestedExpenseCategories.map((name) => (
                <option key={name} value={name} />
              ))}
            </datalist>
          </label>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 12.5 }}>
            <span style={{ fontWeight: 600, color: 'var(--text-secondary)' }}>
              Monthly limit ({getCurrencyPrefix(currency)})
            </span>
            <input
              type="number"
              min={1}
              required
              value={newLimit}
              onChange={(e) => setNewLimit(e.target.value)}
              placeholder="Enter limit"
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
            <button type="button" className={shared.secondaryBtn} onClick={() => setAdding(false)}>
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Creative responsive grid of category budget cards with radial progress rings */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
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
          const isEditing = editingId === b.id;

          return (
            <article
              key={b.id}
              className={shared.card}
              style={{
                padding: '16px 18px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: 14,
                borderTop:
                  status === 'Over budget'
                    ? '3px solid var(--accent-terracotta)'
                    : status === 'Near limit'
                      ? '3px solid var(--accent-ochre)'
                      : '1px solid var(--border-subtle)',
              }}
            >
              {/* Card Header: Symbol + Category Name + Status Pill + Compact Menu */}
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

                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                  <span
                    style={{
                      padding: '2px 8px',
                      borderRadius: 999,
                      fontSize: 11,
                      fontWeight: 600,
                      whiteSpace: 'nowrap',
                      ...statusBadgeStyle,
                    }}
                  >
                    {status}
                  </span>

                  {!isAdhoc && (
                    <div data-budget-menu style={{ position: 'relative' }}>
                      <button
                        type="button"
                        onClick={() => setOpenMenuId(openMenuId === b.id ? null : b.id)}
                        aria-label={`Actions for ${b.category} budget`}
                        aria-expanded={openMenuId === b.id}
                        style={{
                          width: 26,
                          height: 26,
                          borderRadius: 7,
                          display: 'grid',
                          placeItems: 'center',
                          color: 'var(--text-secondary)',
                          background: openMenuId === b.id ? 'var(--bg-inset)' : 'transparent',
                        }}
                      >
                        <MoreHorizontal size={15} />
                      </button>

                      {openMenuId === b.id && (
                        <div
                          role="menu"
                          style={{
                            position: 'absolute',
                            right: 0,
                            top: 'calc(100% + 4px)',
                            minWidth: 132,
                            padding: 4,
                            borderRadius: 9,
                            background: 'var(--bg-surface)',
                            border: '1px solid var(--border-strong)',
                            boxShadow: 'var(--shadow-popover)',
                            zIndex: 25,
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 2,
                          }}
                        >
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setOpenMenuId(null);
                              setEditingId(b.id);
                              setEditingValue(String(b.limitCad));
                              setEditingAlerts(
                                b.alertThresholds.length > 0 ? b.alertThresholds : [80, 90, 100]
                              );
                            }}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: 8,
                              padding: '7px 10px',
                              borderRadius: 6,
                              fontSize: 12.5,
                              fontWeight: 500,
                              color: 'var(--text-primary)',
                              textAlign: 'left',
                            }}
                          >
                            <Pencil size={13.5} color="var(--text-secondary)" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setOpenMenuId(null);
                              setConfirmDeleteBudget(b);
                            }}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: 8,
                              padding: '7px 10px',
                              borderRadius: 6,
                              fontSize: 12.5,
                              fontWeight: 500,
                              color: 'var(--accent-terracotta)',
                              textAlign: 'left',
                            }}
                          >
                            <Trash2 size={13.5} color="var(--accent-terracotta)" />
                            <span>Delete</span>
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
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

              {/* Footer: Headroom / Action */}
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
                {isEditing ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const nextVal = Number(editingValue);
                      if (nextVal > 0) {
                        if (isAdhoc) {
                          onAddBudgetCategory(b.category, Math.round(nextVal), editingAlerts);
                        } else {
                          onSetBudgetLimit(b.id, Math.round(nextVal), editingAlerts);
                        }
                      }
                      setEditingId(null);
                    }}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 8,
                      width: '100%',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, width: '100%' }}>
                      <input
                        type="number"
                        min={1}
                        required
                        value={editingValue}
                        onChange={(e) => setEditingValue(e.target.value)}
                        aria-label={`New limit for ${b.category}`}
                        style={{
                          flex: 1,
                          minWidth: 70,
                          padding: '5px 8px',
                          borderRadius: 6,
                          border: '1px solid var(--accent-forest)',
                          background: 'var(--bg-surface)',
                          color: 'var(--text-primary)',
                          fontSize: 12.5,
                        }}
                      />
                      <button
                        type="submit"
                        style={{
                          padding: '5px 10px',
                          borderRadius: 6,
                          background: 'var(--accent-forest-fill)',
                          color: 'var(--text-on-accent)',
                          fontSize: 12,
                          fontWeight: 600,
                        }}
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        style={{ fontSize: 12, color: 'var(--text-secondary)', padding: '5px 6px' }}
                      >
                        Cancel
                      </button>
                    </div>

                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 6,
                        flexWrap: 'wrap',
                      }}
                    >
                      <span style={{ fontSize: 11, color: 'var(--text-secondary)', fontWeight: 600 }}>
                        Alert at:
                      </span>
                      <div style={{ display: 'inline-flex', gap: 4, flexWrap: 'wrap' }}>
                        {ALERT_PRESETS.map((pt) => {
                          const enabled = editingAlerts.includes(pt);
                          return (
                            <button
                              key={pt}
                              type="button"
                              aria-pressed={enabled}
                              onClick={() =>
                                setEditingAlerts((prev) =>
                                  prev.includes(pt)
                                    ? prev.filter((x) => x !== pt)
                                    : [...prev, pt].sort((a, b) => a - b)
                                )
                              }
                              style={{
                                padding: '2px 7px',
                                borderRadius: 6,
                                fontSize: 11,
                                fontWeight: 600,
                                border: enabled
                                  ? '1px solid var(--accent-forest)'
                                  : '1px solid var(--border-strong)',
                                background: enabled
                                  ? 'var(--accent-forest-soft)'
                                  : 'var(--bg-surface)',
                                color: enabled ? 'var(--accent-forest)' : 'var(--text-muted)',
                              }}
                            >
                              {pt}%
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </form>
                ) : (
                  <>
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
                    {isAdhoc && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(b.id);
                          setEditingValue(String(b.limitCad));
                          setEditingAlerts(
                            b.alertThresholds.length > 0 ? b.alertThresholds : [80, 90, 100]
                          );
                        }}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                          padding: '4px 9px',
                          borderRadius: 7,
                          border: '1px solid var(--border-subtle)',
                          background: 'var(--bg-field)',
                          color: 'var(--text-primary)',
                          fontSize: 12,
                          fontWeight: 600,
                        }}
                      >
                        <Pencil size={11} />
                        <span>Set limit</span>
                      </button>
                    )}
                  </>
                )}
              </div>
            </article>
          );
        })}
      </div>

      <Pagination
        currentPage={safePage}
        totalItems={metrics.categoryBudgets.length}
        onPageChange={setPage}
      />

      <ConfirmDialogModal
        open={Boolean(confirmDeleteBudget)}
        title={
          confirmDeleteBudget
            ? `Delete "${confirmDeleteBudget.category}" budget?`
            : 'Delete budget?'
        }
        description={
          confirmDeleteBudget
            ? `This removes the spending limit and alert thresholds for "${confirmDeleteBudget.category}". Your associated transaction history will remain intact and will not be deleted.`
            : ''
        }
        confirmLabel="Delete budget"
        onCancel={() => setConfirmDeleteBudget(null)}
        onConfirm={() => {
          if (confirmDeleteBudget) {
            onDeleteBudgetCategory(confirmDeleteBudget.id);
          }
          setConfirmDeleteBudget(null);
        }}
      />
    </div>
  );
}
