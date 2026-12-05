import { PiggyBank, Plus } from 'lucide-react';
import { formatAmount, formatBudgetRatio } from '../lib/currency';
import type { BudgetCategory, CurrencyCode, SavingsGoal, ViewMode } from '../types/finance';
import shared from './SharedStyles.module.css';

interface BudgetsGoalsPageProps {
  viewMode: ViewMode;
  onChangeViewMode: (mode: ViewMode) => void;
  currency: CurrencyCode;
  budgets: BudgetCategory[];
  goals: SavingsGoal[];
  onAdjustBudgetLimit: (budgetId: string, deltaCad: number) => void;
  onContributeGoal: (goalId: string, amountCad: number) => void;
  onOpenNewGoal: () => void;
}

export function BudgetsGoalsPage({
  viewMode,
  onChangeViewMode,
  currency,
  budgets,
  goals,
  onAdjustBudgetLimit,
  onContributeGoal,
  onOpenNewGoal,
}: BudgetsGoalsPageProps) {
  const scopedBudgets = budgets.filter((b) => b.scope === viewMode);
  const scopedGoals = goals.filter((g) => g.scope === viewMode);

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
            Budgets &amp; Goals
          </h1>
          <p style={{ fontSize: 13.5, color: '#56655E', marginTop: 4 }}>
            Calm monthly limits and shared milestones tailored to your {viewMode} view.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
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
          <button type="button" className={shared.primaryBtn} onClick={onOpenNewGoal}>
            <Plus size={15} />
            <span>New goal</span>
          </button>
        </div>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
          gap: 16,
          alignItems: 'start',
        }}
      >
        <section className={shared.card}>
          <div className={shared.cardHeader}>
            <div>
              <h2 className={shared.cardTitle}>Category budgets</h2>
              <p className={shared.cardSubtitle}>Adjust monthly limits in CA$100 increments</p>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            {scopedBudgets.map((b) => {
              const pct = Math.min(100, Math.round((b.spentCad / b.limitCad) * 100));
              const fillClass =
                b.tone === 'ochre'
                  ? shared.progressFillOchre
                  : b.tone === 'terracotta'
                    ? shared.progressFillTerracotta
                    : shared.progressFillForest;

              return (
                <div key={b.id} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                    }}
                  >
                    <span style={{ fontSize: 13.5, fontWeight: 600 }}>{b.category}</span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span className="tabular-nums" style={{ fontSize: 12.5, color: '#56655E' }}>
                        {formatBudgetRatio(b.spentCad, b.limitCad, currency)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onAdjustBudgetLimit(b.id, -100)}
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
                        onClick={() => onAdjustBudgetLimit(b.id, 100)}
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

        <section className={shared.card}>
          <div className={shared.cardHeader}>
            <div>
              <h2 className={shared.cardTitle}>Savings goals</h2>
              <p className={shared.cardSubtitle}>Track progress toward family &amp; personal targets</p>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {scopedGoals.map((goal) => {
              const pct = Math.min(100, Math.round((goal.currentCad / goal.targetCad) * 100));
              return (
                <div
                  key={goal.id}
                  style={{
                    padding: 14,
                    borderRadius: 12,
                    background: '#F4F3EE',
                    border: '1px solid #EFEDE7',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <div
                        style={{
                          width: 34,
                          height: 34,
                          borderRadius: 9,
                          background: '#F7F1E2',
                          color: '#9C7222',
                          display: 'grid',
                          placeItems: 'center',
                        }}
                      >
                        <PiggyBank size={16} />
                      </div>
                      <div>
                        <div style={{ fontSize: 14, fontWeight: 600 }}>{goal.title}</div>
                        <div className="tabular-nums" style={{ fontSize: 12, color: '#7D8B84' }}>
                          Target {formatAmount(goal.targetCad, currency)} · {goal.dueLabel}
                        </div>
                      </div>
                    </div>

                    <div className="tabular-nums" style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: 14, fontWeight: 700 }}>
                        {formatAmount(goal.currentCad, currency)}
                      </div>
                      <div style={{ fontSize: 11.5, color: '#1F5744', fontWeight: 600 }}>
                        {pct}% funded
                      </div>
                    </div>
                  </div>

                  <div className={shared.progressTrack}>
                    <div className={shared.progressFillOchre} style={{ width: `${pct}%` }} />
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <button
                      type="button"
                      className={shared.secondaryBtn}
                      onClick={() => onContributeGoal(goal.id, 100)}
                    >
                      + Add {formatAmount(100, currency)}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
