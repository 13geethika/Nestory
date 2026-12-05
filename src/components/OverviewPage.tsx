import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Circle,
  EyeOff,
  Home,
  Lock,
  PiggyBank,
  ShoppingBag,
  Train,
  Utensils,
  Wallet,
} from 'lucide-react';
import { formatAmount, formatBudgetRatio } from '../lib/currency';
import type {
  BudgetCategory,
  CashFlowPoint,
  CurrencyCode,
  MonthSummary,
  NavPage,
  SavingsGoal,
  SplitBalance,
  Transaction,
  ViewMode,
} from '../types/finance';
import { CashFlowChart } from './CashFlowChart';
import shared from './SharedStyles.module.css';
import styles from './OverviewPage.module.css';

interface OverviewPageProps {
  viewMode: ViewMode;
  onChangeViewMode: (mode: ViewMode) => void;
  currency: CurrencyCode;
  monthSummary: MonthSummary;
  cashFlow: CashFlowPoint[];
  budgets: BudgetCategory[];
  transactions: Transaction[];
  savingsGoals: SavingsGoal[];
  splits: SplitBalance[];
  currentUserId: string;
  onNavigate: (page: NavPage) => void;
  onOpenNewGoal: () => void;
  onToggleVisibility: (txId: string) => void;
}

function getCategoryIcon(category: string) {
  const lower = category.toLowerCase();
  if (lower.includes('grocer')) return ShoppingBag;
  if (lower.includes('home') || lower.includes('bill') || lower.includes('hous')) return Home;
  if (lower.includes('transport') || lower.includes('transit')) return Train;
  if (lower.includes('eat') || lower.includes('coffee') || lower.includes('din')) return Utensils;
  return Wallet;
}

function getProgressClass(tone: BudgetCategory['tone']): string {
  if (tone === 'ochre') return shared.progressFillOchre;
  if (tone === 'terracotta') return shared.progressFillTerracotta;
  return shared.progressFillForest;
}

