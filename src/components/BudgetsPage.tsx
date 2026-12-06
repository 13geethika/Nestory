import { useState } from 'react';
import { AlertTriangle, Calendar, Pencil, Plus } from 'lucide-react';
import { MONTH_OPTIONS } from '../data/sampleData';
import { formatMoney, getCurrencyPrefix } from '../lib/currency';
import type { DerivedMetrics } from '../lib/financeSelectors';
import { getTranslations } from '../lib/i18n';
import { formatShortMonthYear } from '../lib/periodUtils';
import type { CurrencyCode, LanguageCode, MonthKey, SpaceKind } from '../types/finance';
import { Pagination } from './Pagination';
import shared from './SharedStyles.module.css';

interface BudgetsPageProps {
  space: SpaceKind;
  householdName?: string;
  selectedMonth: MonthKey;
  onChangeMonth: (month: MonthKey) => void;
  currency: CurrencyCode;
  language: LanguageCode;
  metrics: DerivedMetrics;
  onSetBudgetLimit: (budgetId: string, limitAmount: number) => void;
  onAddBudgetCategory: (category: string, limitAmount: number) => void;
}

export function BudgetsPage({
  space,
  householdName,
  selectedMonth,
  onChangeMonth,
  currency,
  language,
  metrics,
  onSetBudgetLimit,
  onAddBudgetCategory,
}: BudgetsPageProps) {
  const [adding, setAdding] = useState(false);
  const [newCategory, setNewCategory] = useState('');
  const [newLimit, setNewLimit] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingValue, setEditingValue] = useState('');
  const [page, setPage] = useState(1);

  const pageSize = 10;
  const totalPages = Math.max(1, Math.ceil(metrics.categoryBudgets.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedBudgets = metrics.categoryBudgets.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize
  );

  const t = getTranslations(language);
  const isOver = metrics.budgetRemaining < 0;
  const isApproaching =
    !isOver && metrics.totalBudgetLimit > 0 && metrics.spent / metrics.totalBudgetLimit >= 0.8;

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(newLimit);
    if (!newCategory.trim() || !num || num <= 0) return;
    onAddBudgetCategory(newCategory.trim(), Math.round(num));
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
          <p style={{ fontSize: 13.5, color: '#56655E', marginTop: 4 }}>
            {space === 'personal'
              ? `Your private monthly spending limits for ${formatShortMonthYear(selectedMonth)} (${currency}).`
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
              border: '1px solid #E7E5DE',
              background: '#FFFFFF',
            }}
          >
            <Calendar size={13} color="#1F5744" />
            <select
              aria-label="Select budget month"
              value={selectedMonth}
              onChange={(e) => onChangeMonth(e.target.value)}
              style={{
                border: 'none',
                background: 'transparent',
                fontSize: 12.5,
                fontWeight: 600,
                color: '#1A2922',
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
            <span style={{ fontWeight: 600, color: '#56655E' }}>Category name</span>
            <input
              type="text"
              required
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              placeholder="e.g. Education or Travel"
              style={{
                padding: '8px 10px',
                borderRadius: 8,
                border: '1px solid #E7E5DE',
                background: '#FAFAF7',
              }}
            />
          </label>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 12.5 }}>
            <span style={{ fontWeight: 600, color: '#56655E' }}>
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
                border: '1px solid #E7E5DE',
                background: '#FAFAF7',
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

      {(isOver || isApproaching) && (
        <div
          style={{
            padding: '12px 16px',
            borderRadius: 12,
            background: isOver ? '#F8ECE8' : '#F7F1E2',
            border: `1px solid ${isOver ? '#E8C9C0' : '#E8D9B5'}`,
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            fontSize: 13,
            color: '#1A2922',
          }}
        >
          <AlertTriangle size={17} color={isOver ? '#A75848' : '#9C7222'} />
          <span>
            <strong>{isOver ? t.budgetExceeded : t.budgetApproaching}:</strong>{' '}
            <span className="tabular-nums">
              {formatMoney(metrics.spent, currency)} spent of{' '}
              {formatMoney(metrics.totalBudgetLimit, currency)} budgeted.
            </span>
          </span>
        </div>
      )}

      <section className={shared.card}>
        <div className={shared.cardHeader}>
          <div>
            <h2 className={shared.cardTitle}>Category budgets</h2>
            <p className={`${shared.cardSubtitle} tabular-nums`}>
              Planned {formatMoney(metrics.totalBudgetLimit, currency)} · Spent{' '}
              {formatMoney(metrics.spent, currency)} · Remaining{' '}
              {metrics.budgetRemaining < 0 ? '-' : ''}
              {formatMoney(Math.abs(metrics.budgetRemaining), currency)}
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          {pagedBudgets.map((b) => {
            const pct = Math.min(100, Math.round((b.spentCad / (b.limitCad || 1)) * 100));
            const remaining = b.limitCad - b.spentCad;
            const fillClass =
              b.tone === 'ochre'
                ? shared.progressFillOchre
                : b.tone === 'terracotta'
                  ? shared.progressFillTerracotta
                  : shared.progressFillForest;
            const isEditing = editingId === b.id;

            return (
              <div key={b.id} style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    flexWrap: 'wrap',
                  }}
                >
                  <div>
                    <span style={{ fontSize: 13.5, fontWeight: 600 }}>{b.category}</span>
                    <span
                      className="tabular-nums"
                      style={{
                        fontSize: 12,
                        color:
                          remaining < 0
                            ? '#A75848'
                            : b.tone === 'ochre'
                              ? '#9C7222'
                              : '#1F5744',
                        fontWeight: 500,
                        marginLeft: 8,
                      }}
                    >
                      {remaining < 0
                        ? `${formatMoney(Math.abs(remaining), currency)} over`
                        : `${formatMoney(remaining, currency)} remaining`}
                    </span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span className="tabular-nums" style={{ fontSize: 12.5, color: '#56655E' }}>
                      {formatMoney(b.spentCad, currency)} /{' '}
                      {formatMoney(b.limitCad, currency, { bareNumber: true })}
                    </span>

                    {!b.id.startsWith('adhoc-') &&
                      (isEditing ? (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            const nextVal = Number(editingValue);
                            if (nextVal > 0) {
                              onSetBudgetLimit(b.id, Math.round(nextVal));
                            }
                            setEditingId(null);
                          }}
                          style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                        >
                          <input
                            type="number"
                            min={1}
                            required
                            value={editingValue}
                            onChange={(e) => setEditingValue(e.target.value)}
                            aria-label={`New limit for ${b.category}`}
                            style={{
                              width: 88,
                              padding: '4px 7px',
                              borderRadius: 6,
                              border: '1px solid #1F5744',
                              background: '#FFFFFF',
                              fontSize: 12.5,
                            }}
                          />
                          <button
                            type="submit"
                            style={{
                              padding: '4px 8px',
                              borderRadius: 6,
                              background: '#1F5744',
                              color: '#FFFFFF',
                              fontSize: 12,
                              fontWeight: 600,
                            }}
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            style={{ fontSize: 12, color: '#56655E', padding: '4px 5px' }}
                          >
                            Cancel
                          </button>
                        </form>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(b.id);
                            setEditingValue(String(b.limitCad));
                          }}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                            padding: '4px 8px',
                            borderRadius: 6,
                            border: '1px solid #E7E5DE',
                            background: '#FAFAF7',
                            color: '#1A2922',
                            fontSize: 12,
                            fontWeight: 600,
                          }}
                        >
                          <Pencil size={11} />
                          <span>Edit limit</span>
                        </button>
                      ))}
                  </div>
                </div>
                <div className={shared.progressTrack}>
                  <div className={fillClass} style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>

        <Pagination
          currentPage={safePage}
          totalItems={metrics.categoryBudgets.length}
          onPageChange={setPage}
        />
      </section>
    </div>
  );
}
