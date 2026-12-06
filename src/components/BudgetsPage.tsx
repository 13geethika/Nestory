import { useState } from 'react';
import { AlertTriangle, Plus } from 'lucide-react';
import { formatMoney, getCurrencyPrefix } from '../lib/currency';
import type { DerivedMetrics } from '../lib/financeSelectors';
import { getTranslations } from '../lib/i18n';
import type { CurrencyCode, LanguageCode, SpaceKind } from '../types/finance';
import shared from './SharedStyles.module.css';

interface BudgetsPageProps {
  space: SpaceKind;
  householdName?: string;
  currency: CurrencyCode;
  language: LanguageCode;
  metrics: DerivedMetrics;
  onAdjustBudgetLimit: (budgetId: string, delta: number) => void;
  onAddBudgetCategory: (category: string, limitAmount: number) => void;
}

export function BudgetsPage({
  space,
  householdName,
  currency,
  language,
  metrics,
  onAdjustBudgetLimit,
  onAddBudgetCategory,
}: BudgetsPageProps) {
  const [adding, setAdding] = useState(false);
  const [newCategory, setNewCategory] = useState('');
  const [newLimit, setNewLimit] = useState('');

  const t = getTranslations(language);
  const isOver = metrics.budgetRemaining < 0;
  const isApproaching =
    !isOver && metrics.totalBudgetLimit > 0 && metrics.spent / metrics.totalBudgetLimit >= 0.85;
  const stepSize = currency === 'INR' ? 2000 : 100;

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
              ? `Your private monthly spending limits (${currency}).`
              : `Shared monthly budget for ${householdName ?? 'your household'} (${currency}).`}
          </p>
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
              placeholder="400"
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
        <div style={{ padding: '14px 20px', borderRight: '1px solid #EFEDE7' }}>
          <div style={{ fontSize: 12, color: '#56655E' }}>Monthly budget</div>
          <div className="tabular-nums" style={{ fontSize: 20, fontWeight: 700, marginTop: 3 }}>
            {formatMoney(metrics.totalBudgetLimit, currency)}
          </div>
        </div>
        <div style={{ padding: '14px 20px', borderRight: '1px solid #EFEDE7' }}>
          <div style={{ fontSize: 12, color: '#56655E' }}>Spent so far</div>
          <div
            className="tabular-nums"
            style={{ fontSize: 20, fontWeight: 700, color: '#A75848', marginTop: 3 }}
          >
            {formatMoney(metrics.spent, currency)}
          </div>
        </div>
        <div style={{ padding: '14px 20px' }}>
          <div style={{ fontSize: 12, color: '#56655E' }}>Remaining</div>
          <div
            className="tabular-nums"
            style={{
              fontSize: 20,
              fontWeight: 700,
              color: metrics.budgetRemaining < 0 ? '#A75848' : '#1F5744',
              marginTop: 3,
            }}
          >
            {metrics.budgetRemaining < 0 ? '-' : ''}
            {formatMoney(Math.abs(metrics.budgetRemaining), currency)}
          </div>
        </div>
      </section>

      <section className={shared.card}>
        <div className={shared.cardHeader}>
          <div>
            <h2 className={shared.cardTitle}>Category limits</h2>
            <p className={shared.cardSubtitle}>
              Adjust category budgets in {formatMoney(stepSize, currency)} steps
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          {metrics.categoryBudgets.map((b) => {
            const pct = Math.min(100, Math.round((b.spentCad / (b.limitCad || 1)) * 100));
            const remaining = b.limitCad - b.spentCad;
            const fillClass =
              b.tone === 'ochre'
                ? shared.progressFillOchre
                : b.tone === 'terracotta'
                  ? shared.progressFillTerracotta
                  : shared.progressFillForest;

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
                        color: remaining < 0 ? '#A75848' : '#7D8B84',
                        marginLeft: 8,
                      }}
                    >
                      {remaining < 0
                        ? `${formatMoney(Math.abs(remaining), currency)} over`
                        : `${formatMoney(remaining, currency)} remaining`}
                    </span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span className="tabular-nums" style={{ fontSize: 12.5, color: '#56655E' }}>
                      {formatMoney(b.spentCad, currency)} /{' '}
                      {formatMoney(b.limitCad, currency, { bareNumber: true })}
                    </span>
                    {!b.id.startsWith('adhoc-') && (
                      <>
                        <button
                          type="button"
                          onClick={() => onAdjustBudgetLimit(b.id, -stepSize)}
                          style={{
                            width: 24,
                            height: 24,
                            borderRadius: 6,
                            border: '1px solid #E7E5DE',
                            fontSize: 13,
                          }}
                          aria-label={`Decrease ${b.category} limit`}
                        >
                          -
                        </button>
                        <button
                          type="button"
                          onClick={() => onAdjustBudgetLimit(b.id, stepSize)}
                          style={{
                            width: 24,
                            height: 24,
                            borderRadius: 6,
                            border: '1px solid #E7E5DE',
                            fontSize: 13,
                          }}
                          aria-label={`Increase ${b.category} limit`}
                        >
                          +
                        </button>
                      </>
                    )}
                  </div>
                </div>
                <div className={shared.progressTrack}>
                  <div className={fillClass} style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
