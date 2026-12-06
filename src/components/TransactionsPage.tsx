import { useMemo, useState } from 'react';
import { Eye, EyeOff, Lock, Pencil, RotateCcw, Search, Trash2, Users } from 'lucide-react';
import { formatLocalizedDate, formatMoney } from '../lib/currency';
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
          (tx.paymentMethod?.toLowerCase().includes(q) ?? false)
        );
      }
      return true;
    });
  }, [transactions, kindFilter, space, visibilityFilter, categoryFilter, search]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div>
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
            marginBottom: 14,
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
              placeholder="Search title, category, or payment method..."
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

        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
            <thead>
              <tr
                style={{
                  borderBottom: '1px solid #E7E5DE',
                  fontSize: 11.5,
                  textTransform: 'uppercase',
                  letterSpacing: '0.06em',
                  color: '#7D8B84',
                }}
              >
                <th style={{ padding: '10px 8px', fontWeight: 600 }}>Date</th>
                <th style={{ padding: '10px 8px', fontWeight: 600 }}>Title</th>
                <th style={{ padding: '10px 8px', fontWeight: 600 }}>Category</th>
                <th style={{ padding: '10px 8px', fontWeight: 600 }}>Payment method</th>
                <th style={{ padding: '10px 8px', fontWeight: 600 }}>Visibility</th>
                <th style={{ padding: '10px 8px', fontWeight: 600, textAlign: 'right' }}>Amount</th>
                <th style={{ padding: '10px 8px', fontWeight: 600, textAlign: 'right' }}>Edit</th>
                <th style={{ padding: '10px 8px', fontWeight: 600, textAlign: 'right' }}>Remove</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    style={{ padding: '28px 8px', textAlign: 'center', color: '#7D8B84' }}
                  >
                    No matching transactions for the selected filters.
                  </td>
                </tr>
              ) : (
                filtered.map((tx) => {
                  const isOwn = tx.payerId === currentUserId;
                  const isIncome = tx.kind === 'income';
                  const confirming = confirmDeleteId === tx.id;
                  return (
                    <tr key={tx.id} style={{ borderBottom: '1px solid #EFEDE7' }}>
                      <td
                        style={{
                          padding: '12px 8px',
                          fontSize: 13,
                          color: '#56655E',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {formatLocalizedDate(tx.occurredOn, language, country)}
                      </td>
                      <td style={{ padding: '12px 8px' }}>
                        <div style={{ fontSize: 13.5, fontWeight: 600, color: '#1A2922' }}>
                          {tx.title}
                        </div>
                        <div style={{ fontSize: 12, color: '#7D8B84', marginTop: 1 }}>
                          {space === 'household' ? `Paid by ${tx.payerName}` : ''}
                          {space === 'household' && tx.note ? ' · ' : ''}
                          {tx.note ?? ''}
                        </div>
                      </td>
                      <td style={{ padding: '12px 8px', fontSize: 13, color: '#56655E' }}>
                        {tx.category}
                      </td>
                      <td style={{ padding: '12px 8px', fontSize: 12.5, color: '#7D8B84' }}>
                        {tx.paymentMethod ?? '—'}
                      </td>
                      <td style={{ padding: '12px 8px' }}>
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
                      </td>
                      <td
                        className="tabular-nums"
                        style={{
                          padding: '12px 8px',
                          textAlign: 'right',
                          fontSize: 13.5,
                          fontWeight: 600,
                          color: isIncome ? '#1F5744' : '#1A2922',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {formatMoney(tx.amount, currency, {
                          signed: true,
                          positive: isIncome,
                        })}
                      </td>
                      <td style={{ padding: '12px 8px', textAlign: 'right', whiteSpace: 'nowrap' }}>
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
                      </td>
                      <td style={{ padding: '12px 8px', textAlign: 'right', whiteSpace: 'nowrap' }}>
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
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
