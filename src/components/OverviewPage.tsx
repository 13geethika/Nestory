import { useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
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
  CashFlowMeasure,
  CashFlowPoint,
  CurrencyCode,
  MonthSummary,
  NavPage,
  PeriodGranularity,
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
  period: PeriodGranularity;
  onChangePeriod: (period: PeriodGranularity) => void;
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

type BreakdownTab = 'expenses' | 'splits';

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

const PERIOD_SUBTITLES: Record<PeriodGranularity, string> = {
  weekly: 'Last 6 weeks',
  monthly: 'Last 6 months',
  yearly: 'Last 5 years',
};

export function OverviewPage({
  viewMode,
  onChangeViewMode,
  period,
  onChangePeriod,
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
  const [measure, setMeasure] = useState<CashFlowMeasure>('income');
  const [breakdownTab, setBreakdownTab] = useState<BreakdownTab>('expenses');

  const summary = viewMode === 'household' ? monthSummary.household : monthSummary.personal;
  const availableToPlanCad = Math.max(0, summary.incomeCad - summary.spentCad);
  const remainingBudgetCad = Math.max(0, summary.totalBudgetPlannedCad - summary.spentCad);

  const visibleBudgets = budgets
    .filter((b) => b.scope === viewMode && b.featuredOnOverview)
    .slice(0, 4);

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

  const activeGoal = savingsGoals.find((g) => g.scope === viewMode) ?? savingsGoals[0];

  const openSplits = splits.filter((s) => !s.settled);
  const totalYouOweCad = openSplits
    .filter((s) => s.direction === 'you_owe')
    .reduce((sum, s) => sum + s.amountCad, 0);
  const totalOwedToYouCad = openSplits
    .filter((s) => s.direction === 'you_are_owed')
    .reduce((sum, s) => sum + s.amountCad, 0);

  return (
    <div className={styles.container}>
      {/* Page header + Household / Personal view switch */}
      <div className={styles.heroRow}>
        <div>
          <h1 className={styles.heading}>
            {viewMode === 'household'
              ? 'Your money, in one shared view.'
              : 'Your personal finances, private by default.'}
          </h1>
          <p className={styles.subheading}>
            {viewMode === 'household'
              ? 'A calm snapshot of household spending, shared expenses, and savings.'
              : 'Only transactions you mark as Shared are visible to your household.'}
          </p>
        </div>

        <div className={styles.segmented} role="tablist" aria-label="Finance view">
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'household'}
            className={`${styles.segmentedBtn} ${
              viewMode === 'household' ? styles.segmentedBtnActive : ''
            }`}
            onClick={() => onChangeViewMode('household')}
          >
            Household
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'personal'}
            className={`${styles.segmentedBtn} ${
              viewMode === 'personal' ? styles.segmentedBtnActive : ''
            }`}
            onClick={() => onChangeViewMode('personal')}
          >
            Personal
          </button>
        </div>
      </div>

      {/* Unified compact 4-figure summary strip */}
      <section className={styles.summaryStrip} aria-label="Monthly summary figures">
        <div className={styles.summaryCell}>
          <span className={styles.summaryLabel}>
            {viewMode === 'household' ? 'Household income' : 'Personal income'}
          </span>
          <span className={`${styles.summaryValue} tabular-nums`}>
            {formatAmount(summary.incomeCad, currency)}
          </span>
          <span className={styles.summaryMeta}>{summary.incomeMeta}</span>
        </div>

        <div className={styles.summaryCell}>
          <span className={styles.summaryLabel}>Total spending</span>
          <span className={`${styles.summaryValue} ${styles.summaryValueSpent} tabular-nums`}>
            {formatAmount(summary.spentCad, currency)}
          </span>
          <span
            className={`${styles.summaryMeta} ${
              summary.spentDeltaPositive ? styles.summaryMetaForest : ''
            }`}
          >
            {summary.spentDeltaLabel}
          </span>
        </div>

        <div className={styles.summaryCell}>
          <span className={styles.summaryLabel}>Available to plan</span>
          <span className={`${styles.summaryValue} tabular-nums`}>
            {formatAmount(availableToPlanCad, currency)}
          </span>
          <span className={`${styles.summaryMeta} tabular-nums`}>
            {formatAmount(remainingBudgetCad, currency)} budget left
          </span>
        </div>

        <div className={styles.summaryCell}>
          <span className={styles.summaryLabel}>Savings progress</span>
          <span className={`${styles.summaryValue} ${styles.summaryValueSavings} tabular-nums`}>
            {formatAmount(summary.savingsProgressCad, currency)}
          </span>
          <span className={styles.summaryMeta}>{summary.savingsMeta}</span>
        </div>
      </section>

      {/* Reporting row: single-measure Cash flow + switchable Breakdown */}
      <section className={styles.mainGrid}>
        <article className={shared.card}>
          <div className={styles.chartHeader}>
            <div>
              <h2 className={shared.cardTitle}>
                {viewMode === 'household' ? 'Household cash flow' : 'Personal cash flow'}
              </h2>
              <p className={shared.cardSubtitle}>
                {PERIOD_SUBTITLES[period]} · {measure === 'income' ? 'Income trend' : 'Expense trend'}
              </p>
            </div>

            <div className={styles.chartControls}>
              <div
                className={`${styles.segmented} ${styles.segmentedCompact}`}
                role="group"
                aria-label="Time period"
              >
                {(['weekly', 'monthly', 'yearly'] as PeriodGranularity[]).map((p) => (
                  <button
                    key={p}
                    type="button"
                    className={`${styles.segmentedBtn} ${
                      period === p ? styles.segmentedBtnActive : ''
                    }`}
                    onClick={() => onChangePeriod(p)}
                  >
                    {p === 'weekly' ? 'Weekly' : p === 'monthly' ? 'Monthly' : 'Yearly'}
                  </button>
                ))}
              </div>

              <div
                className={`${styles.segmented} ${styles.segmentedCompact}`}
                role="group"
                aria-label="Cash flow measure"
              >
                <button
                  type="button"
                  className={`${styles.segmentedBtn} ${
                    measure === 'income' ? styles.segmentedBtnActive : ''
                  }`}
                  onClick={() => setMeasure('income')}
                >
                  Income
                </button>
                <button
                  type="button"
                  className={`${styles.segmentedBtn} ${
                    measure === 'expenses' ? styles.segmentedBtnActive : ''
                  }`}
                  onClick={() => setMeasure('expenses')}
                >
                  Expenses
                </button>
              </div>
            </div>
          </div>

          <CashFlowChart data={cashFlow} currency={currency} measure={measure} height={215} />

          <div className={styles.cardFooterLink}>
            <span>Hover any point for period details</span>
            <button
              type="button"
              className={shared.linkAction}
              onClick={() => onNavigate('reports')}
            >
              <span>Full reports</span>
              <ArrowUpRight size={14} />
            </button>
          </div>
        </article>

        <article className={shared.card} style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div>
            <div className={shared.cardHeader}>
              <div>
                <h2 className={shared.cardTitle}>
                  {breakdownTab === 'expenses' ? 'Expense breakdown' : 'Shared split breakdown'}
                </h2>
                <p className={`${shared.cardSubtitle} tabular-nums`}>
                  {breakdownTab === 'expenses'
                    ? `${formatAmount(summary.spentCad, currency)} of ${formatAmount(
                        summary.totalBudgetPlannedCad,
                        currency
                      )} budgeted`
                    : `${openSplits.length} open shared items`}
                </p>
              </div>

              <div
                className={`${styles.segmented} ${styles.segmentedCompact}`}
                role="tablist"
                aria-label="Breakdown view"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={breakdownTab === 'expenses'}
                  className={`${styles.segmentedBtn} ${
                    breakdownTab === 'expenses' ? styles.segmentedBtnActive : ''
                  }`}
                  onClick={() => setBreakdownTab('expenses')}
                >
                  Expenses
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={breakdownTab === 'splits'}
                  className={`${styles.segmentedBtn} ${
                    breakdownTab === 'splits' ? styles.segmentedBtnActive : ''
                  }`}
                  onClick={() => setBreakdownTab('splits')}
                >
                  Shared splits
                </button>
              </div>
            </div>

            {breakdownTab === 'expenses' ? (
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
            ) : (
              <div className={styles.plainList}>
                {openSplits.length === 0 ? (
                  <p style={{ fontSize: 13, color: '#56655E', padding: '12px 0' }}>
                    All shared expenses are settled.
                  </p>
                ) : (
                  openSplits.map((split) => (
                    <div key={split.id} className={styles.plainRow}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                        <div className={styles.splitAvatar}>{split.counterpartyInitials}</div>
                        <div style={{ minWidth: 0 }}>
                          <div className={styles.activityTitle}>{split.title}</div>
                          <div style={{ fontSize: 12, color: '#7D8B84' }}>
                            {split.groupLabel} · {split.dateLabel}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`${
                          split.direction === 'you_owe' ? styles.splitOwe : styles.splitOwed
                        } tabular-nums`}
                      >
                        {split.direction === 'you_owe' ? 'Owe ' : 'Owed '}
                        {formatAmount(split.amountCad, currency)}
                      </span>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>

          <div className={styles.cardFooterLink}>
            <span className="tabular-nums">
              {breakdownTab === 'expenses'
                ? `${formatAmount(remainingBudgetCad, currency)} remaining`
                : `Net: ${totalOwedToYouCad >= totalYouOweCad ? '+' : '-'}${formatAmount(
                    Math.abs(totalOwedToYouCad - totalYouOweCad),
                    currency
                  )}`}
            </span>
            <button
              type="button"
              className={shared.linkAction}
              onClick={() => onNavigate(breakdownTab === 'expenses' ? 'budgets' : 'splits')}
            >
              <span>{breakdownTab === 'expenses' ? 'Adjust budgets' : 'Manage splits'}</span>
              <ArrowRight size={14} />
            </button>
          </div>
        </article>
      </section>

      {/* Bottom row: Recent activity preview + Unified Savings & Shared Balances */}
      <section className={styles.mainGrid}>
        <article className={shared.card}>
          <div className={shared.cardHeader}>
            <div>
              <h2 className={shared.cardTitle}>Recent activity</h2>
              <p className={shared.cardSubtitle}>
                Shared household items and your private entries at a glance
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

          <div className={styles.plainList}>
            {recentActivity.map((tx) => {
              const Icon = getCategoryIcon(tx.category);
              const isOwn = tx.payerId === currentUserId;
              const isIncome = tx.kind === 'income';
              return (
                <div key={tx.id} className={styles.plainRow}>
                  <div className={styles.activityLeft}>
                    <div className={styles.activityIcon}>
                      <Icon size={15} strokeWidth={1.75} />
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div className={styles.activityTitle}>{tx.title}</div>
                      <div className={styles.activityMetaRow}>
                        <span>
                          {tx.dateLabel} ·{' '}
                          {isIncome && isOwn ? tx.payerName : `Paid by ${tx.payerName}`}
                        </span>
                        <button
                          type="button"
                          onClick={() => isOwn && onToggleVisibility(tx.id)}
                          disabled={!isOwn}
                          title={
                            isOwn
                              ? 'Click to switch between Shared and Personal'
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
                You control visibility.
              </strong>{' '}
              Members decide which transactions are shared with the household; personal entries stay
              private to you.
            </span>
          </div>
        </article>

        <article className={`${shared.card} ${styles.snapshotCard}`}>
          {activeGoal && (
            <div className={styles.snapshotSection}>
              <div className={shared.cardHeader} style={{ marginBottom: 4 }}>
                <div>
                  <h2 className={shared.cardTitle}>Savings goal</h2>
                  <p className={shared.cardSubtitle}>Next household milestone</p>
                </div>
                <button type="button" className={shared.linkAction} onClick={onOpenNewGoal}>
                  + New goal
                </button>
              </div>

              <div className={styles.goalRow}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 11, minWidth: 0, flex: 1 }}>
                  <div className={styles.goalIcon}>
                    <PiggyBank size={16} strokeWidth={1.8} />
                  </div>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ fontSize: '13.5px', fontWeight: 600, color: '#1A2922' }}>
                      {activeGoal.title}
                    </div>
                    <div
                      className="tabular-nums"
                      style={{ fontSize: '12px', color: '#7D8B84', marginTop: 1 }}
                    >
                      Target {formatAmount(activeGoal.targetCad, currency)} · {activeGoal.dueLabel}
                    </div>
                    <div className={shared.progressTrack} style={{ marginTop: 8, height: 6 }}>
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
            </div>
          )}

          <div className={styles.snapshotDivider} />

          <div className={styles.snapshotSection}>
            <div className={shared.cardHeader} style={{ marginBottom: 2 }}>
              <div>
                <h2 className={shared.cardTitle}>Shared balances</h2>
                <div className={`${styles.balanceChips} tabular-nums`} style={{ marginTop: 4 }}>
                  <span>
                    Owe:{' '}
                    <strong style={{ color: '#A75848' }}>
                      {formatAmount(totalYouOweCad, currency)}
                    </strong>
                  </span>
                  <span>·</span>
                  <span>
                    Owed:{' '}
                    <strong style={{ color: '#1F5744' }}>
                      {formatAmount(totalOwedToYouCad, currency)}
                    </strong>
                  </span>
                </div>
              </div>
              <button
                type="button"
                className={shared.linkAction}
                onClick={() => onNavigate('splits')}
              >
                Open splits
              </button>
            </div>

            <div className={styles.plainList}>
              {openSplits.length === 0 ? (
                <div style={{ fontSize: '13px', color: '#56655E', padding: '6px 0' }}>
                  All shared balances are settled.
                </div>
              ) : (
                openSplits.slice(0, 2).map((split) => (
                  <div key={split.id} className={styles.plainRow}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                      <div className={styles.splitAvatar}>{split.counterpartyInitials}</div>
                      <div style={{ minWidth: 0 }}>
                        <div className={styles.activityTitle}>{split.title}</div>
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
          </div>
        </article>
      </section>
    </div>
  );
}
