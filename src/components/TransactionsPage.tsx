import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Eye,
  EyeOff,
  Lock,
  Pencil,
  Search,
  Trash2,
  Users,
} from 'lucide-react';
import { MONTH_OPTIONS } from '../data/sampleData';
import { formatMoney } from '../lib/currency';
import { getTranslations } from '../lib/i18n';
import type {
  CountryCode,
  CurrencyCode,
  LanguageCode,
  MonthKey,
  Transaction,
  ViewMode,
  Visibility,
} from '../types/finance';
import shared from './SharedStyles.module.css';

type TransSubTab = 'daily' | 'calendar' | 'monthly' | 'summary';

interface TransactionsPageProps {
  transactions: Transaction[];
  allScopedMonthsTransactions: Transaction[];
  selectedMonth: MonthKey;
  onSelectMonth: (month: MonthKey) => void;
  currency: CurrencyCode;
  country: CountryCode;
  language: LanguageCode;
  viewMode: ViewMode;
  onChangeViewMode: (mode: ViewMode) => void;
  currentUserId: string;
  onToggleVisibility: (txId: string) => void;
  onEditTransaction: (tx: Transaction) => void;
  onDeleteTransaction: (txId: string) => void;
  onOpenAddTransaction: () => void;
  onBackToOverview?: () => void;
}

function formatDayHeader(isoDate: string, language: LanguageCode, country: CountryCode) {
  const d = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(d.getTime())) return { dayNum: isoDate, weekday: '' };
  const locale = language === 'fr' ? 'fr-CA' : country === 'IN' ? 'en-IN' : 'en-CA';
  return {
    dayNum: String(d.getDate()).padStart(2, '0'),
    weekday: new Intl.DateTimeFormat(locale, { weekday: 'short' }).format(d),
  };
}

