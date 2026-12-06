import { useMemo, useState } from 'react';
import { ArrowLeft, Eye, EyeOff, Lock, Pencil, Repeat, RotateCcw, Search, Trash2, Users } from 'lucide-react';
import { formatMoney } from '../lib/currency';
import { getTranslations } from '../lib/i18n';
import type {
  CountryCode,
  CurrencyCode,
  LanguageCode,
  SpaceKind,
  Transaction,
  TransactionKind,
  Visibility,
} from '../types/finance';
import shared from './SharedStyles.module.css';

interface TransactionsPageProps {
  space: SpaceKind;
  householdName?: string;
  transactions: Transaction[];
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

function formatDateGroupHeader(isoDate: string, language: LanguageCode, country: CountryCode): string {
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  const locale = language === 'fr' ? 'fr-CA' : country === 'IN' ? 'en-IN' : 'en-CA';
  return new Intl.DateTimeFormat(locale, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(parsed);
}

export function TransactionsPage({
  space,
  householdName,
  transactions,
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

  const t = getTranslations(language);

  const categories = useMemo(
    () => Array.from(new Set(transactions.map((tx) => tx.category))).sort(),
    [transactions]
  );

  const filtered = useMemo(() => {
    return transactions.filter((tx) => {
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
    });
  }, [transactions, kindFilter, space, visibilityFilter, categoryFilter, search]);

  const groupedByDate = useMemo(() => {
    const map = new Map<string, Transaction[]>();
    for (const tx of filtered) {
      const list = map.get(tx.occurredOn) ?? [];
      list.push(tx);
      map.set(tx.occurredOn, list);
    }
    return Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [filtered]);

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
            ? 'Your Personal transactions and any entries you chose to share.'
            : `Shared entries in ${householdName ?? 'this household'}. Private items never appear here.`}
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
          <div style={{ position: 'relative', flex: '1 1 220px', maxWidth: 300 }}>
            <Search
              size={14}
              color="#7D8B84"
              style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)' }}
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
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
            <select
              aria-label="Filter by type"
              value={kindFilter}
              onChange={(e) => setKindFilter(e.target.value as 'all' | TransactionKind)}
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
            </select>

            <select
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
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
                onChange={(e) => setVisibilityFilter(e.target.value as 'all' | Visibility)}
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

        {/* Date-grouped transaction list */}
        {groupedByDate.length === 0 ? (
          <div style={{ padding: '28px 8px', textAlign: 'center', color: '#7D8B84' }}>
            No matching transactions for the selected filters.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            {groupedByDate.map(([dateIso, dayItems]) => (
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
                  {formatDateGroupHeader(dateIso, language, country)}
                </div>

                {dayItems.map((tx) => {
                  const isOwn = tx.payerId === currentUserId;
                  const isIncome = tx.kind === 'income';
                  const confirming = confirmDeleteId === tx.id;
                  return (
                    <div
                      key={tx.id}
                      style={{
                        display: 'grid',
                        gridTemplateColumns:
                          'minmax(0, 1.4fr) minmax(95px, 0.7fr) minmax(110px, 0.7fr) auto auto auto auto',
                        alignItems: 'center',
                        gap: 12,
                        padding: '11px 4px',
                        borderBottom: '1px solid #EFEDE7',
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: 13.5, fontWeight: 600, color: '#1A2922' }}>
                          {tx.title}
                        </div>
                        <div style={{ fontSize: 12, color: '#7D8B84', marginTop: 1 }}>
                          {space === 'household' ? `Paid by ${tx.payerName}` : ''}
                          {space === 'household' && tx.note ? ' · ' : ''}
                          {tx.note ?? ''}
                          {tx.recurring && tx.recurring !== 'none' && (
                            <span
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 3,
                                marginLeft: space === 'household' || tx.note ? 6 : 0,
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

                      <div style={{ fontSize: 12.5, color: '#56655E' }}>{tx.category}</div>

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
                          color: isIncome ? '#1F5744' : '#1A2922',
                          whiteSpace: 'nowrap',
                          minWidth: 76,
                        }}
                      >
                        {formatMoney(tx.amount, currency, {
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
      </section>
    </div>
  );
}
