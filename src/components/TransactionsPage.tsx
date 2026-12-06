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
import { formatLocalizedDate, formatMoney } from '../lib/currency';
import { getTranslations } from '../lib/i18n';
import type {
  CountryCode,
  CurrencyCode,
  LanguageCode,
  Transaction,
  ViewMode,
  Visibility,
} from '../types/finance';
import shared from './SharedStyles.module.css';

interface TransactionsPageProps {
  transactions: Transaction[];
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

export function TransactionsPage({
  transactions,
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
  const [search, setSearch] = useState('');
  const [visibilityFilter, setVisibilityFilter] = useState<'all' | Visibility>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const t = getTranslations(language);

  const categories = useMemo(
    () => Array.from(new Set(transactions.map((tx) => tx.category))).sort(),
    [transactions]
  );

  const filtered = transactions.filter((tx) => {
    if (visibilityFilter !== 'all' && tx.visibility !== visibilityFilter) {
      return false;
    }
    if (categoryFilter !== 'all' && tx.category !== categoryFilter) {
      return false;
    }
    if (dateFrom && tx.occurredOn < dateFrom) {
      return false;
    }
    if (dateTo && tx.occurredOn > dateTo) {
      return false;
    }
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
              ? 'Showing shared household entries only. Switch to Personal to view your private entries.'
              : 'Showing your private entries and your shared household contributions.'}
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
          <div style={{ position: 'relative', flex: '1 1 220px', maxWidth: 280 }}>
            <Search
              size={15}
              color="#7D8B84"
              style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)' }}
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search title, category, method..."
              style={{
                width: '100%',
                padding: '7.5px 12px 7.5px 34px',
                borderRadius: 9,
                border: '1px solid #E7E5DE',
                background: '#FAFAF7',
                fontSize: 13,
              }}
            />
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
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

            <input
              type="date"
              aria-label="Filter from date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              style={{
                padding: '6px 9px',
                borderRadius: 8,
                border: '1px solid #E7E5DE',
                background: '#FAFAF7',
                fontSize: 12.5,
              }}
            />
            <input
              type="date"
              aria-label="Filter to date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              style={{
                padding: '6px 9px',
                borderRadius: 8,
                border: '1px solid #E7E5DE',
                background: '#FAFAF7',
                fontSize: 12.5,
              }}
            />

            {viewMode === 'personal' && (
              <div style={{ display: 'flex', gap: 4 }}>
                {(['all', 'private', 'shared'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setVisibilityFilter(f)}
                    style={{
                      padding: '6px 10px',
                      borderRadius: 8,
                      border: '1px solid #E7E5DE',
                      background: visibilityFilter === f ? '#E8F1EC' : '#FFFFFF',
                      color: visibilityFilter === f ? '#1F5744' : '#56655E',
                      fontSize: 12,
                      fontWeight: 600,
                    }}
                  >
                    {f === 'all' ? 'All' : f === 'private' ? t.privateBadge : t.sharedBadge}
                  </button>
                ))}
              </div>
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
                <th style={{ padding: '10px 8px', fontWeight: 600 }}>Description</th>
                <th style={{ padding: '10px 8px', fontWeight: 600 }}>Category</th>
                <th style={{ padding: '10px 8px', fontWeight: 600 }}>Method</th>
                <th style={{ padding: '10px 8px', fontWeight: 600 }}>Owner</th>
                <th style={{ padding: '10px 8px', fontWeight: 600 }}>Visibility</th>
                <th style={{ padding: '10px 8px', fontWeight: 600, textAlign: 'right' }}>Amount</th>
                <th style={{ padding: '10px 8px', fontWeight: 600, textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    style={{ padding: '28px 8px', textAlign: 'center', color: '#7D8B84' }}
                  >
                    No matching transactions for this view.
                  </td>
                </tr>
              ) : (
                filtered.map((tx) => {
                  const isOwn = tx.payerId === currentUserId;
                  const isIncome = tx.kind === 'income';
                  return (
                    <tr key={tx.id} style={{ borderBottom: '1px solid #EFEDE7' }}>
                      <td style={{ padding: '12px 8px', fontSize: 13, color: '#56655E', whiteSpace: 'nowrap' }}>
                        {formatLocalizedDate(tx.occurredOn, language, country)}
                      </td>
                      <td style={{ padding: '12px 8px' }}>
                        <div style={{ fontSize: 13.5, fontWeight: 600, color: '#1A2922' }}>
                          {tx.title}
                        </div>
                        {tx.note && (
                          <div style={{ fontSize: 12, color: '#7D8B84', marginTop: 1 }}>
                            {tx.note}
                          </div>
                        )}
                      </td>
                      <td style={{ padding: '12px 8px', fontSize: 13, color: '#56655E' }}>
                        {tx.category}
                      </td>
                      <td style={{ padding: '12px 8px', fontSize: 12.5, color: '#7D8B84' }}>
                        {tx.paymentMethod ?? '—'}
                      </td>
                      <td style={{ padding: '12px 8px', fontSize: 13, color: '#1A2922' }}>
                        {tx.payerName}
                      </td>
                      <td style={{ padding: '12px 8px' }}>
                        <button
                          type="button"
                          disabled={!isOwn}
                          onClick={() => isOwn && onToggleVisibility(tx.id)}
                          className={
                            tx.visibility === 'shared' ? shared.badgeShared : shared.badgePersonal
                          }
                          title={
                            isOwn
                              ? 'Click to toggle Private / Shared'
                              : 'Shared by household member'
                          }
                          style={{ cursor: isOwn ? 'pointer' : 'default' }}
                        >
                          {tx.visibility === 'shared' ? <Users size={11} /> : <Lock size={11} />}
                          <span>{tx.visibility === 'shared' ? t.sharedBadge : t.privateBadge}</span>
                          {isOwn && (
                            <span style={{ opacity: 0.7, marginLeft: 2 }}>
                              {tx.visibility === 'shared' ? <Eye size={10} /> : <EyeOff size={10} />}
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
                          <div style={{ display: 'inline-flex', gap: 6 }}>
                            <button
                              type="button"
                              onClick={() => onEditTransaction(tx)}
                              title="Edit entry"
                              style={{ padding: 5, borderRadius: 6, color: '#56655E' }}
                            >
                              <Pencil size={14} />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteTransaction(tx.id)}
                              title="Delete entry"
                              style={{ padding: 5, borderRadius: 6, color: '#A75848' }}
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        ) : (
                          <span style={{ fontSize: 11.5, color: '#7D8B84' }}>View only</span>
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