export function TransactionsPage({
  transactions,
  allScopedMonthsTransactions,
  selectedMonth,
  onSelectMonth,
  currency,
  country,
  language,
  viewMode,
  onChangeViewMode,
  currentUserId,
  onToggleVisibility,
  onEditTransaction,
  onDeleteTransaction,
  onOpenAddTransaction,
  onBackToOverview,
}: TransactionsPageProps) {
  const [subTab, setSubTab] = useState<TransSubTab>('daily');
  const [search, setSearch] = useState('');
  const [visibilityFilter, setVisibilityFilter] = useState<'all' | Visibility>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');

  const t = getTranslations(language);

  const categories = useMemo(
    () => Array.from(new Set(transactions.map((tx) => tx.category))).sort(),
    [transactions]
  );

  const filtered = useMemo(() => {
    return transactions.filter((tx) => {
      if (visibilityFilter !== 'all' && tx.visibility !== visibilityFilter) return false;
      if (categoryFilter !== 'all' && tx.category !== categoryFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          tx.title.toLowerCase().includes(q) ||
          tx.category.toLowerCase().includes(q) ||
          tx.payerName.toLowerCase().includes(q) ||
          (tx.paymentMethod?.toLowerCase().includes(q) ?? false)
        );
      }
      return true;
    });
  }, [transactions, visibilityFilter, categoryFilter, search]);

  const monthIncome = filtered
    .filter((tx) => tx.kind === 'income')
    .reduce((s, tx) => s + tx.amount, 0);
  const monthExp = filtered
    .filter((tx) => tx.kind === 'expense')
    .reduce((s, tx) => s + tx.amount, 0);
  const monthNet = monthIncome - monthExp;

  // Group filtered transactions by date for Daily tab
  const dailyGroups = useMemo(() => {
    const map = new Map<string, Transaction[]>();
    for (const tx of filtered) {
      const list = map.get(tx.occurredOn) ?? [];
      list.push(tx);
      map.set(tx.occurredOn, list);
    }
    return Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [filtered]);

  // Calendar grid for selectedMonth
  const calendarDays = useMemo(() => {
    const [yearStr, monthStr] = selectedMonth.split('-');
    const year = Number(yearStr);
    const monthIdx = Number(monthStr) - 1;
    const firstDay = new Date(year, monthIdx, 1).getDay();
    const totalDays = new Date(year, monthIdx + 1, 0).getDate();

    const byDay = new Map<number, { income: number; exp: number }>();
    for (const tx of filtered) {
      const day = Number(tx.occurredOn.split('-')[2]);
      const curr = byDay.get(day) ?? { income: 0, exp: 0 };
      if (tx.kind === 'income') curr.income += tx.amount;
      else curr.exp += tx.amount;
      byDay.set(day, curr);
    }

    const cells: Array<{ day: number | null; income: number; exp: number }> = [];
    for (let i = 0; i < firstDay; i += 1) cells.push({ day: null, income: 0, exp: 0 });
    for (let d = 1; d <= totalDays; d += 1) {
      const stats = byDay.get(d) ?? { income: 0, exp: 0 };
      cells.push({ day: d, ...stats });
    }
    return cells;
  }, [selectedMonth, filtered]);

  // Account & Category breakdown for Summary tab
  const accountSummary = useMemo(() => {
    const map = new Map<string, { income: number; exp: number }>();
    for (const tx of filtered) {
      const key = tx.paymentMethod ?? 'Other';
      const curr = map.get(key) ?? { income: 0, exp: 0 };
      if (tx.kind === 'income') curr.income += tx.amount;
      else curr.exp += tx.amount;
      map.set(key, curr);
    }
    return Array.from(map.entries());
  }, [filtered]);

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
          {onBackToOverview && (
            <button
              type="button"
              onClick={onBackToOverview}
              className={shared.linkAction}
              style={{ paddingLeft: 0, marginBottom: 4 }}
            >
              <ArrowLeft size={14} />
              <span>{t.backToOverview}</span>
            </button>
          )}
          <h1 style={{ fontSize: 24, fontWeight: 700, letterSpacing: '-0.025em' }}>
            {t.navTransactions}
          </h1>
          <p style={{ fontSize: 13.5, color: '#56655E', marginTop: 4 }}>
            {viewMode === 'household'
              ? 'Shared household entries only. Switch to Personal for your private entries.'
              : 'Your private entries and your shared household contributions.'}
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <div
            style={{
              display: 'inline-flex',
              background: '#EFEDE6',
              border: '1px solid #E7E5DE',
              borderRadius: 10,
              padding: 3,
            }}
          >
            {(['household', 'personal'] as ViewMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => onChangeViewMode(mode)}
                style={{
                  padding: '6px 13px',
                  borderRadius: 8,
                  fontSize: 12.5,
                  fontWeight: viewMode === mode ? 600 : 500,
                  background: viewMode === mode ? '#FFFFFF' : 'transparent',
                  color: viewMode === mode ? '#1A2922' : '#56655E',
                }}
              >
                {mode === 'household' ? t.householdView : t.personalView}
              </button>
            ))}
          </div>
          <button type="button" className={shared.primaryBtn} onClick={onOpenAddTransaction}>
            + {t.addTransaction}
          </button>
        </div>
      </div>

      {/* Unified Income · Exp. · Total strip matching mobile */}
      <section
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
          background: '#FFFFFF',
          border: '1px solid #E7E5DE',
          borderRadius: 14,
          overflow: 'hidden',
        }}
      >
        <div style={{ padding: '14px 18px', borderRight: '1px solid #EFEDE7', textAlign: 'center' }}>
          <div style={{ fontSize: 12, color: '#56655E', fontWeight: 500 }}>{t.income}</div>
          <div className="tabular-nums" style={{ fontSize: 19, fontWeight: 700, color: '#1F5744', marginTop: 2 }}>
            {formatMoney(monthIncome, currency)}
          </div>
        </div>
        <div style={{ padding: '14px 18px', borderRight: '1px solid #EFEDE7', textAlign: 'center' }}>
          <div style={{ fontSize: 12, color: '#56655E', fontWeight: 500 }}>{t.expenses}</div>
          <div className="tabular-nums" style={{ fontSize: 19, fontWeight: 700, color: '#A75848', marginTop: 2 }}>
            {formatMoney(monthExp, currency)}
          </div>
        </div>
        <div style={{ padding: '14px 18px', textAlign: 'center' }}>
          <div style={{ fontSize: 12, color: '#56655E', fontWeight: 500 }}>Total</div>
          <div className="tabular-nums" style={{ fontSize: 19, fontWeight: 700, color: '#1A2922', marginTop: 2 }}>
            {monthNet < 0 ? '-' : ''}
            {formatMoney(Math.abs(monthNet), currency)}
          </div>
        </div>
      </section>

      <section className={shared.card}>
        {/* Mobile-aligned view tabs: Daily | Calendar | Monthly | Summary + filters */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            flexWrap: 'wrap',
            borderBottom: '1px solid #EFEDE7',
            paddingBottom: 12,
            marginBottom: 14,
          }}
        >
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {(['daily', 'calendar', 'monthly', 'summary'] as TransSubTab[]).map((tab) => {
              const active = subTab === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setSubTab(tab)}
                  style={{
                    padding: '6px 13px',
                    borderRadius: 8,
                    fontSize: 13,
                    fontWeight: active ? 600 : 500,
                    background: active ? '#E8F1EC' : 'transparent',
                    color: active ? '#1F5744' : '#56655E',
                    textTransform: 'capitalize',
                  }}
                >
                  {tab}
                </button>
              );
            })}
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <div style={{ position: 'relative', width: 210 }}>
              <Search
                size={14}
                color="#7D8B84"
                style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)' }}
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search description, account..."
                style={{
                  width: '100%',
                  padding: '6.5px 10px 6.5px 30px',
                  borderRadius: 8,
                  border: '1px solid #E7E5DE',
                  background: '#FAFAF7',
                  fontSize: 12.5,
                }}
              />
            </div>

            <select
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              style={{
                padding: '6.5px 10px',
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

            {viewMode === 'personal' && (
              <select
                aria-label="Filter by visibility"
                value={visibilityFilter}
                onChange={(e) => setVisibilityFilter(e.target.value as 'all' | Visibility)}
                style={{
                  padding: '6.5px 10px',
                  borderRadius: 8,
                  border: '1px solid #E7E5DE',
                  background: '#FAFAF7',
                  fontSize: 12.5,
                }}
              >
                <option value="all">All visibility</option>
                <option value="private">{t.privateBadge}</option>
                <option value="shared">{t.sharedBadge}</option>
              </select>
            )}
          </div>
        </div>

        {/* DAILY VIEW (grouped by day like mobile Image 2) */}
        {subTab === 'daily' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {dailyGroups.length === 0 ? (
              <div style={{ padding: '28px 0', textAlign: 'center', color: '#7D8B84' }}>
                No matching transactions for this view.
              </div>
            ) : (
              dailyGroups.map(([dateIso, dayItems]) => {
                const { dayNum, weekday } = formatDayHeader(dateIso, language, country);
                const dayIncome = dayItems
                  .filter((i) => i.kind === 'income')
                  .reduce((s, i) => s + i.amount, 0);
                const dayExp = dayItems
                  .filter((i) => i.kind === 'expense')
                  .reduce((s, i) => s + i.amount, 0);

                return (
                  <div key={dateIso}>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '6px 0 8px',
                        borderBottom: '1px solid #E7E5DE',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span className="tabular-nums" style={{ fontSize: 16, fontWeight: 700 }}>
                          {dayNum}
                        </span>
                        <span
                          style={{
                            fontSize: 11,
                            fontWeight: 600,
                            padding: '2px 7px',
                            borderRadius: 6,
                            background: '#F4F3EE',
                            color: '#56655E',
                          }}
                        >
                          {weekday}
                        </span>
                      </div>

                      <div className="tabular-nums" style={{ display: 'flex', gap: 18, fontSize: 12.5, fontWeight: 600 }}>
                        <span style={{ color: '#1F5744' }}>{formatMoney(dayIncome, currency)}</span>
                        <span style={{ color: '#A75848' }}>{formatMoney(dayExp, currency)}</span>
                      </div>
                    </div>

                    {dayItems.map((tx) => {
                      const isOwn = tx.payerId === currentUserId;
                      const isIncome = tx.kind === 'income';
                      return (
                        <div
                          key={tx.id}
                          style={{
                            display: 'grid',
                            gridTemplateColumns: 'minmax(110px, 145px) minmax(0, 1fr) auto auto',
                            alignItems: 'center',
                            gap: 12,
                            padding: '10px 4px',
                            borderBottom: '1px solid #F3F1EC',
                          }}
                        >
                          <span style={{ fontSize: 12.5, color: '#7D8B84', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {tx.category}
                          </span>

                          <div style={{ minWidth: 0 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                              <span style={{ fontSize: 13.5, fontWeight: 600, color: '#1A2922' }}>
                                {tx.title}
                              </span>
                              <button
                                type="button"
                                disabled={!isOwn}
                                onClick={() => isOwn && onToggleVisibility(tx.id)}
                                className={
                                  tx.visibility === 'shared'
                                    ? shared.badgeShared
                                    : shared.badgePersonal
                                }
                                style={{ cursor: isOwn ? 'pointer' : 'default' }}
                                title={isOwn ? 'Toggle Private / Shared' : 'Shared by member'}
                              >
                                {tx.visibility === 'shared' ? <Users size={10} /> : <Lock size={10} />}
                                <span>{tx.visibility === 'shared' ? t.sharedBadge : t.privateBadge}</span>
                                {isOwn && (
                                  <span style={{ opacity: 0.7 }}>
                                    {tx.visibility === 'shared' ? <Eye size={10} /> : <EyeOff size={10} />}
                                  </span>
                                )}
                              </button>
                            </div>
                            <div style={{ fontSize: 12, color: '#7D8B84', marginTop: 2 }}>
                              {tx.paymentMethod ?? 'Bank Accounts'} · {tx.payerName}
                              {tx.note ? ` · ${tx.note}` : ''}
                            </div>
                          </div>

                          <div
                            className="tabular-nums"
                            style={{
                              fontSize: 13.5,
                              fontWeight: 600,
                              color: isIncome ? '#1F5744' : '#A75848',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {formatMoney(tx.amount, currency)}
                          </div>

                          <div style={{ display: 'inline-flex', gap: 4 }}>
                            {isOwn ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => onEditTransaction(tx)}
                                  title="Edit entry"
                                  style={{ padding: 5, borderRadius: 6, color: '#56655E' }}
                                >
                                  <Pencil size={13.5} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onDeleteTransaction(tx.id)}
                                  title="Delete entry"
                                  style={{ padding: 5, borderRadius: 6, color: '#A75848' }}
                                >
                                  <Trash2 size={13.5} />
                                </button>
                              </>
                            ) : (
                              <span style={{ fontSize: 11, color: '#7D8B84', padding: '0 6px' }}>
                                View only
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* CALENDAR VIEW */}
        {subTab === 'calendar' && (
          <div>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
                gap: 6,
                marginBottom: 8,
                fontSize: 11.5,
                fontWeight: 600,
                color: '#7D8B84',
                textAlign: 'center',
              }}
            >
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                <div key={d}>{d}</div>
              ))}
            </div>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
                gap: 6,
              }}
            >
              {calendarDays.map((cell, idx) => (
                <div
                  key={idx}
                  style={{
                    minHeight: 72,
                    padding: 7,
                    borderRadius: 9,
                    border: cell.day ? '1px solid #EFEDE7' : '1px solid transparent',
                    background: cell.day ? '#FAFAF7' : 'transparent',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                  }}
                >
                  {cell.day !== null && (
                    <>
                      <span className="tabular-nums" style={{ fontSize: 12, fontWeight: 600 }}>
                        {cell.day}
                      </span>
                      <div className="tabular-nums" style={{ fontSize: 11, textAlign: 'right' }}>
                        {cell.income > 0 && (
                          <div style={{ color: '#1F5744', fontWeight: 600 }}>
                            +{formatMoney(cell.income, currency)}
                          </div>
                        )}
                        {cell.exp > 0 && (
                          <div style={{ color: '#A75848', fontWeight: 600 }}>
                            -{formatMoney(cell.exp, currency)}
                          </div>
                        )}
                      </div>
                    </>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* MONTHLY VIEW */}
        {subTab === 'monthly' && (
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {MONTH_OPTIONS.map((m) => {
              const rows = allScopedMonthsTransactions.filter((tx) => tx.monthKey === m.key);
              const inc = rows.filter((r) => r.kind === 'income').reduce((s, r) => s + r.amount, 0);
              const exp = rows.filter((r) => r.kind === 'expense').reduce((s, r) => s + r.amount, 0);
              const net = inc - exp;
              const isSelected = m.key === selectedMonth;
              return (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => {
                    onSelectMonth(m.key);
                    setSubTab('daily');
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    padding: '13px 10px',
                    borderBottom: '1px solid #EFEDE7',
                    background: isSelected ? '#F4F3EE' : 'transparent',
                    textAlign: 'left',
                    borderRadius: 8,
                  }}
                >
                  <div>
                    <div style={{ fontSize: 14, fontWeight: 600 }}>{m.label}</div>
                    <div style={{ fontSize: 12, color: '#7D8B84' }}>
                      {rows.length} visible entries
                    </div>
                  </div>
                  <div className="tabular-nums" style={{ display: 'flex', gap: 22, fontSize: 13 }}>
                    <span style={{ color: '#1F5744', fontWeight: 600 }}>
                      {formatMoney(inc, currency)}
                    </span>
                    <span style={{ color: '#A75848', fontWeight: 600 }}>
                      {formatMoney(exp, currency)}
                    </span>
                    <span style={{ fontWeight: 700, minWidth: 82, textAlign: 'right' }}>
                      {net < 0 ? '-' : ''}
                      {formatMoney(Math.abs(net), currency)}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {/* SUMMARY VIEW */}
        {subTab === 'summary' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ fontSize: 13, fontWeight: 600, color: '#56655E' }}>
              Totals by Account / Payment method
            </div>
            {accountSummary.map(([method, stats]) => (
              <div
                key={method}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '10px 0',
                  borderBottom: '1px solid #EFEDE7',
                }}
              >
                <span style={{ fontSize: 13.5, fontWeight: 600 }}>{method}</span>
                <div className="tabular-nums" style={{ display: 'flex', gap: 20, fontSize: 13 }}>
                  <span style={{ color: '#1F5744', fontWeight: 600 }}>
                    +{formatMoney(stats.income, currency)}
                  </span>
                  <span style={{ color: '#A75848', fontWeight: 600 }}>
                    -{formatMoney(stats.exp, currency)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
