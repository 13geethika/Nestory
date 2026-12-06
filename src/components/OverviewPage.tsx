import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Home,
  Lock,
  PiggyBank,
  ShoppingBag,
  SlidersHorizontal,
  Train,
  Users,
  Utensils,
  Wallet,
} from 'lucide-react';
import { buildSplitExpensePieSlices, type PieSlice } from '../lib/categoryPie';
import { formatLocalizedDate, formatMoney } from '../lib/currency';
import { computeGroupBalances, type DerivedMetrics } from '../lib/financeSelectors';
import { getTranslations } from '../lib/i18n';
import type {
  CountryCode,
  CurrencyCode,
  ExpenseGroup,
  Household,
  LanguageCode,
  NavPage,
  OverviewWidgetConfig,
  PeriodGranularity,
  SavingsGoal,
  SpaceKind,
  Transaction,
} from '../types/finance';
import { CategorySpendingPie } from './CategorySpendingPie';
import shared from './SharedStyles.module.css';
import styles from './OverviewPage.module.css';

interface OverviewPageProps {
  space: SpaceKind;
  activeHousehold: Household | null;
  period: PeriodGranularity;
  activePeriodLabel: string;
  currency: CurrencyCode;
  country: CountryCode;
  language: LanguageCode;
  currentUserName: string;
  currentUserId: string;
  periodIncome: number;
  periodIncomeContributors: number;
  periodSpent: number;
  periodPieSlices: PieSlice[];
  periodPieTotal: number;
  metrics: DerivedMetrics;
  periodTransactions: Transaction[];
  savingsGoals: SavingsGoal[];
  expenseGroups: ExpenseGroup[];
  widgets: OverviewWidgetConfig[];
  onOpenCustomize: () => void;
  onResetWidgets: () => void;
  onNavigate: (page: NavPage) => void;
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
  period,
  activePeriodLabel,
  currency,
  country,
  language,
  currentUserName,
  currentUserId,
  periodIncome,
  periodIncomeContributors,
  periodSpent,
  periodPieSlices,
  periodPieTotal,
  metrics,
  periodTransactions,
  savingsGoals,
  expenseGroups,
  widgets,
  onOpenCustomize,
  onResetWidgets,
  onNavigate,
  onToggleVisibility,
  onEditTransaction,
}: OverviewPageProps) {
  const [householdChartMode, setHouseholdChartMode] = useState<'household' | 'splits'>('household');
  const t = getTranslations(language);

  const splitPie = useMemo(() => {
    if (space !== 'household' || !activeHousehold) {
      return { slices: [], totalExpenses: 0 };
    }
    return buildSplitExpensePieSlices(expenseGroups, activeHousehold.currency, 3);
  }, [space, activeHousehold, expenseGroups]);

  const showSplitsPie =
    space === 'household' && householdChartMode === 'splits' && splitPie.slices.length > 0;
  const activePieSlices = showSplitsPie ? splitPie.slices : periodPieSlices;
  const activePieTotal = showSplitsPie ? splitPie.totalExpenses : periodPieTotal;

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

  const latestThree = periodTransactions.slice(0, 3);
  const topTwoBudgets = metrics.categoryBudgets.slice(0, 2);
  const activeGoal = savingsGoals[0];
  const activeGoalRecorded = activeGoal
    ? activeGoal.contributions.reduce((sum, c) => sum + c.amount, 0)
    : 0;

  const moneyLeft = Math.max(0, periodIncome - periodSpent);
  const isOverBudget = period === 'monthly' && metrics.budgetRemaining < 0;
  const isApproachingBudget =
    period === 'monthly' &&
    !isOverBudget &&
    metrics.totalBudgetLimit > 0 &&
    metrics.spent / metrics.totalBudgetLimit >= 0.8;

  const enabledWidgets = widgets.filter(
    (w) => w.enabled && (space === 'household' || w.id !== 'splits_preview')
  );

  const renderWidgetCard = (id: OverviewWidgetConfig['id']) => {
    if (id === 'expense_pie') {
      return (
        <article
          key={id}
          className={shared.card}
          style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}
        >
          <div>
            <div className={shared.cardHeader} style={{ flexWrap: 'wrap', gap: 10 }}>
              <div>
                <h2 className={shared.cardTitle}>
                  {showSplitsPie
                    ? `Split expenses · ${activePeriodLabel}`
                    : `${activePeriodLabel} spending`}
                </h2>
                <p className={shared.cardSubtitle}>
                  {showSplitsPie
                    ? `Shared group expenses in ${activeHousehold?.currency ?? currency}`
                    : `Category share of ${activePeriodLabel} spending`}
                </p>
              </div>

              {space === 'household' && splitPie.slices.length > 0 && (
                <div
                  className={`${styles.segmented} ${styles.segmentedCompact}`}
                  role="group"
                  aria-label="Chart scope"
                >
                  <button
                    type="button"
                    className={`${styles.segmentedBtn} ${
                      householdChartMode === 'household' ? styles.segmentedBtnActive : ''
                    }`}
                    onClick={() => setHouseholdChartMode('household')}
                  >
                    Household expenses
                  </button>
                  <button
                    type="button"
                    className={`${styles.segmentedBtn} ${
                      householdChartMode === 'splits' ? styles.segmentedBtnActive : ''
                    }`}
                    onClick={() => setHouseholdChartMode('splits')}
                  >
                    Split expenses
                  </button>
                </div>
              )}
            </div>

            <CategorySpendingPie
              slices={activePieSlices}
              totalExpenses={activePieTotal}
              currency={currency}
              centerLabel={showSplitsPie ? 'Split total' : 'Spent'}
              measureLabel={showSplitsPie ? 'split expenses' : 'expenses'}
              compact
            />
          </div>

          <div className={styles.cardFooterLink}>
            <span>Small categories grouped under Other</span>
            <button
              type="button"
              className={shared.linkAction}
              onClick={() => onNavigate(showSplitsPie ? 'splits' : 'reports')}
            >
              <span>{showSplitsPie ? 'Open splits' : 'Full reports'}</span>
              <ArrowRight size={14} />
            </button>
          </div>
        </article>
      );
    }

    if (id === 'recent_tx') {
      return (
        <article
          key={id}
          className={shared.card}
          style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}
        >
          <div>
            <div className={shared.cardHeader}>
              <div>
                <h2 className={shared.cardTitle}>
                  {space === 'personal' ? t.recentTransactions : 'Recent shared transactions'}
                </h2>
                <p className={shared.cardSubtitle}>Latest 3 entries · {activePeriodLabel}</p>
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
              {latestThree.length === 0 ? (
                <div style={{ padding: '18px 0', fontSize: 13, color: '#7D8B84' }}>
                  No transactions recorded for {activePeriodLabel} yet.
                </div>
              ) : (
                latestThree.map((tx) => {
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
                              {formatLocalizedDate(tx.occurredOn, language, country, {
                                includeYear: period === 'yearly',
                              })}{' '}
                              · {tx.category}
                              {space === 'household' ? ` · ${tx.payerName}` : ''}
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
                                tx.visibility === 'shared'
                                  ? shared.badgeShared
                                  : shared.badgePersonal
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
          </div>

          <div className={styles.privacyNote}>
            <Lock size={14} color="#56655E" style={{ flexShrink: 0, marginTop: 2 }} />
            <span>
              <strong style={{ color: '#1A2922', fontWeight: 600 }}>{t.privacyNoteStrong}</strong>{' '}
              {t.privacyNoteBody}
            </span>
          </div>
        </article>
      );
    }

    if (id === 'budget_preview') {
      return (
        <article key={id} className={shared.card}>
          <div className={shared.cardHeader}>
            <div>
              <h2 className={shared.cardTitle}>Budget snapshot</h2>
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
              <span>Budgets</span>
              <ArrowRight size={14} />
            </button>
          </div>

          <div className={styles.budgetList}>
            {topTwoBudgets.map((b) => {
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
        </article>
      );
    }

    if (id === 'goal_preview') {
      return (
        <article key={id} className={shared.card}>
          <div className={shared.cardHeader}>
            <div>
              <h2 className={shared.cardTitle}>Savings goal</h2>
              <p className={shared.cardSubtitle}>
                {savingsGoals.length} active goal{savingsGoals.length === 1 ? '' : 's'}
              </p>
            </div>
            <button
              type="button"
              className={shared.linkAction}
              onClick={() => onNavigate('goals')}
            >
              <span>Goals</span>
              <ArrowRight size={14} />
            </button>
          </div>

          {activeGoal ? (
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
                    {formatLocalizedDate(activeGoal.targetDate, language, country, {
                      includeYear: true,
                    })}
                  </div>
                  <div className={shared.progressTrack} style={{ marginTop: 8, height: 6 }}>
                    <div
                      className={shared.progressFillForest}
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
          ) : (
            <p style={{ fontSize: 13, color: '#7D8B84' }}>No savings goals yet.</p>
          )}
        </article>
      );
    }

    if (id === 'splits_preview') {
      return (
        <article key={id} className={shared.card}>
          <div className={shared.cardHeader}>
            <div>
              <h2 className={shared.cardTitle}>Shared split balances</h2>
              <p className={shared.cardSubtitle}>Expense groups in {activeHousehold?.name}</p>
            </div>
            <button
              type="button"
              className={shared.linkAction}
              onClick={() => onNavigate('splits')}
            >
              <span>Splits</span>
              <ArrowRight size={14} />
            </button>
          </div>

          <div className={styles.plainList}>
            {groupSplitSummary.length === 0 ? (
              <p style={{ fontSize: 13, color: '#7D8B84' }}>No expense groups yet.</p>
            ) : (
              groupSplitSummary.slice(0, 2).map((grp) => (
                <div key={grp.groupId} className={styles.plainRow}>
                  <div>
                    <div className={styles.activityTitle}>{grp.groupName}</div>
                    <div style={{ fontSize: 12, color: '#7D8B84' }}>
                      {grp.expenseCount} expenses · {grp.currency}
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
        </article>
      );
    }

    return null;
  };

  const blocks: Array<{ type: 'summary' } | { type: 'cards'; ids: OverviewWidgetConfig['id'][] }> = [];
  let cardBuffer: OverviewWidgetConfig['id'][] = [];

  for (const w of enabledWidgets) {
    if (w.id === 'summary') {
      if (cardBuffer.length > 0) {
        blocks.push({ type: 'cards', ids: cardBuffer });
        cardBuffer = [];
      }
      blocks.push({ type: 'summary' });
    } else {
      cardBuffer.push(w.id);
    }
  }
  if (cardBuffer.length > 0) {
    blocks.push({ type: 'cards', ids: cardBuffer });
  }

  return (
    <div className={styles.container}>
      <div className={styles.heroRow}>
        <div>
          <h1 className={styles.heading}>
            {space === 'personal'
              ? `Personal overview · ${currentUserName}`
              : `${activeHousehold?.name ?? 'Household'} overview`}
          </h1>
          <p className={styles.subheading}>
            {space === 'personal'
              ? `Private financial snapshot for ${activePeriodLabel}.`
              : `Shared household finances for ${activePeriodLabel} (${activeHousehold?.members
                  .map((m) => m.firstName)
                  .join(', ')}).`}
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          {space === 'household' && activeHousehold && (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '6px 11px',
                borderRadius: 9,
                background: '#F7F1E2',
                border: '1px solid #E8D9B5',
                color: '#8A651D',
                fontSize: 12,
                fontWeight: 600,
              }}
            >
              <Users size={13} />
              <span>Shared household · {activeHousehold.currency}</span>
            </span>
          )}

          <button type="button" className={shared.secondaryBtn} onClick={onOpenCustomize}>
            <SlidersHorizontal size={14} />
            <span>Customize overview</span>
          </button>
        </div>
      </div>

      {blocks.length === 0 ? (
        <section className={shared.card} style={{ textAlign: 'center', padding: '32px 20px' }}>
          <p style={{ fontSize: 14, color: '#56655E', marginBottom: 12 }}>
            All overview widgets are currently hidden.
          </p>
          <button type="button" className={shared.primaryBtn} onClick={onResetWidgets}>
            Restore default overview
          </button>
        </section>
      ) : (
        blocks.map((block, idx) =>
          block.type === 'summary' ? (
            <section
              key={`summary-${idx}`}
              className={styles.summaryStrip}
              aria-label="Key figures"
            >
              <div className={styles.summaryCell}>
                <span className={styles.summaryLabel}>
                  {space === 'personal' ? t.income : t.householdIncome}
                </span>
                <span className={`${styles.summaryValue} ${styles.summaryValueSavings} tabular-nums`}>
                  {formatMoney(periodIncome, currency)}
                </span>
                <span className={styles.summaryMeta}>
                  {space === 'personal'
                    ? `Your recorded income · ${activePeriodLabel}`
                    : `${periodIncomeContributors} contributors shared · ${activePeriodLabel}`}
                </span>
              </div>

              <div className={styles.summaryCell}>
                <span className={styles.summaryLabel}>{t.spending}</span>
                <span
                  className={`${styles.summaryValue} tabular-nums`}
                  style={{
                    color: isOverBudget
                      ? '#A75848'
                      : isApproachingBudget
                        ? '#9C7222'
                        : '#1A2922',
                  }}
                >
                  {formatMoney(periodSpent, currency)}
                </span>
                <span
                  className={styles.summaryMeta}
                  style={{
                    color: isOverBudget ? '#A75848' : isApproachingBudget ? '#9C7222' : undefined,
                  }}
                >
                  {period === 'monthly'
                    ? isOverBudget
                      ? `${formatMoney(Math.abs(metrics.budgetRemaining), currency)} over budget`
                      : `${Math.round((metrics.spent / (metrics.totalBudgetLimit || 1)) * 100)}% of monthly budget`
                    : activePeriodLabel}
                </span>
              </div>

              <div className={styles.summaryCell}>
                <span className={styles.summaryLabel}>Money left after tracked spending</span>
                <span className={`${styles.summaryValue} tabular-nums`}>
                  {formatMoney(moneyLeft, currency)}
                </span>
                <span
                  className={styles.summaryMeta}
                  style={{ whiteSpace: 'normal', lineHeight: 1.35 }}
                >
                  Based on tracked transactions; not your account balance.
                </span>
              </div>
            </section>
          ) : (
            <section
              key={`cards-${idx}`}
              className={styles.mainGrid}
              style={block.ids.length === 1 ? { gridTemplateColumns: '1fr' } : undefined}
            >
              {block.ids.map((id) => renderWidgetCard(id))}
            </section>
          )
        )
      )}
    </div>
  );
}
