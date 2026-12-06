import { useState } from 'react';
import { AlertTriangle, PiggyBank, Plus } from 'lucide-react';
import { formatLocalizedDate, formatMoney, getCurrencyPrefix } from '../lib/currency';
import type { DerivedMetrics } from '../lib/financeSelectors';
import { getTranslations } from '../lib/i18n';
import type {
  CountryCode,
  CurrencyCode,
  LanguageCode,
  Member,
  SavingsGoal,
  ViewMode,
} from '../types/finance';
import shared from './SharedStyles.module.css';

interface BudgetsGoalsPageProps {
  viewMode: ViewMode;
  onChangeViewMode: (mode: ViewMode) => void;
  currency: CurrencyCode;
  country: CountryCode;
  language: LanguageCode;
  currentUser: Member;
  metrics: DerivedMetrics;
  goals: SavingsGoal[];
  onAdjustBudgetLimit: (budgetId: string, delta: number) => void;
  onAddContribution: (goalId: string, amount: number, note?: string) => void;
  onOpenNewGoal: () => void;
}

export function BudgetsGoalsPage({
  viewMode,
  onChangeViewMode,
  currency,
  country,
  language,
  currentUser,
  metrics,
  goals,
  onAdjustBudgetLimit,
  onAddContribution,
  onOpenNewGoal,
}: BudgetsGoalsPageProps) {
  const [contribAmounts, setContribAmounts] = useState<Record<string, string>>({});
  const t = getTranslations(language);

  const isOver = metrics.budgetRemaining < 0;
  const isApproaching =
    !isOver && metrics.totalBudgetLimit > 0 && metrics.spent / metrics.totalBudgetLimit >= 0.85;

  const stepSize = currency === 'INR' ? 2000 : 100;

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
            Monthly {viewMode === 'household' ? 'household' : 'personal'} budgets in {currency},
            plus shared and private savings milestones.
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
                {mode === 'household' ? t.householdView : t.personalView}
              </button>
            ))}
          </div>
          <button type="button" className={shared.primaryBtn} onClick={onOpenNewGoal}>
            <Plus size={15} />
            <span>New goal</span>
          </button>
        </div>
      </div>

      {/* Overall monthly budget status & warning banner (BUD-02, BUD-03) */}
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
              {formatMoney(metrics.totalBudgetLimit, currency)} budgeted (
              {isOver
                ? `${formatMoney(Math.abs(metrics.budgetRemaining), currency)} over`
                : `${formatMoney(metrics.budgetRemaining, currency)} remaining`}
              ).
            </span>
          </span>
        </div>
      )}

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
              <h2 className={shared.cardTitle}>Category budgets ({currency})</h2>
              <p className={`${shared.cardSubtitle} tabular-nums`}>
                Budget: {formatMoney(metrics.totalBudgetLimit, currency)} · Spent:{' '}
                {formatMoney(metrics.spent, currency)} · Remaining:{' '}
                {formatMoney(Math.max(0, metrics.budgetRemaining), currency)}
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
                    }}
                  >
                    <div>
                      <span style={{ fontSize: 13.5, fontWeight: 600 }}>{b.category}</span>
                      <span
                        className="tabular-nums"
                        style={{
                          fontSize: 11.5,
                          color: remaining < 0 ? '#A75848' : '#7D8B84',
                          marginLeft: 8,
                        }}
                      >
                        {remaining < 0
                          ? `${formatMoney(Math.abs(remaining), currency)} over`
                          : `${formatMoney(remaining, currency)} left`}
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

        <section className={shared.card}>
          <div className={shared.cardHeader}>
            <div>
              <h2 className={shared.cardTitle}>Savings goals ({currency})</h2>
              <p className={shared.cardSubtitle}>
                Tracking only — Nestwise does not hold or transfer money
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {goals.length === 0 ? (
              <p style={{ fontSize: 13, color: '#7D8B84', padding: '12px 0' }}>
                No savings goals yet in this view.
              </p>
            ) : (
              goals.map((goal) => {
                const totalRecorded = goal.contributions.reduce((s, c) => s + c.amount, 0);
                const remaining = Math.max(0, goal.targetAmount - totalRecorded);
                const pct = Math.min(100, Math.round((totalRecorded / goal.targetAmount) * 100));
                const inputVal = contribAmounts[goal.id] ?? '';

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
                            Target {formatMoney(goal.targetAmount, currency)} · due{' '}
                            {formatLocalizedDate(goal.targetDate, language, country)}
                          </div>
                        </div>
                      </div>

                      <div className="tabular-nums" style={{ textAlign: 'right' }}>
                        <div style={{ fontSize: 14, fontWeight: 700 }}>
                          {formatMoney(totalRecorded, currency)}
                        </div>
                        <div style={{ fontSize: 11.5, color: '#1F5744', fontWeight: 600 }}>
                          {pct}% · {formatMoney(remaining, currency)} left
                        </div>
                      </div>
                    </div>

                    <div className={shared.progressTrack}>
                      <div className={shared.progressFillOchre} style={{ width: `${pct}%` }} />
                    </div>

                    {/* Contribution ledger showing who recorded each entry (GOAL-04) */}
                    {goal.contributions.length > 0 && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 4, paddingTop: 2 }}>
                        {goal.contributions.slice(-3).map((c) => (
                          <div
                            key={c.id}
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              fontSize: 11.5,
                              color: '#56655E',
                            }}
                          >
                            <span>
                              {c.memberName} · {formatLocalizedDate(c.dateIso, language, country)}
                              {c.note ? ` (${c.note})` : ''}
                            </span>
                            <span className="tabular-nums" style={{ fontWeight: 600 }}>
                              +{formatMoney(c.amount, currency)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const num = Number(inputVal);
                        if (!num || num <= 0) return;
                        onAddContribution(goal.id, Math.round(num));
                        setContribAmounts((prev) => ({ ...prev, [goal.id]: '' }));
                      }}
                      style={{ display: 'flex', gap: 8, marginTop: 2 }}
                    >
                      <input
                        type="number"
                        min={1}
                        value={inputVal}
                        onChange={(e) =>
                          setContribAmounts((prev) => ({ ...prev, [goal.id]: e.target.value }))
                        }
                        placeholder={`Record as ${currentUser.firstName} (${getCurrencyPrefix(currency)})`}
                        style={{
                          flex: 1,
                          padding: '6.5px 10px',
                          borderRadius: 8,
                          border: '1px solid #E7E5DE',
                          background: '#FFFFFF',
                          fontSize: 12.5,
                        }}
                      />
                      <button type="submit" className={shared.secondaryBtn}>
                        Record
                      </button>
                    </form>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
