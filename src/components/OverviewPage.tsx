import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Lock,
  PiggyBank,
  SlidersHorizontal,
  Users,
  X,
} from 'lucide-react';
import { buildSplitExpensePieSlices, type PieSlice } from '../lib/categoryPie';
import { getIconComponent, resolveCategoryVisual } from '../lib/categoryRegistry';
import { formatLocalizedDate, formatMoney, getTodayLocalIso } from '../lib/currency';
import {
  computeGoalProgressForPeriod,
  computeGroupBalances,
  type DerivedMetrics,
} from '../lib/financeSelectors';
import { getTranslations } from '../lib/i18n';
import { formatShortDate } from '../lib/periodUtils';
import type {
  CountryCode,
  CurrencyCode,
  ExpenseGroup,
  Household,
  LanguageCode,
  NavPage,
  OverviewWidgetConfig,
  PeriodSelection,
  SavingsGoal,
  SpaceKind,
  Transaction,
  UserCategory,
} from '../types/finance';
import { CategorySpendingPie } from './CategorySpendingPie';
import { Pagination } from './Pagination';
import { PeriodControl } from './PeriodControl';
import shared from './SharedStyles.module.css';
import styles from './OverviewPage.module.css';

interface OverviewPageProps {
  space: SpaceKind;
  activeHousehold: Household | null;
  periodSelection: PeriodSelection;
  onChangePeriodSelection: (next: PeriodSelection) => void;
  availableYears: string[];
  activePeriodLabel: string;
  currency: CurrencyCode;
  country: CountryCode;
  language: LanguageCode;
  currentUserName: string;
  currentUserId: string;
  customCategories: UserCategory[];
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
  onEditTransaction: (tx: Transaction) => void;
}

function getProgressClass(tone: 'forest' | 'ochre' | 'terracotta'): string {
  if (tone === 'ochre') return shared.progressFillOchre;
  if (tone === 'terracotta') return shared.progressFillTerracotta;
  return shared.progressFillForest;
}

