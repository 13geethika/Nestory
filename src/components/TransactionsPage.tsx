import { useState } from 'react';
import { ArrowLeft, Eye, EyeOff, Lock, Search, Users } from 'lucide-react';
import { formatAmount } from '../lib/currency';
import type { CurrencyCode, Transaction, ViewMode, Visibility } from '../types/finance';
import shared from './SharedStyles.module.css';

interface TransactionsPageProps {
  transactions: Transaction[];
  currency: CurrencyCode;
  viewMode: ViewMode;
  onChangeViewMode: (mode: ViewMode) => void;
  currentUserId: string;
  onToggleVisibility: (txId: string) => void;
  onOpenAddTransaction: () => void;
  onBackToOverview?: () => void;
}

export function TransactionsPage({
  transactions,
  currency,
  viewMode,
  onChangeViewMode,
  currentUserId,
  onToggleVisibility,
  onOpenAddTransaction,
  onBackToOverview,
}: TransactionsPageProps) {
  const [search, setSearch] = useState('');
  const [visibilityFilter, setVisibilityFilter] = useState<'all' | Visibility>('all');

  const visibleTransactions = transactions.filter((tx) => {
    // Enforce strict privacy: never show another member's personal transaction
    if (tx.visibility === 'personal' && tx.payerId !== currentUserId) {
      return false;
    }
    if (viewMode === 'personal' && tx.payerId !== currentUserId) {
      return false;
    }
    if (visibilityFilter !== 'all' && tx.visibility !== visibilityFilter) {
      return false;
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        tx.title.toLowerCase().includes(q) ||
        tx.category.toLowerCase().includes(q) ||
        tx.payerName.toLowerCase().includes(q)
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
              <span>Back to Overview</span>
            </button>
          )}
          <h1 style={{ fontSize: 24, fontWeight: 700, letterSpacing: '-0.025em' }}>
            Transactions
          </h1>
          <p style={{ fontSize: 13.5, color: '#56655E', marginTop: 4 }}>
            Review shared household entries and toggle visibility on your own transactions.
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
                {mode === 'household' ? 'Household' : 'Personal'}
              </button>
            ))}
          </div>
          <button type="button" className={shared.primaryBtn} onClick={onOpenAddTransaction}>
            + Add transaction
          </button>
        </div>
      </div>

      <section className={shared.card}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            flexWrap: 'wrap',
            marginBottom: 16,
          }}
        >
          <div
            style={{
              position: 'relative',
              flex: '1 1 240px',
              maxWidth: 340,
            }}
          >
            <Search
              size={15}
              color="#7D8B84"
              style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)' }}
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search merchant, category, or payer"
              style={{
                width: '100%',
                padding: '8px 12px 8px 34px',
                borderRadius: 9,
                border: '1px solid #E7E5DE',
                background: '#FAFAF7',
                fontSize: 13,
              }}
            />
          </div>

          <div style={{ display: 'flex', gap: 6 }}>
            {(['all', 'shared', 'personal'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setVisibilityFilter(f)}
                style={{
                  padding: '6px 12px',
                  borderRadius: 8,
                  border: '1px solid #E7E5DE',
                  background: visibilityFilter === f ? '#E8F1EC' : '#FFFFFF',
                  color: visibilityFilter === f ? '#1F5744' : '#56655E',
                  fontSize: 12.5,
                  fontWeight: 600,
                }}
              >
                {f === 'all' ? 'All visible' : f === 'shared' ? 'Shared only' : 'Personal only'}
              </button>
            ))}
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
                <th style={{ padding: '10px 8px', fontWeight: 600 }}>Paid by</th>
                <th style={{ padding: '10px 8px', fontWeight: 600 }}>Visibility</th>
                <th style={{ padding: '10px 8px', fontWeight: 600, textAlign: 'right' }}>Amount</th>
              </tr>
            </thead>
            <tbody>
              {visibleTransactions.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    style={{ padding: '28px 8px', textAlign: 'center', color: '#7D8B84' }}
                  >
                    No matching transactions for this view.
                  </td>
                </tr>
              ) : (
                visibleTransactions.map((tx) => {
                  const isOwn = tx.payerId === currentUserId;
                  const isIncome = tx.kind === 'income';
                  return (
                    <tr key={tx.id} style={{ borderBottom: '1px solid #EFEDE7' }}>
                      <td style={{ padding: '12px 8px', fontSize: 13, color: '#56655E' }}>
                        {tx.dateLabel}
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
                              ? 'Click to toggle Shared / Personal'
                              : 'Shared by household member'
                          }
                          style={{ cursor: isOwn ? 'pointer' : 'default' }}
                        >
                          {tx.visibility === 'shared' ? <Users size={11} /> : <Lock size={11} />}
                          <span>{tx.visibility === 'shared' ? 'Shared' : 'Personal'}</span>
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
                        {formatAmount(tx.amountCad, currency, {
                          signed: true,
                          positive: isIncome,
                        })}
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
