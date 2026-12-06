import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Home,
  Lock,
  PiggyBank,
  ShoppingBag,
  Train,
  Users,
  Utensils,
  Wallet,
} from 'lucide-react';
import { formatLocalizedDate, formatMoney } from '../lib/currency';
import { computeGroupBalances, type DerivedMetrics } from '../lib/financeSelectors';
import { getTranslations } from '../lib/i18n';
import type {
  CashFlowMeasure,
  CashFlowPoint,
  CountryCode,
  CurrencyCode,
  ExpenseGroup,
  Household,
  LanguageCode,
  NavPage,
  PeriodGranularity,
  SavingsGoal,
  SpaceKind,
  Transaction,
} from '../types/finance';
import { CashFlowChart } from './CashFlowChart';
import shared from './SharedStyles.module.css';
import styles from './OverviewPage.module.css';

interface OverviewPageProps {
  space: SpaceKind;
  activeHousehold: Household | null;
  households: Household[];
  onSwitchToHousehold: (householdId: string) => void;
  onOpenCreateOrJoinHousehold: () => void;
  period: PeriodGranularity;
  onChangePeriod: (period: PeriodGranularity) => void;
  currency: CurrencyCode;
  country: CountryCode;
  language: LanguageCode;
  currentUserName: string;
  currentUserId: string;
  metrics: DerivedMetrics;
  cashFlow: CashFlowPoint[];
  visibleTransactions: Transaction[];
  savingsGoals: SavingsGoal[];
  expenseGroups: ExpenseGroup[];
  onNavigate: (page: NavPage) => void;
  onOpenNewGoal: () => void;
  onToggleVisibility: (txId: string) => void;
  onEditTransaction: (tx: Transaction) => void;
}

function getCategoryIcon(category: string) {
  const lower = category.toLowerCase();
  if (lower.includes('grocer')) return ShoppingBag;
  if (lower.includes('home') || lower.includes('bill') || lower.includes('hous')) return Home;
  if (lower.includes('transport') || lower.includes('transit')) return Train;
  if (lower.includes('eat') || lower.includes('coffee') || lower.includes('din')) return Utensils;
  return Wallet;
}

function getProgressClass(tone: 'forest' | 'ochre' | 'terracotta'): string {
  if (tone === 'ochre') return shared.progressFillOchre;
  if (tone === 'terracotta') return shared.progressFillTerracotta;
  return shared.progressFillForest;
}