export function OverviewPage({
  space,
  activeHousehold,
  periodSelection,
  onChangePeriodSelection,
  availableYears,
  activePeriodLabel,
  currency,
  country,
  language,
  currentUserName,
  currentUserId,
  customCategories,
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
  onEditTransaction,
}: OverviewPageProps) {
  const [householdChartMode, setHouseholdChartMode] = useState<'household' | 'splits'>('household');
  const [selectedSliceName, setSelectedSliceName] = useState<string | null>(null);
  const [txPage, setTxPage] = useState(1);
  const t = getTranslations(language);
  const period = periodSelection.granularity;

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

  const activeSelectedSlice = useMemo(() => {
    if (showSplitsPie || !selectedSliceName) return null;
    return activePieSlices.find((s) => s.name === selectedSliceName) ?? null;
  }, [showSplitsPie, selectedSliceName, activePieSlices]);

  const periodExpensesOnly = useMemo(
    () => periodTransactions.filter((tx) => tx.kind === 'expense'),
    [periodTransactions]
  );

  const periodExpensesAndGoals = useMemo(
    () =>
      periodTransactions.filter(
        (tx) => tx.kind === 'expense' || tx.kind === 'goal_contribution'
      ),
    [periodTransactions]
  );

  const categoryFilteredTransactions = useMemo(() => {
    if (!activeSelectedSlice) return null;
    if (activeSelectedSlice.isGoalSlice) {
      return periodTransactions.filter((tx) => tx.kind === 'goal_contribution');
    }
    const matchedCategories = new Set(
      activeSelectedSlice.groupedNames && activeSelectedSlice.groupedNames.length > 0
        ? [activeSelectedSlice.name, ...activeSelectedSlice.groupedNames]
        : [activeSelectedSlice.name]
    );
    return periodExpensesOnly.filter((tx) => matchedCategories.has(tx.category));
  }, [activeSelectedSlice, periodExpensesOnly, periodTransactions]);

  const categoryTotal = useMemo(
    () =>
      categoryFilteredTransactions
        ? categoryFilteredTransactions.reduce((sum, tx) => sum + tx.amount, 0)
        : 0,
    [categoryFilteredTransactions]
  );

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

  const pageSize = 10;
  const isCategoryFiltered = categoryFilteredTransactions !== null;
  const displaySourceTransactions = isCategoryFiltered
    ? categoryFilteredTransactions
    : periodExpensesAndGoals.slice(0, 4);
  const totalTxPages = Math.max(1, Math.ceil(displaySourceTransactions.length / pageSize));
  const safeTxPage = Math.min(txPage, totalTxPages);
  const pagedTransactions = displaySourceTransactions.slice(
    (safeTxPage - 1) * pageSize,
    safeTxPage * pageSize
  );

  const topTwoBudgets = metrics.categoryBudgets.slice(0, 2);
  const todayIso = getTodayLocalIso();
  const activeGoal = savingsGoals[0];
  const activeGoalProgress = activeGoal
    ? computeGoalProgressForPeriod(activeGoal, todayIso)
    : null;

  const computedSavings = periodIncome - periodSpent;
  const isOverspent = computedSavings < 0;

  const isOverBudget = period === 'monthly' && metrics.budgetRemaining < 0;
  const isApproachingBudget =
    period === 'monthly' &&
    !isOverBudget &&
    metrics.totalBudgetLimit > 0 &&
    metrics.spent / metrics.totalBudgetLimit >= 0.8;

  const savingsSupportingText = isOverspent
    ? `Overspent · Income − expenses · ${activePeriodLabel}`
    : `Income − expenses · ${activePeriodLabel}`;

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
                    : `Money out and set aside · ${activePeriodLabel}`}
                </h2>
                <p className={shared.cardSubtitle}>
                  {showSplitsPie
                    ? `Shared group expenses in ${activeHousehold?.currency ?? currency}`
                    : `Expenses and goal savings for ${activePeriodLabel}`}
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
                    onClick={() => {
                      setHouseholdChartMode('household');
                      setSelectedSliceName(null);
                      setTxPage(1);
                    }}
                  >
                    Household expenses
                  </button>
                  <button
                    type="button"
                    className={`${styles.segmentedBtn} ${
                      householdChartMode === 'splits' ? styles.segmentedBtnActive : ''
                    }`}
                    onClick={() => {
                      setHouseholdChartMode('splits');
                      setSelectedSliceName(null);
                      setTxPage(1);
                    }}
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
              measureLabel={showSplitsPie ? 'split expenses' : 'money out and set aside'}
              compact={false}
              customCategories={customCategories}
              selectedSliceName={activeSelectedSlice?.name ?? null}
              onSelectSlice={
                showSplitsPie
                  ? undefined
                  : (slice) => {
                      setTxPage(1);
                      setSelectedSliceName((prev) => (prev === slice.name ? null : slice.name));
                    }
              }
            />
          </div>

          <div className={styles.cardFooterLink}>
            <span>
              {showSplitsPie
                ? 'Small split groups grouped under Other'
                : 'Click a slice to inspect its transactions'}
            </span>
            <button
              type="button"
              className={shared.linkAction}
              onClick={() => onNavigate(showSplitsPie ? 'splits' : 'reports')}
            >
              <span>{showSplitsPie ? 'Open splits' : 'Detailed report'}</span>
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
            <div className={shared.cardHeader} style={{ flexWrap: 'wrap', gap: 8 }}>
              <div>
                <h2
                  className={shared.cardTitle}
                  style={{ display: 'flex', alignItems: 'center', gap: 8 }}
                >
                  {activeSelectedSlice && (
                    <span
                      aria-hidden="true"
                      style={{
                        width: 10,
                        height: 10,
                        borderRadius: 3,
                        backgroundColor: activeSelectedSlice.color,
                        flexShrink: 0,
                      }}
                    />
                  )}
                  <span>
                    {activeSelectedSlice
                      ? activeSelectedSlice.isGoalSlice
                        ? 'Goals savings'
                        : `${activeSelectedSlice.name} expenses`
                      : space === 'personal'
                        ? 'Recent expenses & savings'
                        : 'Household expenses & savings'}
                  </span>
                </h2>
                <p className={`${shared.cardSubtitle} tabular-nums`}>
                  {activeSelectedSlice
                    ? `${displaySourceTransactions.length} ${
                        activeSelectedSlice.isGoalSlice
                          ? displaySourceTransactions.length === 1
                            ? 'contribution'
                            : 'contributions'
                          : displaySourceTransactions.length === 1
                            ? 'expense'
                            : 'expenses'
                      } · ${formatMoney(categoryTotal, currency)} (${activePeriodLabel})`
                    : `Latest ${Math.min(4, periodExpensesAndGoals.length)} entries · ${activePeriodLabel}`}
                </p>
              </div>

              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                {activeSelectedSlice && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedSliceName(null);
                      setTxPage(1);
                    }}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      padding: '4px 9px',
                      borderRadius: 7,
                      border: '1px solid #E7E5DE',
                      background: '#FAFAF7',
                      color: '#56655E',
                      fontSize: 12,
                      fontWeight: 600,
                    }}
                  >
                    <X size={12} />
                    <span>Show recent</span>
                  </button>
                )}

                <button
                  type="button"
                  className={shared.linkAction}
                  onClick={() => onNavigate('transactions')}
                >
                  <span>{t.allTransactions}</span>
                  <ArrowRight size={14} />
                </button>
              </div>
            </div>

            <div className={styles.plainList}>
              {pagedTransactions.length === 0 ? (
                <div style={{ padding: '18px 0', fontSize: 13, color: '#7D8B84' }}>
                  {activeSelectedSlice
                    ? `No itemized ${activeSelectedSlice.name.toLowerCase()} expenses in ${activePeriodLabel}.`
                    : `No expenses recorded for ${activePeriodLabel}.`}
                </div>
              ) : (
                pagedTransactions.map((tx) => {
                  const isGoalContribution = tx.kind === 'goal_contribution';
                  const linkedGoal =
                    isGoalContribution && tx.linkedGoalId
                      ? savingsGoals.find((g) => g.id === tx.linkedGoalId)
                      : undefined;
                  const visual = resolveCategoryVisual(tx.category, customCategories);
                  const Icon = getIconComponent(visual.icon);
                  const isOwn = tx.payerId === currentUserId;
                  return (
                    <div key={tx.id} className={styles.plainRow}>
                      <div className={styles.activityLeft}>
                        <div className={styles.activityIcon} aria-hidden="true">
                          <Icon size={15} strokeWidth={1.7} color={visual.color} />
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
                              {isGoalContribution
                                ? `Savings · ${linkedGoal?.title ?? tx.title}`
                                : tx.title}
                            </span>
                          </button>
                          <div className={styles.activityMetaRow}>
                            <span>
                              {formatShortDate(tx.occurredOn)}
                              {!isGoalContribution && activeSelectedSlice?.groupedNames?.length
                                ? ` · ${tx.category}`
                                : ''}
                              {space === 'household' ? ` · ${tx.payerName}` : ''}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div
                        className={`${styles.activityAmount} tabular-nums`}
                        style={isGoalContribution ? { color: '#2B8073' } : undefined}
                      >
                        {isGoalContribution
                          ? formatMoney(tx.amount, currency)
                          : formatMoney(tx.amount, currency, {
                              signed: true,
                              positive: false,
                            })}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <Pagination
              currentPage={safeTxPage}
              totalItems={displaySourceTransactions.length}
              onPageChange={setTxPage}
            />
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

          {activeGoal && activeGoalProgress ? (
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
                    Target {formatMoney(activeGoal.targetAmount, currency)}
                    {activeGoal.targetDate
                      ? ` · due ${formatLocalizedDate(activeGoal.targetDate, language, country, {
                          includeYear: true,
                        })}`
                      : ''}
                  </div>
                  <div className={shared.progressTrack} style={{ marginTop: 8, height: 6 }}>
                    <div
                      className={shared.progressFillForest}
                      style={{
                        width: `${activeGoalProgress.pct}%`,
                      }}
                    />
                  </div>
                </div>
              </div>

              <div
                className="tabular-nums"
                style={{ fontSize: '14px', fontWeight: 700, color: '#1A2922', flexShrink: 0 }}
              >
                {formatMoney(activeGoalProgress.savedInPeriod, currency)}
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

      {/* Single contextual Period control for Overview */}
      <div>
        <PeriodControl
          value={periodSelection}
          onChange={(next) => {
            setSelectedSliceName(null);
            setTxPage(1);
            onChangePeriodSelection(next);
          }}
          availableYears={availableYears}
          allowDaily
        />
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
                <span className={styles.summaryLabel}>Income</span>
                <span className={`${styles.summaryValue} ${styles.summaryValueSavings} tabular-nums`}>
                  {formatMoney(periodIncome, currency)}
                </span>
                <span className={styles.summaryMeta}>
                  {space === 'personal'
                    ? `Recorded income · ${activePeriodLabel}`
                    : `${periodIncomeContributors} contributors · ${activePeriodLabel}`}
                </span>
              </div>

              <div className={styles.summaryCell}>
                <span className={styles.summaryLabel}>Expenses</span>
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
                      ? `${activePeriodLabel} · ${formatMoney(Math.abs(metrics.budgetRemaining), currency)} over`
                      : `${activePeriodLabel} · ${Math.round((metrics.spent / (metrics.totalBudgetLimit || 1)) * 100)}% of budget`
                    : activePeriodLabel}
                </span>
              </div>

              <div className={styles.summaryCell}>
                <span className={styles.summaryLabel}>Savings</span>
                <span
                  className="tabular-nums"
                  style={{
                    fontSize: 18,
                    fontWeight: 700,
                    letterSpacing: '-0.02em',
                    lineHeight: 1.25,
                    color: isOverspent ? '#A75848' : '#1F5744',
                  }}
                >
                  {isOverspent
                    ? `-${formatMoney(Math.abs(computedSavings), currency)}`
                    : formatMoney(computedSavings, currency)}
                </span>
                <span
                  className={styles.summaryMeta}
                  style={{ color: isOverspent ? '#A75848' : undefined }}
                >
                  {savingsSupportingText}
                </span>
              </div>
            </section>
          ) : (
            <section
              key={`cards-${idx}`}
              className={`${styles.mainGrid} ${
                block.ids.length === 2 && block.ids[0] === 'expense_pie'
                  ? styles.mainGridPieWide
                  : block.ids.length === 2 && block.ids[1] === 'expense_pie'
                    ? styles.mainGridPieWideRight
                    : ''
              }`}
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
