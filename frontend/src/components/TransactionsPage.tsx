import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Eye,
  EyeOff,
  Lock,
  MoreHorizontal,
  Pencil,
  Repeat,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  GOAL_CONTRIBUTION_CATEGORY_NAME,
  getIconComponent,
  resolveCategoryVisual,
} from '../lib/categoryRegistry';
import { formatLocalizedDate, formatMoney, getTodayLocalIso } from '../lib/currency';
import { getTranslations } from '../lib/i18n';
import { addDaysIso, formatConciseRange, getMonthBounds } from '../lib/periodUtils';
import type {
  CountryCode,
  CurrencyCode,
  LanguageCode,
  SavingsGoal,
  SpaceKind,
  Transaction,
  TransactionKind,
  UserCategory,
  Visibility,
} from '../types/finance';
import { Pagination } from './Pagination';
import shared from './SharedStyles.module.css';
import styles from './TransactionsPage.module.css';

export type TxDateRangeMode = 'all' | 'today' | 'last7' | 'this_month' | 'nov_2026' | 'custom';

export interface TxDateRangeFilter {
  mode: TxDateRangeMode;
  startIso: string;
  endIso: string;
}

interface TransactionsPageProps {
  space: SpaceKind;
  householdName?: string;
  transactions: Transaction[];
  goals?: SavingsGoal[];
  customCategories: UserCategory[];
  isDark?: boolean;
  dateRange: TxDateRangeFilter;
  onChangeDateRange: (next: TxDateRangeFilter) => void;
  kindFilter?: 'all' | TransactionKind;
  onChangeKindFilter?: (next: 'all' | TransactionKind) => void;
  currency: CurrencyCode;
  country: CountryCode;
  language: LanguageCode;
  currentUserId: string;
  recentlyDeletedTx: Transaction | null;
  onUndoDelete: () => void;
  onRequestToggleVisibility: (tx: Transaction) => void;
  onEditTransaction: (tx: Transaction) => void;
  onDeleteTransaction: (txId: string) => void;
  onBackToOverview: () => void;
}