export function OverviewPage({
  viewMode,
  onChangeViewMode,
  currency,
  monthSummary,
  cashFlow,
  budgets,
  transactions,
  savingsGoals,
  splits,
  currentUserId,
  onNavigate,
  onOpenNewGoal,
  onToggleVisibility,
}: OverviewPageProps) {
  const summary = viewMode === 'household' ? monthSummary.household : monthSummary.personal;
  const availableToPlanCad = Math.max(0, summary.incomeCad - summary.spentCad);

  const visibleBudgets = budgets
    .filter((b) => b.scope === viewMode && b.featuredOnOverview)
    .slice(0, 4);

  // Privacy behavior:
  // - Never expose another member's personal transactions.
  // - In Personal view, show only the signed-in member's transactions.
  // - In Household view, show shared household items + signed-in user's own recent item labeled Personal so visibility is unmistakable.
  const recentActivity = transactions
    .filter((tx) => {
      if (tx.visibility === 'personal' && tx.payerId !== currentUserId) {
        return false;
      }
      if (viewMode === 'personal') {
        return tx.payerId === currentUserId;
      }
      return true;
    })
    .slice(0, 4);

  const activeGoal =
    savingsGoals.find((g) => g.scope === viewMode) ?? savingsGoals[0];

  const openSplits = splits.filter((s) => !s.settled).slice(0, 2);

  return (
    <div className={styles.container}>
      <div className={styles.heroRow}>
        <div>
          <h1 className={styles.heading}>
            {viewMode === 'household'
              ? 'Your money, in one shared view.'
              : 'Your personal finances, private by default.'}
          </h1>
          <p className={styles.subheading}>
            {viewMode === 'household'
              ? 'A calm snapshot of how your household is doing this month.'
              : 'Only items you mark as Shared are visible to your household.'}
          </p>
        </div>

        <div className={styles.viewSwitch} role="tablist" aria-label="Finance view">
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'household'}
            className={`${styles.viewSwitchBtn} ${
              viewMode === 'household' ? styles.viewSwitchBtnActive : ''
            }`}
            onClick={() => onChangeViewMode('household')}
          >
            Household
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'personal'}
            className={`${styles.viewSwitchBtn} ${
              viewMode === 'personal' ? styles.viewSwitchBtnActive : ''
            }`}
            onClick={() => onChangeViewMode('personal')}
          >
            Personal
          </button>
        </div>
      </div>

      {/* Four compact summary figures */}
      <section className={styles.kpiGrid} aria-label="Monthly summary figures">
        <article className={styles.kpiCard}>
          <div className={styles.kpiTop}>
            <span>{viewMode === 'household' ? 'Household income' : 'Personal income'}</span>
            <ArrowUpRight size={14} color="#7D8B84" />
          </div>
          <div className={`${styles.kpiValue} tabular-nums`}>
            {formatAmount(summary.incomeCad, currency)}
          </div>
          <div className={styles.kpiMeta}>{summary.incomeMeta}</div>
        </article>

        <article className={styles.kpiCard}>
          <div className={styles.kpiTop}>
            <span>Spent so far</span>
            <ArrowDownRight size={14} color="#7D8B84" />
          </div>
          <div className={`${styles.kpiValue} ${styles.kpiValueSpent} tabular-nums`}>
            {formatAmount(summary.spentCad, currency)}
          </div>
          <div className={`${styles.kpiMeta} ${summary.spentDeltaPositive ? styles.kpiMetaForest : ''}`}>
            {summary.spentDeltaLabel}
          </div>
        </article>

        <article className={styles.kpiCard}>
          <div className={styles.kpiTop}>
            <span>Available to plan</span>
            <Circle size={13} color="#7D8B84" />
          </div>
          <div className={`${styles.kpiValue} tabular-nums`}>
            {formatAmount(availableToPlanCad, currency)}
          </div>
          <div className={styles.kpiMeta}>Income minus tracked spending</div>
        </article>

        <article className={styles.kpiCard}>
          <div className={styles.kpiTop}>
            <span>Savings progress</span>
            <ArrowUpRight size={14} color="#7D8B84" />
          </div>
          <div className={`${styles.kpiValue} ${styles.kpiValueSavings} tabular-nums`}>
            {formatAmount(summary.savingsProgressCad, currency)}
          </div>
          <div className={styles.kpiMeta}>{summary.savingsMeta}</div>
        </article>
      </section>

      {/* Cash flow chart + Budget summary */}
      <section className={styles.mainGrid}>
        <article className={shared.card}>
          <div className={shared.cardHeader}>
            <div>
              <h2 className={shared.cardTitle}>
                {viewMode === 'household' ? 'Household cash flow' : 'Personal cash flow'}
              </h2>
              <p className={shared.cardSubtitle}>Income and spending across the last six months</p>
            </div>
            <button
              type="button"
              className={shared.linkAction}
              onClick={() => onNavigate('reports')}
            >
              <span>View report</span>
              <ArrowUpRight size={14} />
            </button>
          </div>

          <CashFlowChart data={cashFlow} currency={currency} />

          <div className={styles.chartLegend}>
            <span className={styles.legendItem}>
              <span className={styles.legendDot} style={{ background: '#1F5744' }} />
              <span>Income</span>
            </span>
            <span className={styles.legendItem}>
              <span className={styles.legendDot} style={{ background: '#C7983E' }} />
              <span>Spending</span>
            </span>
          </div>
        </article>

        <article className={shared.card}>
          <div className={shared.cardHeader}>
            <div>
              <h2 className={shared.cardTitle}>Budget at a glance</h2>
              <p className={`${shared.cardSubtitle} tabular-nums`}>
                {formatAmount(summary.spentCad, currency)} of{' '}
                {formatAmount(summary.totalBudgetPlannedCad, currency)} planned
              </p>
            </div>
            <button
              type="button"
              className={shared.linkAction}
              onClick={() => onNavigate('budgets')}
            >
              Edit
            </button>
          </div>

          <div className={styles.budgetList}>
            {visibleBudgets.map((b) => {
              const pct = Math.min(100, Math.round((b.spentCad / b.limitCad) * 100));
              return (
                <div key={b.id} className={styles.budgetItem}>
                  <div className={styles.budgetHeader}>
                    <span className={styles.budgetName}>{b.category}</span>
                    <span className={`${styles.budgetRatio} tabular-nums`}>
                      {formatBudgetRatio(b.spentCad, b.limitCad, currency)}
                    </span>
                  </div>
                  <div className={shared.progressTrack} aria-label={`${b.category} ${pct}% used`}>
                    <div className={getProgressClass(b.tone)} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </article>
      </section>

      {/* Recent activity + Savings goal & Shared balances */}
      <section className={styles.mainGrid}>
        <article className={shared.card}>
          <div className={shared.cardHeader}>
            <div>
              <h2 className={shared.cardTitle}>Recent activity</h2>
              <p className={shared.cardSubtitle}>
                Shared and personal spending, with visibility shown clearly
              </p>
            </div>
            <button
              type="button"
              className={shared.linkAction}
              onClick={() => onNavigate('transactions')}
            >
              <span>All activity</span>
              <ArrowRight size={14} />
            </button>
          </div>

          <div className={styles.activityList}>
            {recentActivity.map((tx) => {
              const Icon = getCategoryIcon(tx.category);
              const isOwn = tx.payerId === currentUserId;
              const isIncome = tx.kind === 'income';
              return (
                <div key={tx.id} className={styles.activityRow}>
                  <div className={styles.activityLeft}>
                    <div className={styles.activityIcon}>
                      <Icon size={15} strokeWidth={1.75} />
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div className={styles.activityTitle}>{tx.title}</div>
                      <div className={styles.activityMetaRow}>
                        <span>
                          {tx.dateLabel} · {isIncome && isOwn ? tx.payerName : `Paid by ${tx.payerName}`}
                        </span>
                        <button
                          type="button"
                          onClick={() => isOwn && onToggleVisibility(tx.id)}
                          disabled={!isOwn}
                          title={
                            isOwn
                              ? 'Click to toggle Shared or Personal visibility'
                              : 'Shared by household member'
                          }
                          className={
                            tx.visibility === 'shared' ? shared.badgeShared : shared.badgePersonal
                          }
                          style={{ cursor: isOwn ? 'pointer' : 'default' }}
                        >
                          {tx.visibility === 'personal' && <Lock size={10} />}
                          <span>{tx.visibility === 'shared' ? 'Shared' : 'Personal'}</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  <div
                    className={`${styles.activityAmount} ${
                      isIncome ? styles.activityAmountIncome : ''
                    } tabular-nums`}
                  >
                    {formatAmount(tx.amountCad, currency, {
                      signed: true,
                      positive: isIncome,
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          <div className={styles.privacyNote}>
            <EyeOff size={15} color="#56655E" style={{ flexShrink: 0, marginTop: 1 }} />
            <span>
              <strong style={{ color: '#1A2922', fontWeight: 600 }}>
                Privacy stays in your hands.
              </strong>{' '}
              Personal items stay private; shared items appear in the household view. You choose
              visibility for each transaction.
            </span>
          </div>
        </article>

        <div className={styles.rightStack}>
          {activeGoal && (
            <article className={shared.card}>
              <div className={shared.cardHeader} style={{ marginBottom: 12 }}>
                <div>
                  <h2 className={shared.cardTitle}>Savings goal</h2>
                  <p className={shared.cardSubtitle}>Your next milestone</p>
                </div>
                <button type="button" className={shared.linkAction} onClick={onOpenNewGoal}>
                  + New goal
                </button>
              </div>

              <div className={styles.goalTile}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0, flex: 1 }}>
                  <div className={styles.goalIcon}>
                    <PiggyBank size={17} strokeWidth={1.8} />
                  </div>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ fontSize: '13.5px', fontWeight: 600, color: '#1A2922' }}>
                      {activeGoal.title}
                    </div>
                    <div
                      className="tabular-nums"
                      style={{ fontSize: '12px', color: '#7D8B84', marginTop: 2 }}
                    >
                      Target {formatAmount(activeGoal.targetCad, currency)} · {activeGoal.dueLabel}
                    </div>
                    <div className={shared.progressTrack} style={{ marginTop: 9, height: 6 }}>
                      <div
                        className={shared.progressFillOchre}
                        style={{
                          width: `${Math.min(
                            100,
                            Math.round((activeGoal.currentCad / activeGoal.targetCad) * 100)
                          )}%`,
                        }}
                      />
                    </div>
                  </div>
                </div>
                <div
                  className="tabular-nums"
                  style={{ fontSize: '14px', fontWeight: 700, color: '#1A2922', flexShrink: 0 }}
                >
                  {formatAmount(activeGoal.currentCad, currency)}
                </div>
              </div>
            </article>
          )}

          <article className={shared.card} style={{ flex: 1 }}>
            <div className={shared.cardHeader} style={{ marginBottom: 12 }}>
              <div>
                <h2 className={shared.cardTitle}>Shared balances</h2>
                <p className={shared.cardSubtitle}>Settle up with your household</p>
              </div>
              <button
                type="button"
                className={shared.linkAction}
                onClick={() => onNavigate('splits')}
              >
                Open splits
              </button>
            </div>

            <div className={styles.splitList}>
              {openSplits.length === 0 ? (
                <div style={{ fontSize: '13px', color: '#56655E', padding: '12px 0' }}>
                  All shared balances are settled.
                </div>
              ) : (
                openSplits.map((split) => (
                  <div key={split.id} className={styles.splitRow}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 11, minWidth: 0 }}>
                      <div className={styles.splitAvatar}>{split.counterpartyInitials}</div>
                      <div style={{ minWidth: 0 }}>
                        <div
                          style={{
                            fontSize: '13px',
                            fontWeight: 600,
                            color: '#1A2922',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {split.title}
                        </div>
                        <div style={{ fontSize: '11.5px', color: '#7D8B84', marginTop: 1 }}>
                          {split.groupLabel} · {split.dateLabel}
                        </div>
                      </div>
                    </div>

                    <div
                      className={`${
                        split.direction === 'you_owe' ? styles.splitOwe : styles.splitOwed
                      } tabular-nums`}
                    >
                      {split.direction === 'you_owe' ? 'You owe ' : 'You are owed '}
                      {formatAmount(split.amountCad, currency)}
                    </div>
                  </div>
                ))
              )}
            </div>
          </article>
        </div>
      </section>
    </div>
  );
}
