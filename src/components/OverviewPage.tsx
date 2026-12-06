import { useMemo, useState } from 'react';
import {
  AlertTriangle,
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
import { buildCategoryPieSlices } from '../lib/categoryPie';
import { formatLocalizedDate, formatMoney } from '../lib/currency';
import { computeGroupBalances, type DerivedMetrics } from '../lib/financeSelectors';
import { getTranslations } from '../lib/i18n';
import type {
  CashFlowMeasure,
  CashFlowPoint,
  CountryCode,
  CurrencyCode,
  ExpenseGroup,
  LanguageCode,
  NavPage,
  PeriodGranularity,
  SavingsGoal,
  Transaction,
  ViewMode,
} from '../types/finance';
import { CashFlowChart } from './CashFlowChart';
import { CategorySpendingPie } from './CategorySpendingPie';
import shared from './SharedStyles.module.css';
import styles from './OverviewPage.module.css';

interface OverviewPageProps {
  viewMode: ViewMode;
  onChangeViewMode: (mode: ViewMode) => void;
  period: PeriodGranularity;
  onChangePeriod: (period: PeriodGranularity) => void;
  currency: CurrencyCode;
  country: CountryCode;
  language: LanguageCode;
  metrics: DerivedMetrics;
  cashFlow: CashFlowPoint[];
  visibleTransactions: Transaction[];
  savingsGoals: SavingsGoal[];
  expenseGroups: ExpenseGroup[];
  currentUserId: string;
  onNavigate: (page: NavPage) => void;
  onOpenNewGoal: () => void;
  onToggleVisibility: (txId: string) => void;
  onEditTransaction: (tx: Transaction) => void;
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

export function OverviewPage({
  viewMode,
  onChangeViewMode,
  period,
  onChangePeriod,
  currency,
  country,
  language,
  metrics,
  cashFlow,
  visibleTransactions,
  savingsGoals,
  expenseGroups,
  currentUserId,
  onNavigate,
  onOpenNewGoal,
  onToggleVisibility,
  onEditTransaction,
}: OverviewPageProps) {
  const [measure, setMeasure] = useState<CashFlowMeasure>('income');
  const [breakdownTab, setBreakdownTab] = useState<BreakdownTab>('expenses');

  const t = getTranslations(language);

  const { slices: expensePieSlices, totalExpenses: expensePieTotal } = useMemo(
    () =>
      buildCategoryPieSlices(metrics.categoryBudgets, viewMode, metrics.income, {
        maxPrimary: 3,
      }),
    [metrics.categoryBudgets, viewMode, metrics.income]
  );

  // Derive cross-group balances for the signed-in user (no auto-conversion across group currencies)
  const groupSplitSummary = useMemo(() => {
    return expenseGroups
      .filter((g) => g.members.some((m) => m.id === currentUserId))
      .map((g) => {
        const { memberBalances } = computeGroupBalances(g);
        const me = memberBalances.find((b) => b.memberId === currentUserId);
        return {
          groupId: g.id,
          groupName: g.name,
          currency: g.currency,
          netBalance: me?.netBalance ?? 0,
          expenseCount: g.expenses.length,
        };
      });
  }, [expenseGroups, currentUserId]);

  const activeGoal = savingsGoals[0];
  const activeGoalRecorded = activeGoal
    ? activeGoal.contributions.reduce((sum, c) => sum + c.amount, 0)
    : 0;

  const recentActivity = visibleTransactions.slice(0, 4);
  const isApproachingBudget =
    metrics.totalBudgetLimit > 0 && metrics.spent / metrics.totalBudgetLimit >= 0.85;
  const isOverBudget = metrics.budgetRemaining < 0;

  return (
    <div className={styles.container}>
      {/* Page header + Household / Personal view switch */}
      <div className={styles.heroRow}>
        <div>
          <h1 className={styles.heading}>
            {viewMode === 'household' ? t.heroHouseholdTitle : t.heroPersonalTitle}
          </h1>
          <p className={styles.subheading}>
            {viewMode === 'household' ? t.heroHouseholdSubtitle : t.heroPersonalSubtitle}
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
            {t.householdView}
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
            {t.personalView}
          </button>
        </div>
      </div>

      {/* Unified compact 4-figure summary strip */}
      <section className={styles.summaryStrip} aria-label="Monthly summary figures">
        <div className={styles.summaryCell}>
          <span className={styles.summaryLabel}>
            {viewMode === 'household' ? t.householdIncome : t.personalIncome}
          </span>
          <span className={`${styles.summaryValue} tabular-nums`}>
            {formatMoney(metrics.income, currency)}
          </span>
          <span className={styles.summaryMeta}>
            {viewMode === 'household'
              ? `${metrics.incomeContributorCount} contributors shared`
              : 'Private + shared income'}
          </span>
        </div>

        <div className={styles.summaryCell}>
          <span className={styles.summaryLabel}>{t.totalSpending}</span>
          <span className={`${styles.summaryValue} ${styles.summaryValueSpent} tabular-nums`}>
            {formatMoney(metrics.spent, currency)}
          </span>
          <span
            className={styles.summaryMeta}
            style={{ color: isOverBudget ? '#A75848' : undefined }}
          >
            {isOverBudget
              ? `${t.budgetExceeded} by ${formatMoney(Math.abs(metrics.budgetRemaining), currency)}`
              : isApproachingBudget
                ? t.budgetApproaching
                : `${Math.round((metrics.spent / (metrics.totalBudgetLimit || 1)) * 100)}% of budget`}
          </span>
        </div>

        <div className={styles.summaryCell}>
          <span className={styles.summaryLabel}>{t.availableToPlan}</span>
          <span className={`${styles.summaryValue} tabular-nums`}>
            {formatMoney(metrics.availableToPlan, currency)}
          </span>
          <span className={`${styles.summaryMeta} tabular-nums`}>
            {formatMoney(Math.max(0, metrics.budgetRemaining), currency)} {t.budgetRemaining}
          </span>
        </div>

        <div className={styles.summaryCell}>
          <span className={styles.summaryLabel}>{t.savingsProgress}</span>
          <span className={`${styles.summaryValue} ${styles.summaryValueSavings} tabular-nums`}>
            {formatMoney(metrics.savingsRecordedThisScope, currency)}
          </span>
          <span className={`${styles.summaryMeta} tabular-nums`}>
            {metrics.savingsProgressPct}% of {formatMoney(metrics.savingsTargetTotal, currency)}
          </span>
        </div>
      </section>

      {/* Reporting row: single-measure Cash flow + switchable Breakdown (Pie / Shared splits) */}
      <section className={styles.mainGrid}>
        <article className={shared.card}>
          <div className={styles.chartHeader}>
            <div>
              <h2 className={shared.cardTitle}>
                {viewMode === 'household' ? t.cashFlowHousehold : t.cashFlowPersonal}
              </h2>
              <p className={shared.cardSubtitle}>
                {measure === 'income' ? t.income : t.expenses} ·{' '}
                {period === 'weekly' ? t.weekly : period === 'monthly' ? t.monthly : t.yearly}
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
                    {p === 'weekly' ? t.weekly : p === 'monthly' ? t.monthly : t.yearly}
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
                  {t.income}
                </button>
                <button
                  type="button"
                  className={`${styles.segmentedBtn} ${
                    measure === 'expenses' ? styles.segmentedBtnActive : ''
                  }`}
                  onClick={() => setMeasure('expenses')}
                >
                  {t.expenses}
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
              <span>{t.fullReports}</span>
              <ArrowUpRight size={14} />
            </button>
          </div>
        </article>

        <article
          className={shared.card}
          style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}
        >
          <div>
            <div className={shared.cardHeader}>
              <div>
                <h2 className={shared.cardTitle}>
                  {breakdownTab === 'expenses' ? t.expenseBreakdown : t.sharedSplitBreakdown}
                </h2>
                <p className={`${shared.cardSubtitle} tabular-nums`}>
                  {breakdownTab === 'expenses'
                    ? `${formatMoney(metrics.spent, currency)} of ${formatMoney(
                        metrics.totalBudgetLimit,
                        currency
                      )} budgeted`
                    : `${groupSplitSummary.length} active expense groups`}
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
                  {t.expenses}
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
                  {t.sharedBalances}
                </button>
              </div>
            </div>

            {breakdownTab === 'expenses' ? (
              <CategorySpendingPie
                slices={expensePieSlices}
                totalExpenses={expensePieTotal}
                currency={currency}
                centerLabel={`Total ${t.expenses}`}
                compact
              />
            ) : (
              <div className={styles.plainList}>
                {groupSplitSummary.length === 0 ? (
                  <p style={{ fontSize: 13, color: '#56655E', padding: '12px 0' }}>
                    You are not in any expense groups yet.
                  </p>
                ) : (
                  groupSplitSummary.map((g) => (
                    <div key={g.groupId} className={styles.plainRow}>
                      <div style={{ minWidth: 0 }}>
                        <div className={styles.activityTitle}>{g.groupName}</div>
                        <div style={{ fontSize: 12, color: '#7D8B84' }}>
                          {g.currency} · {g.expenseCount} expenses
                        </div>
                      </div>
                      <span
                        className={`${
                          g.netBalance < 0
                            ? styles.splitOwe
                            : g.netBalance > 0
                              ? styles.splitOwed
                              : ''
                        } tabular-nums`}
                        style={g.netBalance === 0 ? { fontSize: 12.5, color: '#7D8B84' } : undefined}
                      >
                        {g.netBalance === 0
                          ? 'Settled'
                          : g.netBalance < 0
                            ? `You owe ${formatMoney(Math.abs(g.netBalance), g.currency)}`
                            : `Owed ${formatMoney(g.netBalance, g.currency)}`}
                      </span>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>

          <div className={styles.cardFooterLink}>
            <span className="tabular-nums" style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              {breakdownTab === 'expenses' && (isApproachingBudget || isOverBudget) && (
                <AlertTriangle size={13} color={isOverBudget ? '#A75848' : '#9C7222'} />
              )}
              {breakdownTab === 'expenses'
                ? isOverBudget
                  ? `${formatMoney(Math.abs(metrics.budgetRemaining), currency)} over budget`
                  : `${formatMoney(metrics.budgetRemaining, currency)} ${t.budgetRemaining}`
                : 'Each group tracks its own currency'}
            </span>
            <button
              type="button"
              className={shared.linkAction}
              onClick={() => onNavigate(breakdownTab === 'expenses' ? 'budgets' : 'splits')}
            >
              <span>{breakdownTab === 'expenses' ? t.adjustBudgets : t.manageSplits}</span>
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
              <h2 className={shared.cardTitle}>{t.recentActivity}</h2>
              <p className={shared.cardSubtitle}>
                {viewMode === 'household'
                  ? 'Shared household transactions only'
                  : 'Your private entries and shared contributions'}
              </p>
            </div>
            <button
              type="button"
              className={shared.linkAction}
              onClick={() => onNavigate('transactions')}
            >
              <span>{t.allActivity}</span>
              <ArrowRight size={14} />
            </button>
          </div>

          <div className={styles.plainList}>
            {recentActivity.length === 0 ? (
              <div style={{ padding: '18px 0', fontSize: 13, color: '#7D8B84' }}>
                No transactions in this view for the selected month.
              </div>
            ) : (
              recentActivity.map((tx) => {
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
                        <button
                          type="button"
                          onClick={() => isOwn && onEditTransaction(tx)}
                          style={{
                            textAlign: 'left',
                            cursor: isOwn ? 'pointer' : 'default',
                            maxWidth: '100%',
                          }}
                          title={isOwn ? 'Click to edit entry' : undefined}
                        >
                          <span className={styles.activityTitle} style={{ display: 'block' }}>
                            {tx.title}
                          </span>
                        </button>
                        <div className={styles.activityMetaRow}>
                          <span>
                            {formatLocalizedDate(tx.occurredOn, language, country)} ·{' '}
                            {isIncome && isOwn ? tx.payerName : `Paid by ${tx.payerName}`}
                          </span>
                          <button
                            type="button"
                            onClick={() => isOwn && onToggleVisibility(tx.id)}
                            disabled={!isOwn}
                            title={
                              isOwn
                                ? 'Click to switch between Private and Shared'
                                : 'Shared by household member'
                            }
                            className={
                              tx.visibility === 'shared' ? shared.badgeShared : shared.badgePersonal
                            }
                            style={{ cursor: isOwn ? 'pointer' : 'default' }}
                          >
                            {tx.visibility === 'private' && <Lock size={10} />}
                            <span>
                              {tx.visibility === 'shared' ? t.sharedBadge : t.privateBadge}
                            </span>
                          </button>
                        </div>
                      </div>
                    </div>

                    <div
                      className={`${styles.activityAmount} ${
                        isIncome ? styles.activityAmountIncome : ''
                      } tabular-nums`}
                    >
                      {formatMoney(tx.amount, currency, {
                        signed: true,
                        positive: isIncome,
                      })}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className={styles.privacyNote}>
            <EyeOff size={15} color="#56655E" style={{ flexShrink: 0, marginTop: 1 }} />
            <span>
              <strong style={{ color: '#1A2922', fontWeight: 600 }}>{t.privacyNoteStrong}</strong>{' '}
              {t.privacyNoteBody}
            </span>
          </div>
        </article>

        <article className={`${shared.card} ${styles.snapshotCard}`}>
          {activeGoal && (
            <div className={styles.snapshotSection}>
              <div className={shared.cardHeader} style={{ marginBottom: 4 }}>
                <div>
                  <h2 className={shared.cardTitle}>{t.savingsGoal}</h2>
                  <p className={shared.cardSubtitle}>
                    {activeGoal.scope === 'household' ? 'Shared household target' : 'Private goal'}
                  </p>
                </div>
                <button type="button" className={shared.linkAction} onClick={onOpenNewGoal}>
                  {t.newGoal}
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
                      Target {formatMoney(activeGoal.targetAmount, currency)} · due{' '}
                      {formatLocalizedDate(activeGoal.targetDate, language, country)}
                    </div>
                    <div className={shared.progressTrack} style={{ marginTop: 8, height: 6 }}>
                      <div
                        className={shared.progressFillOchre}
                        style={{
                          width: `${Math.min(
                            100,
                            Math.round((activeGoalRecorded / activeGoal.targetAmount) * 100)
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
                  {formatMoney(activeGoalRecorded, currency)}
                </div>
              </div>
            </div>
          )}

          <div className={styles.snapshotDivider} />

          <div className={styles.snapshotSection}>
            <div className={shared.cardHeader} style={{ marginBottom: 2 }}>
              <div>
                <h2 className={shared.cardTitle}>{t.sharedBalances}</h2>
                <p className={shared.cardSubtitle}>Your net balance per expense group</p>
              </div>
              <button
                type="button"
                className={shared.linkAction}
                onClick={() => onNavigate('splits')}
              >
                {t.openSplits}
              </button>
            </div>

            <div className={styles.plainList}>
              {groupSplitSummary.length === 0 ? (
                <div style={{ fontSize: '13px', color: '#56655E', padding: '6px 0' }}>
                  No active expense groups.
                </div>
              ) : (
                groupSplitSummary.slice(0, 2).map((grp) => (
                  <div key={grp.groupId} className={styles.plainRow}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                      <div className={styles.splitAvatar}>{grp.currency}</div>
                      <div style={{ minWidth: 0 }}>
                        <div className={styles.activityTitle}>{grp.groupName}</div>
                        <div style={{ fontSize: '11.5px', color: '#7D8B84', marginTop: 1 }}>
                          {grp.expenseCount} group expenses · {grp.currency}
                        </div>
                      </div>
                    </div>

                    <div
                      className={`${
                        grp.netBalance < 0
                          ? styles.splitOwe
                          : grp.netBalance > 0
                            ? styles.splitOwed
                            : ''
                      } tabular-nums`}
                      style={grp.netBalance === 0 ? { fontSize: 12.5, color: '#7D8B84' } : undefined}
                    >
                      {grp.netBalance === 0
                        ? 'Settled'
                        : grp.netBalance < 0
                          ? `You owe ${formatMoney(Math.abs(grp.netBalance), grp.currency)}`
                          : `You are owed ${formatMoney(grp.netBalance, grp.currency)}`}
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