export function TransactionsPage({
  space,
  householdName,
  transactions,
  goals = [],
  customCategories,
  isDark = false,
  dateRange,
  onChangeDateRange,
  kindFilter: controlledKindFilter,
  onChangeKindFilter,
  currency,
  country,
  language,
  currentUserId,
  recentlyDeletedTx,
  onUndoDelete,
  onRequestToggleVisibility,
  onEditTransaction,
  onDeleteTransaction,
  onBackToOverview,
}: TransactionsPageProps) {
  const [search, setSearch] = useState('');
  const [internalKindFilter, setInternalKindFilter] = useState<'all' | TransactionKind>('all');
  const kindFilter = controlledKindFilter ?? internalKindFilter;
  const setKindFilter = onChangeKindFilter ?? setInternalKindFilter;
  const [visibilityFilter, setVisibilityFilter] = useState<'all' | Visibility>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [openMenuTxId, setOpenMenuTxId] = useState<string | null>(null);
  const [page, setPage] = useState(1);

  const filterWrapRef = useRef<HTMLDivElement>(null);
  const t = getTranslations(language);
  const todayIso = getTodayLocalIso();

  useEffect(() => {
    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (filterWrapRef.current && !filterWrapRef.current.contains(target)) {
        setFiltersOpen(false);
      }
      if (!target.closest('[data-tx-menu]')) {
        setOpenMenuTxId(null);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setFiltersOpen(false);
        setOpenMenuTxId(null);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const resolvedBounds = useMemo(() => {
    if (dateRange.mode === 'today') {
      return { startIso: todayIso, endIso: todayIso };
    }
    if (dateRange.mode === 'last7') {
      return { startIso: addDaysIso(todayIso, -6), endIso: todayIso };
    }
    if (dateRange.mode === 'this_month') {
      return getMonthBounds(todayIso.slice(0, 7));
    }
    if (dateRange.mode === 'nov_2026') {
      return getMonthBounds('2026-11');
    }
    if (dateRange.mode === 'custom') {
      const s = dateRange.startIso <= dateRange.endIso ? dateRange.startIso : dateRange.endIso;
      const e = dateRange.startIso <= dateRange.endIso ? dateRange.endIso : dateRange.startIso;
      return { startIso: s, endIso: e };
    }
    return null;
  }, [dateRange, todayIso]);

  const categories = useMemo(() => {
    const names = new Set<string>(
      transactions.map((tx) =>
        tx.kind === 'goal_contribution' ? 'Goals' : tx.category
      )
    );
    for (const c of customCategories) {
      if (c.ownerId === currentUserId && !c.archived) {
        names.add(c.name);
      }
    }
    return Array.from(names).sort();
  }, [transactions, customCategories, currentUserId]);

  const filtered = useMemo(() => {
    return transactions
      .filter((tx) => {
        if (resolvedBounds) {
          if (tx.occurredOn < resolvedBounds.startIso || tx.occurredOn > resolvedBounds.endIso) {
            return false;
          }
        }
        if (kindFilter !== 'all' && tx.kind !== kindFilter) return false;
        if (space === 'personal' && visibilityFilter !== 'all' && tx.visibility !== visibilityFilter) {
          return false;
        }
        if (categoryFilter !== 'all') {
          const displayCat =
            tx.kind === 'goal_contribution' || tx.category === GOAL_CONTRIBUTION_CATEGORY_NAME
              ? 'Goals'
              : tx.category;
          if (displayCat !== categoryFilter) return false;
        }
        if (search.trim()) {
          const q = search.toLowerCase();
          return (
            tx.title.toLowerCase().includes(q) ||
            tx.category.toLowerCase().includes(q) ||
            tx.payerName.toLowerCase().includes(q) ||
            (tx.note?.toLowerCase().includes(q) ?? false) ||
            (tx.paymentMethod?.toLowerCase().includes(q) ?? false)
          );
        }
        return true;
      })
      .sort((a, b) => b.occurredOn.localeCompare(a.occurredOn));
  }, [transactions, resolvedBounds, kindFilter, space, visibilityFilter, categoryFilter, search]);

  const isSingleDaySelection =
    resolvedBounds !== null && resolvedBounds.startIso === resolvedBounds.endIso;

  const singleDayTotals = useMemo(() => {
    if (!isSingleDaySelection) return null;
    const income = filtered.filter((i) => i.kind === 'income').reduce((s, i) => s + i.amount, 0);
    const expenses = filtered.filter((i) => i.kind === 'expense').reduce((s, i) => s + i.amount, 0);
    return { income, expenses, savings: income - expenses };
  }, [isSingleDaySelection, filtered]);

  const activeFilterCount =
    (kindFilter !== 'all' ? 1 : 0) +
    (categoryFilter !== 'all' ? 1 : 0) +
    (space === 'personal' && visibilityFilter !== 'all' ? 1 : 0);

  const pageSize = 8;
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedFiltered = useMemo(
    () => filtered.slice((safePage - 1) * pageSize, safePage * pageSize),
    [filtered, safePage]
  );

  const activeRangeLabel = resolvedBounds
    ? formatConciseRange(resolvedBounds.startIso, resolvedBounds.endIso)
    : 'All dates';

  const handleDateModeChange = (mode: TxDateRangeMode) => {
    setPage(1);
    if (mode === 'custom') {
      onChangeDateRange({
        mode: 'custom',
        startIso: dateRange.startIso || '2026-11-01',
        endIso: dateRange.endIso || todayIso,
      });
      return;
    }
    onChangeDateRange({
      ...dateRange,
      mode,
    });
  };

  const resetAllFilters = () => {
    setPage(1);
    setKindFilter('all');
    setCategoryFilter('all');
    setVisibilityFilter('all');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div>
        <button
          type="button"
          onClick={onBackToOverview}
          className={shared.linkAction}
          style={{ paddingLeft: 0, marginBottom: 4 }}
        >
          <ArrowLeft size={14} />
          <span>Back to Overview</span>
        </button>
        <h1 style={{ fontSize: 24, fontWeight: 700, letterSpacing: '-0.025em' }}>
          {t.navTransactions}
        </h1>
        <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', marginTop: 4 }}>
          {space === 'personal'
            ? `Your Personal and shared transactions (${activeRangeLabel}).`
            : `Shared entries in ${householdName ?? 'this household'} (${activeRangeLabel}). Private items never appear here.`}
        </p>
      </div>

      {recentlyDeletedTx && (
        <div
          role="status"
          style={{
            padding: '10px 14px',
            borderRadius: 10,
            background: 'var(--bg-inset)',
            border: '1px solid var(--border-strong)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            fontSize: 13,
          }}
        >
          <span>
            Removed <strong>{recentlyDeletedTx.title}</strong> (
            {formatMoney(recentlyDeletedTx.amount, currency)}).{' '}
            <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>
              Undo available for 5s
            </span>
          </span>
          <button
            type="button"
            className={shared.secondaryBtn}
            onClick={onUndoDelete}
            style={{ padding: '5px 10px' }}
          >
            <RotateCcw size={13} />
            <span>Undo</span>
          </button>
        </div>
      )}

      <section className={shared.card}>
        {/* Minimal, user-friendly toolbar: Search + Date range + Filters popover */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            flexWrap: 'wrap',
            marginBottom: 14,
          }}
        >
          <div style={{ position: 'relative', flex: '1 1 220px', maxWidth: 300 }}>
            <Search
              size={14}
              color="var(--text-muted)"
              style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)' }}
            />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setPage(1);
                setSearch(e.target.value);
              }}
              placeholder="Search title, category, or note..."
              style={{
                width: '100%',
                padding: '7.5px 10px 7.5px 32px',
                borderRadius: 8,
                border: '1px solid var(--border-subtle)',
                background: 'var(--bg-field)',
                color: 'var(--text-primary)',
                fontSize: 13,
              }}
            />
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '6px 9px',
                borderRadius: 8,
                border: '1px solid var(--border-subtle)',
                background: 'var(--bg-field)',
              }}
            >
              <Calendar size={13} color="var(--accent-forest)" />
              <select
                aria-label="Date range"
                value={dateRange.mode}
                onChange={(e) => handleDateModeChange(e.target.value as TxDateRangeMode)}
                style={{
                  border: 'none',
                  background: 'transparent',
                  fontSize: 12.5,
                  fontWeight: 600,
                  color: 'var(--text-primary)',
                  cursor: 'pointer',
                }}
              >
                <option value="all">All dates</option>
                <option value="today">Today ({formatLocalizedDate(todayIso, language, country)})</option>
                <option value="last7">Last 7 days</option>
                <option value="this_month">Dec 2026</option>
                <option value="nov_2026">Nov 2026</option>
                <option value="custom">Custom range</option>
              </select>
            </div>

            {dateRange.mode === 'custom' && (
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '4px 8px',
                  borderRadius: 8,
                  border: '1px solid var(--border-subtle)',
                  background: 'var(--bg-surface)',
                }}
              >
                <input
                  type="date"
                  aria-label="From date"
                  value={dateRange.startIso}
                  onChange={(e) =>
                    e.target.value &&
                    onChangeDateRange({
                      ...dateRange,
                      mode: 'custom',
                      startIso: e.target.value,
                    })
                  }
                  style={{
                    border: 'none',
                    background: 'transparent',
                    fontSize: 12,
                    color: 'var(--text-primary)',
                  }}
                />
                <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>to</span>
                <input
                  type="date"
                  aria-label="To date"
                  value={dateRange.endIso}
                  onChange={(e) =>
                    e.target.value &&
                    onChangeDateRange({
                      ...dateRange,
                      mode: 'custom',
                      endIso: e.target.value,
                    })
                  }
                  style={{
                    border: 'none',
                    background: 'transparent',
                    fontSize: 12,
                    color: 'var(--text-primary)',
                  }}
                />
              </div>
            )}

            <div ref={filterWrapRef} style={{ position: 'relative' }}>
              <button
                type="button"
                onClick={() => setFiltersOpen((prev) => !prev)}
                aria-expanded={filtersOpen}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 7,
                  padding: '6.5px 11px',
                  borderRadius: 8,
                  border:
                    activeFilterCount > 0 || filtersOpen
                      ? '1px solid var(--accent-forest)'
                      : '1px solid var(--border-subtle)',
                  background: activeFilterCount > 0 ? 'var(--accent-forest-soft)' : 'var(--bg-field)',
                  color: activeFilterCount > 0 ? 'var(--accent-forest)' : 'var(--text-primary)',
                  fontSize: 12.5,
                  fontWeight: 600,
                }}
              >
                <SlidersHorizontal size={13} />
                <span>Filters</span>
                {activeFilterCount > 0 && (
                  <span
                    className="tabular-nums"
                    style={{
                      padding: '1px 6px',
                      borderRadius: 999,
                      background: 'var(--accent-forest-fill)',
                      color: 'var(--text-on-accent)',
                      fontSize: 11,
                      fontWeight: 700,
                    }}
                  >
                    {activeFilterCount}
                  </span>
                )}
              </button>

              {filtersOpen && (
                <div
                  style={{
                    position: 'absolute',
                    right: 0,
                    top: 'calc(100% + 6px)',
                    width: 280,
                    padding: 14,
                    borderRadius: 12,
                    background: 'var(--bg-surface)',
                    border: '1px solid var(--border-strong)',
                    boxShadow: 'var(--shadow-popover)',
                    zIndex: 30,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 12,
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                    }}
                  >
                    <span style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text-primary)' }}>
                      Filter transactions
                    </span>
                    {activeFilterCount > 0 && (
                      <button
                        type="button"
                        onClick={resetAllFilters}
                        style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--accent-forest)' }}
                      >
                        Reset
                      </button>
                    )}
                  </div>

                  <div>
                    <div
                      style={{
                        fontSize: 11,
                        fontWeight: 600,
                        color: 'var(--text-muted)',
                        marginBottom: 6,
                        textTransform: 'uppercase',
                        letterSpacing: '0.05em',
                      }}
                    >
                      Type
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                      {(
                        [
                          { id: 'all', label: 'All' },
                          { id: 'expense', label: 'Expenses' },
                          { id: 'income', label: 'Income' },
                          { id: 'goal_contribution', label: 'Goals' },
                        ] as const
                      ).map((opt) => {
                        const active = kindFilter === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              setPage(1);
                              setKindFilter(opt.id);
                            }}
                            style={{
                              padding: '5px 10px',
                              borderRadius: 999,
                              fontSize: 12,
                              fontWeight: active ? 600 : 500,
                              border: active
                                ? '1px solid var(--accent-forest)'
                                : '1px solid var(--border-subtle)',
                              background: active ? 'var(--accent-forest-soft)' : 'var(--bg-field)',
                              color: active ? 'var(--accent-forest)' : 'var(--text-secondary)',
                            }}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="tx-filter-cat"
                      style={{
                        display: 'block',
                        fontSize: 11,
                        fontWeight: 600,
                        color: 'var(--text-muted)',
                        marginBottom: 6,
                        textTransform: 'uppercase',
                        letterSpacing: '0.05em',
                      }}
                    >
                      Category
                    </label>
                    <select
                      id="tx-filter-cat"
                      value={categoryFilter}
                      onChange={(e) => {
                        setPage(1);
                        setCategoryFilter(e.target.value);
                      }}
                      style={{
                        width: '100%',
                        padding: '7px 9px',
                        borderRadius: 8,
                        border: '1px solid var(--border-subtle)',
                        background: 'var(--bg-field)',
                        color: 'var(--text-primary)',
                        fontSize: 12.5,
                      }}
                    >
                      <option value="all">All categories</option>
                      {categories.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>

                  {space === 'personal' && (
                    <div>
                      <div
                        style={{
                          fontSize: 11,
                          fontWeight: 600,
                          color: 'var(--text-muted)',
                          marginBottom: 6,
                          textTransform: 'uppercase',
                          letterSpacing: '0.05em',
                        }}
                      >
                        Visibility
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                        {(
                          [
                            { id: 'all', label: 'All' },
                            { id: 'personal', label: t.personalBadge },
                            { id: 'shared', label: t.sharedBadge },
                          ] as const
                        ).map((opt) => {
                          const active = visibilityFilter === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => {
                                setPage(1);
                                setVisibilityFilter(opt.id);
                              }}
                              style={{
                                padding: '5px 10px',
                                borderRadius: 999,
                                fontSize: 12,
                                fontWeight: active ? 600 : 500,
                                border: active
                                  ? '1px solid var(--accent-forest)'
                                  : '1px solid var(--border-subtle)',
                                background: active ? 'var(--accent-forest-soft)' : 'var(--bg-field)',
                                color: active ? 'var(--accent-forest)' : 'var(--text-secondary)',
                              }}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={resetAllFilters}
                title="Clear active filters"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  padding: '6px 8px',
                  borderRadius: 8,
                  fontSize: 12,
                  color: 'var(--text-secondary)',
                }}
              >
                <X size={12} />
                <span>Clear</span>
              </button>
            )}
          </div>
        </div>

        {/* Single compact summary ONLY when filtered to a single day */}
        {singleDayTotals && (
          <div
            className="tabular-nums"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              flexWrap: 'wrap',
              padding: '9px 12px',
              marginBottom: 14,
              borderRadius: 9,
              background: 'var(--bg-inset)',
              border: '1px solid var(--border-subtle)',
              fontSize: 12.5,
            }}
          >
            <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
              Summary for {activeRangeLabel}
            </span>
            <div style={{ display: 'inline-flex', gap: 14, flexWrap: 'wrap', fontWeight: 600 }}>
              <span style={{ color: 'var(--accent-forest)' }}>
                Income {formatMoney(singleDayTotals.income, currency)}
              </span>
              <span style={{ color: 'var(--accent-terracotta)' }}>
                Expenses {formatMoney(singleDayTotals.expenses, currency)}
              </span>
              <span
                style={{
                  color:
                    singleDayTotals.savings < 0
                      ? 'var(--accent-terracotta)'
                      : 'var(--accent-forest)',
                }}
              >
                Savings{' '}
                {singleDayTotals.savings < 0
                  ? `-${formatMoney(Math.abs(singleDayTotals.savings), currency)}`
                  : formatMoney(singleDayTotals.savings, currency)}
              </span>
            </div>
          </div>
        )}

        {/* Clean table list with dedicated Date column and 3-dot row menu */}
        {paginatedFiltered.length === 0 ? (
          <div style={{ padding: '28px 8px', textAlign: 'center', color: 'var(--text-muted)' }}>
            <p>No matching transactions for {activeRangeLabel}.</p>
            {(dateRange.mode !== 'all' || activeFilterCount > 0 || search.trim()) && (
              <button
                type="button"
                className={shared.secondaryBtn}
                style={{ marginTop: 10 }}
                onClick={() => {
                  handleDateModeChange('all');
                  resetAllFilters();
                  setSearch('');
                }}
              >
                Reset filters
              </button>
            )}
          </div>
        ) : (
          <div className={styles.txTable}>
            <div className={styles.txHeader}>
              <span>Transaction</span>
              <span>Date</span>
              <span>Category</span>
              <span>Method</span>
              <span>Visibility</span>
              <span style={{ textAlign: 'right' }}>Amount</span>
              <span aria-hidden="true" />
            </div>

            {paginatedFiltered.map((tx) => {
              const isOwn = tx.payerId === currentUserId;
              const isIncome = tx.kind === 'income';
              const isGoalContribution = tx.kind === 'goal_contribution';
              const isTransfer = tx.kind === 'transfer';
              const linkedGoal =
                isGoalContribution && tx.linkedGoalId
                  ? goals.find((g) => g.id === tx.linkedGoalId)
                  : undefined;
              const goalLabel = linkedGoal?.title ?? tx.title;
              const visual = resolveCategoryVisual(tx.category, customCategories, isDark);
              const CatIcon = getIconComponent(visual.icon);
              const isMenuOpen = openMenuTxId === tx.id;
              const subDetails = [
                isTransfer ? 'Account transfer' : null,
                space === 'household'
                  ? isIncome
                    ? `Added by ${tx.payerName}`
                    : isGoalContribution
                      ? `Goals · ${tx.payerName}`
                      : isTransfer
                        ? `Transfer · ${tx.payerName}`
                        : `Paid by ${tx.payerName}`
                  : null,
                tx.note ?? null,
              ].filter(Boolean);

              return (
                <div key={tx.id} className={styles.txRow}>
                  {/* Title & concise subtext (date lives in its own column) */}
                  <div className={styles.txColMain}>
                    <button
                      type="button"
                      onClick={() => isOwn && onEditTransaction(tx)}
                      style={{
                        display: 'block',
                        width: '100%',
                        textAlign: 'left',
                        cursor: isOwn ? 'pointer' : 'default',
                      }}
                      title={isOwn ? 'Click to view or edit entry' : undefined}
                    >
                      <div
                        style={{
                          fontSize: 13.5,
                          fontWeight: 600,
                          color: 'var(--text-primary)',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {isGoalContribution ? `Goals · ${goalLabel}` : tx.title}
                      </div>
                    </button>
                    {(subDetails.length > 0 || (tx.recurring && tx.recurring !== 'none')) && (
                      <div
                        style={{
                          fontSize: 12,
                          color: 'var(--text-muted)',
                          marginTop: 2,
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        <span>{subDetails.join(' · ')}</span>
                        {tx.recurring && tx.recurring !== 'none' && (
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 3,
                              marginLeft: subDetails.length > 0 ? 6 : 0,
                              color: 'var(--accent-forest)',
                              fontWeight: 600,
                            }}
                          >
                            <Repeat size={11} />
                            <span>{tx.recurring}</span>
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Dedicated Date column */}
                  <div
                    className={`${styles.txColDate} tabular-nums`}
                    style={{ fontSize: 12.5, color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}
                  >
                    {formatLocalizedDate(tx.occurredOn, language, country, {
                      includeYear: true,
                    })}
                  </div>

                  {/* Category */}
                  <div
                    className={styles.txColCat}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      fontSize: 12.5,
                      color: isGoalContribution ? 'var(--accent-teal)' : 'var(--text-primary)',
                      fontWeight: isGoalContribution ? 600 : 500,
                    }}
                  >
                    <CatIcon size={14} color={visual.color} style={{ flexShrink: 0 }} />
                    <span
                      style={{
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {isGoalContribution ? 'Goals' : tx.category}
                    </span>
                  </div>

                  {/* Payment method */}
                  <div
                    className={styles.txColMethod}
                    style={{
                      fontSize: 12.5,
                      color: 'var(--text-muted)',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {tx.paymentMethod ?? '—'}
                  </div>

                  {/* Visibility */}
                  <div className={styles.txColVis}>
                    <button
                      type="button"
                      disabled={!isOwn}
                      onClick={() => isOwn && onRequestToggleVisibility(tx)}
                      className={
                        tx.visibility === 'shared' ? shared.badgeShared : shared.badgePersonal
                      }
                      title={
                        isOwn ? 'Click to change Personal / Shared' : 'Shared by household member'
                      }
                      style={{ cursor: isOwn ? 'pointer' : 'default', whiteSpace: 'nowrap' }}
                    >
                      {tx.visibility === 'shared' ? <Users size={11} /> : <Lock size={11} />}
                      <span>{tx.visibility === 'shared' ? t.sharedBadge : t.personalBadge}</span>
                      {isOwn && (
                        <span style={{ opacity: 0.7, marginLeft: 2 }}>
                          {tx.visibility === 'shared' ? <Eye size={10} /> : <EyeOff size={10} />}
                        </span>
                      )}
                    </button>
                  </div>

                  {/* Amount */}
                  <div
                    className={`${styles.txColAmount} tabular-nums`}
                    style={{
                      textAlign: 'right',
                      fontSize: 13.5,
                      fontWeight: 600,
                      color: isIncome
                        ? 'var(--accent-forest)'
                        : isGoalContribution
                          ? 'var(--accent-teal)'
                          : isTransfer
                            ? 'var(--accent-slate)'
                            : 'var(--text-primary)',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {isGoalContribution || isTransfer
                      ? formatMoney(tx.amount, currency)
                      : formatMoney(tx.amount, currency, {
                          signed: true,
                          positive: isIncome,
                        })}
                  </div>

                  {/* 3-dots action menu (Edit & Delete with icons) */}
                  <div
                    data-tx-menu
                    className={styles.txColMenu}
                    style={{
                      position: 'relative',
                      display: 'flex',
                      justifyContent: 'flex-end',
                    }}
                  >
                    {isOwn ? (
                      <>
                        <button
                          type="button"
                          onClick={() => setOpenMenuTxId(isMenuOpen ? null : tx.id)}
                          aria-label={`Actions for ${tx.title}`}
                          aria-expanded={isMenuOpen}
                          style={{
                            width: 30,
                            height: 30,
                            borderRadius: 7,
                            display: 'grid',
                            placeItems: 'center',
                            color: 'var(--text-secondary)',
                            background: isMenuOpen ? 'var(--bg-inset)' : 'transparent',
                          }}
                        >
                          <MoreHorizontal size={16} />
                        </button>

                        {isMenuOpen && (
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
                                setOpenMenuTxId(null);
                                onEditTransaction(tx);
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
                                setOpenMenuTxId(null);
                                onDeleteTransaction(tx.id);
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
                      </>
                    ) : (
                      <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>—</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <Pagination
          currentPage={safePage}
          totalItems={filtered.length}
          pageSize={pageSize}
          onPageChange={setPage}
        />
      </section>
    </div>
  );
}