export function OverviewPage({
  space,
  activeHousehold,
  households,
  onSwitchToHousehold,
  onOpenCreateOrJoinHousehold,
  period,
  onChangePeriod,
  currency,
  country,
  language,
  currentUserName,
  currentUserId,
  metrics,
  cashFlow,
  visibleTransactions,
  savingsGoals,
  expenseGroups,
  onNavigate,
  onOpenNewGoal,
  onToggleVisibility,
  onEditTransaction,
}: OverviewPageProps) {
  const [measure, setMeasure] = useState<CashFlowMeasure>('expenses');
  const t = getTranslations(language);

  const groupSplitSummary = useMemo(() => {
    if (space !== 'household' || !activeHousehold) return [];
    return expenseGroups
      .filter((g) => g.householdId === activeHousehold.id)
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
  }, [space, activeHousehold, expenseGroups, currentUserId]);

  const activeGoal = savingsGoals[0];
  const activeGoalRecorded = activeGoal
    ? activeGoal.contributions.reduce((sum, c) => sum + c.amount, 0)
    : 0;

  const topBudgets = metrics.categoryBudgets.slice(0, 4);
  const recentActivity = visibleTransactions.slice(0, 5);
  const isOverBudget = metrics.budgetRemaining < 0;
  const isApproachingBudget =
    !isOverBudget && metrics.totalBudgetLimit > 0 && metrics.spent / metrics.totalBudgetLimit >= 0.85;

  return (
    <div className={styles.container}>
      {/* Clear space heading — never mixes Personal and Household on the same page */}
      <div className={styles.heroRow}>
        <div>
          <h1 className={styles.heading}>
            {space === 'personal'
              ? `Personal overview · ${currentUserName}`
              : `${activeHousehold?.name ?? 'Household'} overview`}
          </h1>
          <p className={styles.subheading}>
            {space === 'personal'
              ? 'Your private income, spending, budgets, and savings goals.'
              : `Shared household finances visible to ${activeHousehold?.members
                  .map((m) => m.firstName)
                  .join(', ')}.`}
          </p>
        </div>

        {space === 'household' && activeHousehold && (
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 7,
              padding: '7px 12px',
              borderRadius: 10,
              background: '#F7F1E2',
              border: '1px solid #E8D9B5',
              color: '#8A651D',
              fontSize: 12.5,
              fontWeight: 600,
            }}
          >
            <Users size={14} />
            <span>
              Viewing shared household · {activeHousehold.members.length} members ·{' '}
              {activeHousehold.currency}
            </span>
          </span>
        )}
      </div>

      {/* Unified 4-figure summary strip */}
      <section className={styles.summaryStrip} aria-label="Summary figures">
        <div className={styles.summaryCell}>
          <span className={styles.summaryLabel}>
            {space === 'personal' ? t.personalIncome : t.householdIncome}
          </span>
          <span className={`${styles.summaryValue} tabular-nums`}>
            {formatMoney(metrics.income, currency)}
          </span>
          <span className={styles.summaryMeta}>
            {space === 'personal'
              ? 'Your recorded income'
              : `${metrics.incomeContributorCount} contributors shared`}
          </span>
        </div>

        <div className={styles.summaryCell}>
          <span className={styles.summaryLabel}>{t.spending}</span>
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
                : `${Math.round((metrics.spent / (metrics.totalBudgetLimit || 1)) * 100)}% of monthly budget`}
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

      {/* Middle row: ONE main trend chart + concise Budget progress */}
      <section className={styles.mainGrid}>
        <article className={shared.card}>
          <div className={styles.chartHeader}>
            <div>
              <h2 className={shared.cardTitle}>
                {measure === 'income' ? `${t.income} trend` : `${t.expenses} trend`}
              </h2>
              <p className={shared.cardSubtitle}>
                {space === 'personal' ? 'Private personal cash flow' : 'Shared household cash flow'}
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
                aria-label="Trend measure"
              >
                <button
                  type="button"
                  className={`${styles.segmentedBtn} ${
                    measure === 'expenses' ? styles.segmentedBtnActive : ''
                  }`}
                  onClick={() => setMeasure('expenses')}
                >
                  {t.expenses}
                </button>
                <button
                  type="button"
                  className={`${styles.segmentedBtn} ${
                    measure === 'income' ? styles.segmentedBtnActive : ''
                  }`}
                  onClick={() => setMeasure('income')}
                >
                  {t.income}
                </button>
              </div>
            </div>
          </div>

          <CashFlowChart data={cashFlow} currency={currency} measure={measure} height={215} />

          <div className={styles.cardFooterLink}>
            <span>One measure shown at a time for clarity</span>
            <button
              type="button"
              className={shared.linkAction}
              onClick={() => onNavigate('reports')}
            >
              <span>Category reports</span>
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
                  {space === 'personal' ? 'Personal budgets' : 'Household budgets'}
                </h2>
                <p className={`${shared.cardSubtitle} tabular-nums`}>
                  {formatMoney(metrics.spent, currency)} of{' '}
                  {formatMoney(metrics.totalBudgetLimit, currency)} planned
                </p>
              </div>
              <button
                type="button"
                className={shared.linkAction}
                onClick={() => onNavigate('budgets')}
              >
                Manage
              </button>
            </div>

            <div className={styles.budgetList}>
              {topBudgets.map((b) => {
                const pct = Math.min(100, Math.round((b.spentCad / (b.limitCad || 1)) * 100));
                return (
                  <div key={b.id} className={styles.budgetItem}>
                    <div className={styles.budgetHeader}>
                      <span className={styles.budgetName}>{b.category}</span>
                      <span className={`${styles.budgetRatio} tabular-nums`}>
                        {formatMoney(b.spentCad, currency)} /{' '}
                        {formatMoney(b.limitCad, currency, { bareNumber: true })}
                      </span>
                    </div>
                    <div className={shared.progressTrack}>
                      <div className={getProgressClass(b.tone)} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className={styles.cardFooterLink}>
            <span
              className="tabular-nums"
              style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
            >
              {(isApproachingBudget || isOverBudget) && (
                <AlertTriangle size={13} color={isOverBudget ? '#A75848' : '#9C7222'} />
              )}
              {isOverBudget
                ? `${formatMoney(Math.abs(metrics.budgetRemaining), currency)} over budget`
                : `${formatMoney(metrics.budgetRemaining, currency)} ${t.budgetRemaining}`}
            </span>
            <button
              type="button"
              className={shared.linkAction}
              onClick={() => onNavigate('budgets')}
            >
              <span>All budgets</span>
              <ArrowRight size={14} />
            </button>
          </div>
        </article>
      </section>

      {/* Bottom row: Recent Transactions + Savings Goal & Space/Splits Context */}
      <section className={styles.mainGrid}>
        <article className={shared.card}>
          <div className={shared.cardHeader}>
            <div>
              <h2 className={shared.cardTitle}>
                {space === 'personal' ? t.recentTransactions : 'Recent shared transactions'}
              </h2>
              <p className={shared.cardSubtitle}>
                {space === 'personal'
                  ? 'Your Personal entries and any entries you chose to share'
                  : 'Entries explicitly shared with this household'}
              </p>
            </div>
            <button
              type="button"
              className={shared.linkAction}
              onClick={() => onNavigate('transactions')}
            >
              <span>{t.allTransactions}</span>
              <ArrowRight size={14} />
            </button>
          </div>

          <div className={styles.plainList}>
            {recentActivity.length === 0 ? (
              <div style={{ padding: '18px 0', fontSize: 13, color: '#7D8B84' }}>
                No transactions recorded for this month yet.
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
                            {formatLocalizedDate(tx.occurredOn, language, country)} · {tx.category}
                            {space === 'household' ? ` · Paid by ${tx.payerName}` : ''}
                          </span>
                          <button
                            type="button"
                            onClick={() => isOwn && onToggleVisibility(tx.id)}
                            disabled={!isOwn}
                            title={
                              isOwn
                                ? 'Click to change Personal / Shared visibility'
                                : 'Shared by household member'
                            }
                            className={
                              tx.visibility === 'shared' ? shared.badgeShared : shared.badgePersonal
                            }
                            style={{ cursor: isOwn ? 'pointer' : 'default' }}
                          >
                            {tx.visibility === 'personal' && <Lock size={10} />}
                            <span>
                              {tx.visibility === 'shared' ? t.sharedBadge : t.personalBadge}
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
            <Lock size={14} color="#56655E" style={{ flexShrink: 0, marginTop: 2 }} />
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
                  <h2 className={shared.cardTitle}>
                    {space === 'personal' ? 'Personal savings goal' : 'Household savings goal'}
                  </h2>
                  <p className={shared.cardSubtitle}>
                    {savingsGoals.length} active goal{savingsGoals.length === 1 ? '' : 's'}
                  </p>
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

          {space === 'personal' ? (
            <div className={styles.snapshotSection}>
              <div className={shared.cardHeader} style={{ marginBottom: 2 }}>
                <div>
                  <h2 className={shared.cardTitle}>Optional household space</h2>
                  <p className={shared.cardSubtitle}>
                    Separate from your personal finances
                  </p>
                </div>
              </div>

              {households.length > 0 ? (
                <div className={styles.plainList}>
                  {households.map((hh) => (
                    <div key={hh.id} className={styles.plainRow}>
                      <div>
                        <div className={styles.activityTitle}>{hh.name}</div>
                        <div style={{ fontSize: 12, color: '#7D8B84' }}>
                          {hh.members.length} members · {hh.currency}
                        </div>
                      </div>
                      <button
                        type="button"
                        className={shared.secondaryBtn}
                        onClick={() => onSwitchToHousehold(hh.id)}
                      >
                        Open space
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <p style={{ fontSize: 12.5, color: '#56655E' }}>
                  You are managing finances privately. Create or join a household anytime to track
                  shared bills together.
                </p>
              )}

              <div>
                <button
                  type="button"
                  className={shared.linkAction}
                  style={{ paddingLeft: 0, color: '#1F5744' }}
                  onClick={onOpenCreateOrJoinHousehold}
                >
                  <span>{t.createOrJoinHousehold}</span>
                  <ArrowRight size={14} />
                </button>
              </div>
            </div>
          ) : (
            <div className={styles.snapshotSection}>
              <div className={shared.cardHeader} style={{ marginBottom: 2 }}>
                <div>
                  <h2 className={shared.cardTitle}>Group split balances</h2>
                  <p className={shared.cardSubtitle}>Separate trip &amp; shared expense groups</p>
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
                {groupSplitSummary.length === 0 ? (
                  <div style={{ fontSize: '13px', color: '#56655E', padding: '6px 0' }}>
                    No expense groups yet in this household.
                  </div>
                ) : (
                  groupSplitSummary.slice(0, 2).map((grp) => (
                    <div key={grp.groupId} className={styles.plainRow}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                        <div className={styles.splitAvatar}>{grp.currency}</div>
                        <div style={{ minWidth: 0 }}>
                          <div className={styles.activityTitle}>{grp.groupName}</div>
                          <div style={{ fontSize: '11.5px', color: '#7D8B84', marginTop: 1 }}>
                            {grp.expenseCount} expenses · {grp.currency}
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
                        style={
                          grp.netBalance === 0 ? { fontSize: 12.5, color: '#7D8B84' } : undefined
                        }
                      >
                        {grp.netBalance === 0
                          ? 'Settled'
                          : grp.netBalance < 0
                            ? `You owe ${formatMoney(Math.abs(grp.netBalance), grp.currency)}`
                            : `Owed ${formatMoney(grp.netBalance, grp.currency)}`}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </article>
      </section>
    </div>
  );
}
