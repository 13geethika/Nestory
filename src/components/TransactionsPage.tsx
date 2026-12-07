import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Eye,
  EyeOff,
  Lock,
  Pencil,
  Repeat,
  RotateCcw,
  Search,
  Trash2,
  Users,
} from 'lucide-react';
import { getIconComponent, resolveCategoryVisual } from '../lib/categoryRegistry';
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
  dateRange: TxDateRangeFilter;
  onChangeDateRange: (next: TxDateRangeFilter) => void;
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

function formatDateSeparator(
  isoDate: string,
  todayIso: string,
  language: LanguageCode,
  country: CountryCode
): string {
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  const locale = language === 'fr' ? 'fr-CA' : country === 'IN' ? 'en-IN' : 'en-CA';
  const formatted = new Intl.DateTimeFormat(locale, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(parsed);
  return isoDate === todayIso ? `Today · ${formatted}` : formatted;
}

export function TransactionsPage({
  space,
  householdName,
  transactions,
  goals = [],
  customCategories,
  dateRange,
  onChangeDateRange,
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
  const [kindFilter, setKindFilter] = useState<'all' | TransactionKind>('all');
  const [visibilityFilter, setVisibilityFilter] = useState<'all' | Visibility>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [page, setPage] = useState(1);

  const t = getTranslations(language);
  const todayIso = getTodayLocalIso();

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
    const names = new Set<string>(transactions.map((tx) => tx.category));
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
        if (categoryFilter !== 'all' && tx.category !== categoryFilter) return false;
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

  const pageSize = 10;
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedFiltered = useMemo(
    () => filtered.slice((safePage - 1) * pageSize, safePage * pageSize),
    [filtered, safePage]
  );

  const groupedByDate = useMemo(() => {
    const map = new Map<string, Transaction[]>();
    for (const tx of paginatedFiltered) {
      const list = map.get(tx.occurredOn) ?? [];
      list.push(tx);
      map.set(tx.occurredOn, list);
    }
    return Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [paginatedFiltered]);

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
        <p style={{ fontSize: 13.5, color: '#56655E', marginTop: 4 }}>
          {space === 'personal'
            ? `Your Personal and shared transactions (${activeRangeLabel}).`
            : `Shared entries in ${householdName ?? 'this household'} (${activeRangeLabel}). Private items never appear here.`}
        </p>
      </div>

      {recentlyDeletedTx && (
        <div
          style={{
            padding: '10px 14px',
            borderRadius: 10,
            background: '#F4F3EE',
            border: '1px solid #D5D2C8',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            fontSize: 13,
          }}
        >
          <span>
            Removed <strong>{recentlyDeletedTx.title}</strong> (
            {formatMoney(recentlyDeletedTx.amount, currency)}).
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
        {/* Search + date-range + type/category/visibility filters */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            flexWrap: 'wrap',
            marginBottom: 16,
          }}
        >
          <div style={{ position: 'relative', flex: '1 1 210px', maxWidth: 280 }}>
            <Search
              size={14}
              color="#7D8B84"
              style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)' }}
            />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setPage(1);
                setSearch(e.target.value);
              }}
              placeholder="Search title, category, note, or method..."
              style={{
                width: '100%',
                padding: '7.5px 10px 7.5px 32px',
                borderRadius: 8,
                border: '1px solid #E7E5DE',
                background: '#FAFAF7',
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
                border: '1px solid #E7E5DE',
                background: '#FAFAF7',
              }}
            >
              <Calendar size={13} color="#1F5744" />
              <select
                aria-label="Date range"
                value={dateRange.mode}
                onChange={(e) => handleDateModeChange(e.target.value as TxDateRangeMode)}
                style={{
                  border: 'none',
                  background: 'transparent',
                  fontSize: 12.5,
                  fontWeight: 600,
                  color: '#1A2922',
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
                  border: '1px solid #E7E5DE',
                  background: '#FFFFFF',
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
                    color: '#1A2922',
                  }}
                />
                <span style={{ fontSize: 12, color: '#7D8B84' }}>to</span>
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
                    color: '#1A2922',
                  }}
                />
              </div>
            )}

            <select
              aria-label="Filter by type"
              value={kindFilter}
              onChange={(e) => {
                setPage(1);
                setKindFilter(e.target.value as 'all' | TransactionKind);
              }}
              style={{
                padding: '7px 10px',
                borderRadius: 8,
                border: '1px solid #E7E5DE',
                background: '#FAFAF7',
                fontSize: 12.5,
              }}
            >
              <option value="all">All types</option>
              <option value="expense">Expenses</option>
              <option value="income">Income</option>
              <option value="goal_contribution">Savings</option>
            </select>

            <select
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) => {
                setPage(1);
                setCategoryFilter(e.target.value);
              }}
              style={{
                padding: '7px 10px',
                borderRadius: 8,
                border: '1px solid #E7E5DE',
                background: '#FAFAF7',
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

            {space === 'personal' && (
              <select
                aria-label="Filter by visibility"
                value={visibilityFilter}
                onChange={(e) => {
                  setPage(1);
                  setVisibilityFilter(e.target.value as 'all' | Visibility);
                }}
                style={{
                  padding: '7px 10px',
                  borderRadius: 8,
                  border: '1px solid #E7E5DE',
                  background: '#FAFAF7',
                  fontSize: 12.5,
                }}
              >
                <option value="all">All visibility</option>
                <option value="personal">{t.personalBadge}</option>
                <option value="shared">{t.sharedBadge}</option>
              </select>
            )}
          </div>
        </div>

        {/* Optional single compact summary ONLY when filtered to a single day */}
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
              background: '#F4F3EE',
              border: '1px solid #E7E5DE',
              fontSize: 12.5,
            }}
          >
            <span style={{ fontWeight: 600, color: '#1A2922' }}>
              Summary for {activeRangeLabel}
            </span>
            <div style={{ display: 'inline-flex', gap: 14, flexWrap: 'wrap', fontWeight: 600 }}>
              <span style={{ color: '#1F5744' }}>
                Income {formatMoney(singleDayTotals.income, currency)}
              </span>
              <span style={{ color: '#A75848' }}>
                Expenses {formatMoney(singleDayTotals.expenses, currency)}
              </span>
              <span style={{ color: singleDayTotals.savings < 0 ? '#A75848' : '#1F5744' }}>
                Savings{' '}
                {singleDayTotals.savings < 0
                  ? `-${formatMoney(Math.abs(singleDayTotals.savings), currency)}`
                  : formatMoney(singleDayTotals.savings, currency)}
              </span>
            </div>
          </div>
        )}

        {/* Chronological list grouped by clean date separators (no repeated summary rows) */}
        {groupedByDate.length === 0 ? (
          <div style={{ padding: '28px 8px', textAlign: 'center', color: '#7D8B84' }}>
            <p>No matching transactions for {activeRangeLabel}.</p>
            {dateRange.mode !== 'all' && (
              <button
                type="button"
                className={shared.secondaryBtn}
                style={{ marginTop: 10 }}
                onClick={() => handleDateModeChange('all')}
              >
                Show all dates
              </button>
            )}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            {groupedByDate.map(([dateIso, items]) => (
              <div key={dateIso}>
                <div
                  style={{
                    fontSize: 12,
                    fontWeight: 700,
                    color: '#56655E',
                    padding: '4px 0 8px',
                    borderBottom: '1px solid #E7E5DE',
                  }}
                >
                  {formatDateSeparator(dateIso, todayIso, language, country)}
                </div>

                {items.map((tx) => {
                  const isOwn = tx.payerId === currentUserId;
                  const isIncome = tx.kind === 'income';
                  const isGoalContribution = tx.kind === 'goal_contribution';
                  const isTransfer = tx.kind === 'transfer';
                  const confirming = confirmDeleteId === tx.id;
                  const linkedGoal =
                    isGoalContribution && tx.linkedGoalId
                      ? goals.find((g) => g.id === tx.linkedGoalId)
                      : undefined;
                  const goalLabel = linkedGoal?.title ?? tx.title;
                  const visual = resolveCategoryVisual(tx.category, customCategories);
                  const CatIcon = getIconComponent(visual.icon);

                  return (
                    <div key={tx.id} className={styles.txRow}>
                      <div style={{ minWidth: 0 }}>
                        <button
                          type="button"
                          onClick={() => isOwn && onEditTransaction(tx)}
                          style={{
                            textAlign: 'left',
                            cursor: isOwn ? 'pointer' : 'default',
                            maxWidth: '100%',
                          }}
                          title={isOwn ? 'Click to view or edit entry' : undefined}
                        >
                          <div style={{ fontSize: 13.5, fontWeight: 600, color: '#1A2922' }}>
                            {isGoalContribution ? `Savings · ${goalLabel}` : tx.title}
                          </div>
                        </button>
                        <div style={{ fontSize: 12, color: '#56655E', marginTop: 1 }}>
                          <span>
                            {formatLocalizedDate(tx.occurredOn, language, country, {
                              includeYear: true,
                            })}
                          </span>
                          {isTransfer && <span> · Account transfer (excluded from Income/Expenses)</span>}
                          {space === 'household' && (
                            <span>
                              {' '}
                              ·{' '}
                              {isIncome
                                ? `Added by ${tx.payerName}`
                                : isGoalContribution
                                  ? `Savings · ${tx.payerName}`
                                  : isTransfer
                                    ? `Transfer · ${tx.payerName}`
                                    : `Household expense · Paid by ${tx.payerName}`}
                            </span>
                          )}
                          {tx.note ? <span> · {tx.note}</span> : null}
                          {tx.recurring && tx.recurring !== 'none' && (
                            <span
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 3,
                                marginLeft: 6,
                                color: '#1F5744',
                                fontWeight: 600,
                              }}
                            >
                              <Repeat size={11} />
                              <span>{tx.recurring}</span>
                            </span>
                          )}
                        </div>
                      </div>

                      <div
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 7,
                          fontSize: 12.5,
                          color: isGoalContribution ? '#2B8073' : '#1A2922',
                          fontWeight: isGoalContribution ? 600 : 500,
                        }}
                      >
                        <CatIcon size={14} color={visual.color} style={{ flexShrink: 0 }} />
                        <span>{isGoalContribution ? 'Savings' : tx.category}</span>
                      </div>

                      <div style={{ fontSize: 12.5, color: '#7D8B84' }}>
                        {tx.paymentMethod ?? '—'}
                      </div>

                      <div>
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
                          style={{ cursor: isOwn ? 'pointer' : 'default' }}
                        >
                          {tx.visibility === 'shared' ? <Users size={11} /> : <Lock size={11} />}
                          <span>
                            {tx.visibility === 'shared' ? t.sharedBadge : t.personalBadge}
                          </span>
                          {isOwn && (
                            <span style={{ opacity: 0.7, marginLeft: 2 }}>
                              {tx.visibility === 'shared' ? (
                                <Eye size={10} />
                              ) : (
                                <EyeOff size={10} />
                              )}
                            </span>
                          )}
                        </button>
                      </div>

                      <div
                        className="tabular-nums"
                        style={{
                          textAlign: 'right',
                          fontSize: 13.5,
                          fontWeight: 600,
                          color: isIncome
                            ? '#1F5744'
                            : isGoalContribution
                              ? '#2B8073'
                              : isTransfer
                                ? '#356E8E'
                                : '#1A2922',
                          whiteSpace: 'nowrap',
                          minWidth: 82,
                        }}
                      >
                        {isGoalContribution || isTransfer
                          ? formatMoney(tx.amount, currency)
                          : formatMoney(tx.amount, currency, {
                              signed: true,
                              positive: isIncome,
                            })}
                      </div>

                      <div>
                        {isOwn ? (
                          <button
                            type="button"
                            onClick={() => onEditTransaction(tx)}
                            title="Edit entry"
                            style={{
                              padding: '4px 8px',
                              borderRadius: 6,
                              color: '#56655E',
                              fontSize: 12,
                              fontWeight: 600,
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 4,
                            }}
                          >
                            <Pencil size={13} />
                            <span>Edit</span>
                          </button>
                        ) : (
                          <span style={{ fontSize: 11.5, color: '#7D8B84' }}>View only</span>
                        )}
                      </div>

                      <div>
                        {isOwn ? (
                          confirming ? (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                              <button
                                type="button"
                                onClick={() => {
                                  onDeleteTransaction(tx.id);
                                  setConfirmDeleteId(null);
                                }}
                                style={{
                                  padding: '4px 8px',
                                  borderRadius: 6,
                                  background: '#F8ECE8',
                                  color: '#A75848',
                                  fontSize: 11.5,
                                  fontWeight: 700,
                                }}
                              >
                                Confirm
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                style={{
                                  padding: '4px 6px',
                                  fontSize: 11.5,
                                  color: '#56655E',
                                }}
                              >
                                Cancel
                              </button>
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(tx.id)}
                              title="Remove entry"
                              style={{
                                padding: 5,
                                borderRadius: 6,
                                color: '#A75848',
                              }}
                            >
                              <Trash2 size={14} />
                            </button>
                          )
                        ) : (
                          <span style={{ fontSize: 11.5, color: '#7D8B84' }}>—</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        )}

        <Pagination
          currentPage={safePage}
          totalItems={filtered.length}
          onPageChange={setPage}
        />
      </section>
    </div>
  );
}
