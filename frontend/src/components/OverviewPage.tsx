import { useMemo, useState } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  PiggyBank,
  SlidersHorizontal,
  Users,
  X,
} from 'lucide-react';
import type { PieSlice } from '../lib/categoryPie';
import { getIconComponent, resolveCategoryVisual } from '../lib/categoryRegistry';
import { formatLocalizedDate, formatMoney, getTodayLocalIso } from '../lib/currency';
import {
  computeGoalProgressForPeriod,
  computeSavingsSparklineData,
  type DerivedMetrics,
} from '../lib/financeSelectors';
import { getTranslations } from '../lib/i18n';
import { formatShortDate } from '../lib/periodUtils';
import type {
  CountryCode,
  CurrencyCode,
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
  isDark?: boolean;
  periodIncome: number;
  periodIncomeContributors: number;
  periodSpent: number;
  periodPieSlices: PieSlice[];
  periodPieTotal: number;
  metrics: DerivedMetrics;
  periodTransactions: Transaction[];
  scopedTransactions: Transaction[];
  savingsGoals: SavingsGoal[];
  widgets: OverviewWidgetConfig[];
  onOpenCustomize: () => void;
  onResetWidgets: () => void;
  onNavigate: (page: NavPage) => void;
  onOpenAllExpenses?: () => void;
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
  isDark = false,
  periodIncome,
  periodIncomeContributors,
  periodSpent,
  periodPieSlices,
  periodPieTotal,
  metrics,
  periodTransactions,
  scopedTransactions,
  savingsGoals,
  widgets,
  onOpenCustomize,
  onResetWidgets,
  onNavigate,
  onOpenAllExpenses,
  onEditTransaction,
}: OverviewPageProps) {
  const [selectedSliceName, setSelectedSliceName] = useState<string | null>(null);
  const [goalIndex, setGoalIndex] = useState<number>(0);
  const t = getTranslations(language);
  const period = periodSelection.granularity;

  const activeSelectedSlice = useMemo(() => {
    if (!selectedSliceName) return null;
    return periodPieSlices.find((s) => s.name === selectedSliceName) ?? null;
  }, [selectedSliceName, periodPieSlices]);

  const periodExpensesOnly = useMemo(
    () => periodTransactions.filter((tx) => tx.kind === 'expense'),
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

  const topTwoBudgets = metrics.categoryBudgets.slice(0, 2);
  const todayIso = getTodayLocalIso();
  const safeGoalIndex = savingsGoals.length > 0 ? Math.min(goalIndex, savingsGoals.length - 1) : 0;
  const activeGoal = savingsGoals[safeGoalIndex];
  const activeGoalProgress = activeGoal
    ? computeGoalProgressForPeriod(activeGoal, todayIso)
    : null;

  const isCategoryFiltered = categoryFilteredTransactions !== null;
  const displaySourceTransactions = isCategoryFiltered
    ? categoryFilteredTransactions
    : periodExpensesOnly.slice(0, 3);
  const pagedTransactions = displaySourceTransactions;

  const computedSavings = periodIncome - periodSpent;
  const isOverspent = computedSavings < 0;

  const isOverBudget = period === 'monthly' && metrics.budgetRemaining < 0;
  const isApproachingBudget =
    period === 'monthly' &&
    !isOverBudget &&
    metrics.totalBudgetLimit > 0 &&
    metrics.spent / metrics.totalBudgetLimit >= 0.8;

  const savingsSparkline = useMemo(
    () =>
      computeSavingsSparklineData({
        scopedTransactions,
        periodSelection,
      }),
    [scopedTransactions, periodSelection]
  );

  const formatRateCompact = (rate: number): string => {
    const rounded = Math.round(rate * 10) / 10;
    if (Math.abs(rounded) < 0.05) return '0';
    return Math.abs(rounded - Math.round(rounded)) < 0.05
      ? Math.round(rounded).toString()
      : rounded.toFixed(1);
  };

  const formatPercentagePoints = (diff: number): string => {
    const rounded = Math.round(diff * 10) / 10;
    if (Math.abs(rounded) < 0.05) return '0 percentage points';
    if (Math.abs(rounded - Math.round(rounded)) < 0.05) {
      const whole = Math.round(rounded);
      const unit = Math.abs(whole) === 1 ? 'percentage point' : 'percentage points';
      return `${whole > 0 ? '+' : ''}${whole} ${unit}`;
    }
    return `${rounded > 0 ? '+' : ''}${rounded.toFixed(1)} percentage points`;
  };

  const savingsSupportingText =
    savingsSparkline.rateDiffPoints !== null
      ? `${isOverspent ? 'Overspent · ' : ''}${formatPercentagePoints(savingsSparkline.rateDiffPoints)} vs previous ${savingsSparkline.comparisonPeriodWord}`
      : `${isOverspent ? 'Overspent · ' : ''}No previous-period comparison`;

  const enabledWidgets = widgets.filter((w) => w.enabled && w.id !== 'splits_preview');

  const renderWidgetCard = (
    id: OverviewWidgetConfig['id'],
    cardStyle?: React.CSSProperties
  ) => {
    if (id === 'expense_pie') {
      return (
        <article key={id} className={shared.card} style={cardStyle}>
          <div className={shared.cardHeader} style={{ flexWrap: 'wrap', gap: 10 }}>
            <div>
              <h2 className={shared.cardTitle}>Category breakdown · {activePeriodLabel}</h2>
              <p className={shared.cardSubtitle}>Expenses and goals for {activePeriodLabel}</p>
            </div>

            <button
              type="button"
              className={shared.linkAction}
              onClick={() => onNavigate('reports')}
            >
              <span>Detailed report</span>
              <ArrowRight size={14} />
            </button>
          </div>

          <CategorySpendingPie
            slices={periodPieSlices}
            totalExpenses={periodPieTotal}
            currency={currency}
            measureLabel="expenses and goals"
            compact={false}
            legendPageSize={5}
            customCategories={customCategories}
            isDark={isDark}
            selectedSliceName={activeSelectedSlice?.name ?? null}
            onSelectSlice={(slice) => {
              setSelectedSliceName((prev) => (prev === slice.name ? null : slice.name));
            }}
          />
        </article>
      );
    }

    if (id === 'recent_tx') {
      return (
        <article key={id} className={shared.card} style={cardStyle}>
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
                      ? 'Goals'
                      : `${activeSelectedSlice.name} expenses`
                    : space === 'personal'
                      ? 'Recent expenses'
                      : 'Household expenses'}
                </span>
              </h2>
              {activeSelectedSlice && (
                <p className={`${shared.cardSubtitle} tabular-nums`}>
                  {`${displaySourceTransactions.length} ${
                    activeSelectedSlice.isGoalSlice
                      ? displaySourceTransactions.length === 1
                        ? 'contribution'
                        : 'contributions'
                      : displaySourceTransactions.length === 1
                        ? 'expense'
                        : 'expenses'
                  } · ${formatMoney(categoryTotal, currency)} (${activePeriodLabel})`}
                </p>
              )}
            </div>

            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              {activeSelectedSlice && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedSliceName(null);
                  }}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    padding: '4px 9px',
                    borderRadius: 7,
                    border: '1px solid var(--border-subtle)',
                    background: 'var(--bg-field)',
                    color: 'var(--text-secondary)',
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
                onClick={() => {
                  if (onOpenAllExpenses) {
                    onOpenAllExpenses();
                  } else {
                    onNavigate('transactions');
                  }
                }}
              >
                <span>{t.allTransactions}</span>
                <ArrowRight size={14} />
              </button>
            </div>
          </div>

          <div className={styles.plainList}>
            {pagedTransactions.length === 0 ? (
              <div style={{ padding: '18px 0', fontSize: 13, color: 'var(--text-muted)' }}>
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
                const visual = resolveCategoryVisual(tx.category, customCategories, isDark);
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
                              ? `Goals · ${linkedGoal?.title ?? tx.title}`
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
                      style={isGoalContribution ? { color: 'var(--accent-teal)' } : undefined}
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
      const totalGoalsSaved = savingsGoals.reduce(
        (sum, g) => sum + g.contributions.reduce((s, c) => s + c.amount, 0),
        0
      );
      return (
        <article key={id} className={shared.card} style={cardStyle}>
          <div className={shared.cardHeader}>
            <div>
              <h2 className={shared.cardTitle}>Goals</h2>
              <p className={`${shared.cardSubtitle} tabular-nums`}>
                {savingsGoals.length === 0
                  ? 'No active goals yet'
                  : `${formatMoney(totalGoalsSaved, currency)} saved · ${savingsGoals.length} goal${savingsGoals.length === 1 ? '' : 's'}`}
              </p>
            </div>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              {savingsGoals.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Previous goal"
                    disabled={safeGoalIndex <= 0}
                    onClick={() => setGoalIndex((i) => Math.max(0, i - 1))}
                    style={{
                      width: 26,
                      height: 26,
                      borderRadius: 7,
                      border: '1px solid var(--border-subtle)',
                      background: 'var(--bg-field)',
                      color: safeGoalIndex <= 0 ? 'var(--text-disabled)' : 'var(--text-secondary)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <ChevronLeft size={14} />
                  </button>
                  <button
                    type="button"
                    aria-label="Next goal"
                    disabled={safeGoalIndex >= savingsGoals.length - 1}
                    onClick={() => setGoalIndex((i) => Math.min(savingsGoals.length - 1, i + 1))}
                    style={{
                      width: 26,
                      height: 26,
                      borderRadius: 7,
                      border: '1px solid var(--border-subtle)',
                      background: 'var(--bg-field)',
                      color:
                        safeGoalIndex >= savingsGoals.length - 1
                          ? 'var(--text-disabled)'
                          : 'var(--text-secondary)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <ChevronRight size={14} />
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => onNavigate('goals')}
                aria-label="View all goals"
                title="View all goals"
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 8,
                  border: '1px solid var(--border-subtle)',
                  background: 'var(--bg-field)',
                  color: 'var(--accent-forest)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <ArrowRight size={15} />
              </button>
            </div>
          </div>

          {activeGoal && activeGoalProgress ? (
            <div className={styles.goalPlayerStage}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: 1 }}>
                  <div
                    className={styles.goalIcon}
                    style={{
                      background: 'var(--bg-surface)',
                      color: 'var(--accent-forest)',
                      border: '1px solid var(--accent-forest-border)',
                    }}
                  >
                    <PiggyBank size={16} strokeWidth={1.8} />
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      <span
                        style={{
                          fontSize: '14px',
                          fontWeight: 700,
                          color: 'var(--text-primary)',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {activeGoal.title}
                      </span>
                      {activeGoal.scope === 'household' && (
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 3,
                            padding: '1px 6px',
                            borderRadius: 999,
                            background: 'var(--bg-surface)',
                            color: 'var(--accent-ochre-deep)',
                            border: '1px solid var(--accent-ochre-border)',
                            fontSize: 10.5,
                            fontWeight: 600,
                          }}
                        >
                          <Users size={10} />
                          Shared
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)', marginTop: 1 }}>
                      {activeGoalProgress.isReached
                        ? 'Target reached'
                        : `${formatMoney(activeGoalProgress.remaining, currency)} left to target`}
                      {activeGoal.targetDate
                        ? ` · Due ${formatLocalizedDate(activeGoal.targetDate, language, country, {
                            includeYear: true,
                          })}`
                        : ''}
                    </div>
                  </div>
                </div>

                <span
                  className="tabular-nums"
                  style={{
                    padding: '4px 9px',
                    borderRadius: 999,
                    fontSize: 11.5,
                    fontWeight: 700,
                    background: 'var(--bg-surface)',
                    border: '1px solid var(--accent-forest-border)',
                    color: 'var(--accent-forest)',
                    flexShrink: 0,
                  }}
                >
                  {activeGoalProgress.pct}%
                </span>
              </div>

              <div>
                <div className={styles.goalTrackWrap}>
                  <div
                    className={styles.goalTrackFill}
                    style={{ width: `${activeGoalProgress.pct}%` }}
                  >
                    {activeGoalProgress.pct > 0 && <span className={styles.goalTrackThumb} />}
                  </div>
                </div>

                <div
                  className="tabular-nums"
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginTop: 7,
                    fontSize: 11.5,
                    fontWeight: 600,
                    color: 'var(--text-secondary)',
                  }}
                >
                  <span>{formatMoney(activeGoalProgress.savedInPeriod, currency)}</span>
                  <span>{formatMoney(activeGoal.targetAmount, currency)}</span>
                </div>
              </div>
            </div>
          ) : (
            <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>No goals yet.</p>
          )}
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
              ? `Welcome back, ${currentUserName}`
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

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          {space === 'household' && activeHousehold && (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '6px 11px',
                borderRadius: 9,
                background: 'var(--accent-ochre-soft)',
                border: '1px solid var(--accent-ochre-border)',
                color: 'var(--accent-ochre-deep)',
                fontSize: 12,
                fontWeight: 600,
              }}
            >
              <Users size={13} />
              <span>Shared household · {activeHousehold.currency}</span>
            </span>
          )}

          <PeriodControl
            value={periodSelection}
            onChange={(next) => {
              setSelectedSliceName(null);
              onChangePeriodSelection(next);
            }}
            availableYears={availableYears}
            allowDaily
            variant="dropdown"
          />

          <button
            type="button"
            className={shared.secondaryBtn}
            onClick={onOpenCustomize}
            aria-label="Customize overview"
            title="Customize overview"
            style={{ padding: '7px 10px' }}
          >
            <SlidersHorizontal size={15} />
          </button>
        </div>
      </div>

      {blocks.length === 0 ? (
        <section className={shared.card} style={{ textAlign: 'center', padding: '32px 20px' }}>
          <p style={{ fontSize: 14, color: 'var(--text-secondary)', marginBottom: 12 }}>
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
                      ? 'var(--accent-terracotta)'
                      : isApproachingBudget
                        ? 'var(--accent-ochre-deep)'
                        : 'var(--text-primary)',
                  }}
                >
                  {formatMoney(periodSpent, currency)}
                </span>
                <span
                  className={styles.summaryMeta}
                  style={{
                    color: isOverBudget
                      ? 'var(--accent-terracotta)'
                      : isApproachingBudget
                        ? 'var(--accent-ochre-deep)'
                        : undefined,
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
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                  <span className={styles.summaryLabel}>Savings</span>
                  {savingsSparkline.curSavingsRate !== null && (
                    <span
                      className="tabular-nums"
                      title="Savings rate = (income − expenses) ÷ income × 100"
                      style={{
                        padding: '1.5px 7px',
                        borderRadius: 999,
                        fontSize: 11,
                        fontWeight: 700,
                        background:
                          savingsSparkline.curSavingsRate < 0
                            ? 'var(--accent-terracotta-soft)'
                            : 'var(--accent-forest-soft)',
                        color:
                          savingsSparkline.curSavingsRate < 0
                            ? 'var(--accent-terracotta)'
                            : 'var(--accent-forest)',
                        border:
                          savingsSparkline.curSavingsRate < 0
                            ? '1px solid var(--accent-terracotta-border)'
                            : '1px solid var(--accent-forest-border)',
                      }}
                    >
                      {formatRateCompact(savingsSparkline.curSavingsRate)}%
                    </span>
                  )}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <span
                    className="tabular-nums"
                    style={{
                      fontSize: 18,
                      fontWeight: 700,
                      letterSpacing: '-0.02em',
                      lineHeight: 1.25,
                      color: isOverspent ? 'var(--accent-terracotta)' : 'var(--accent-forest)',
                    }}
                  >
                    {isOverspent
                      ? `-${formatMoney(Math.abs(computedSavings), currency)}`
                      : formatMoney(computedSavings, currency)}
                  </span>

                  {(() => {
                    const pts = savingsSparkline.points;
                    const width = 34;
                    const height = 16;
                    const padLeft = 2;
                    const padRight = 3.5;
                    const padY = 3.5;
                    const minVal = Math.min(...pts);
                    const maxVal = Math.max(...pts);
                    const span = maxVal - minVal;

                    const xy = pts.map((v, idx) => {
                      const x =
                        padLeft +
                        (idx / Math.max(1, pts.length - 1)) * (width - padLeft - padRight);
                      const y =
                        span === 0
                          ? height / 2
                          : height - padY - ((v - minVal) / span) * (height - padY * 2);
                      return { x, y };
                    });

                    const tip = xy[xy.length - 1] ?? { x: width - padRight, y: height / 2 };
                    const prev = xy[xy.length - 2] ?? { x: padLeft, y: height / 2 };
                    const rawDx = tip.x - prev.x;
                    const rawDy = tip.y - prev.y;
                    const segLen = Math.hypot(rawDx, rawDy) || 1;
                    const ux = rawDx / segLen;
                    const uy = rawDy / segLen;
                    const nx = -uy;
                    const ny = ux;

                    const shaftEnd = {
                      x: tip.x - ux * 2.2,
                      y: tip.y - uy * 2.2,
                    };
                    const base = {
                      x: tip.x - ux * 3.9,
                      y: tip.y - uy * 3.9,
                    };
                    const wing1 = { x: base.x + nx * 2.4, y: base.y + ny * 2.4 };
                    const wing2 = { x: base.x - nx * 2.4, y: base.y - ny * 2.4 };

                    const lineCoords = [...xy.slice(0, -1), shaftEnd].map(
                      (p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`
                    );
                    const arrowPoints = [tip, wing1, wing2]
                      .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
                      .join(' ');
                    const strokeColor =
                      savingsSparkline.trend === 'down'
                        ? 'var(--accent-terracotta)'
                        : 'var(--accent-forest)';

                    return (
                      <svg
                        width={width}
                        height={height}
                        viewBox={`0 0 ${width} ${height}`}
                        aria-hidden="true"
                        style={{ flexShrink: 0, overflow: 'visible' }}
                      >
                        <polyline
                          fill="none"
                          stroke={strokeColor}
                          strokeWidth="1.9"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          points={lineCoords.join(' ')}
                        />
                        <polygon
                          points={arrowPoints}
                          fill={strokeColor}
                          stroke={strokeColor}
                          strokeWidth="0.8"
                          strokeLinejoin="round"
                        />
                      </svg>
                    );
                  })()}
                </div>
                <span
                  className={styles.summaryMeta}
                  style={{
                    color: isOverspent ? 'var(--accent-terracotta)' : undefined,
                    whiteSpace: 'normal',
                    lineHeight: 1.35,
                  }}
                >
                  {savingsSupportingText}
                </span>
              </div>
            </section>
          ) : block.ids.includes('expense_pie') &&
            block.ids.includes('goal_preview') &&
            block.ids.includes('recent_tx') ? (
            <div key={`cards-${idx}`} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <section
                className={`${styles.mainGrid} ${
                  block.ids.indexOf('expense_pie') >
                  Math.min(block.ids.indexOf('goal_preview'), block.ids.indexOf('recent_tx'))
                    ? styles.mainGridPieWideRight
                    : styles.mainGridPieWide
                }`}
                style={{ alignItems: 'stretch' }}
              >
                {block.ids.indexOf('expense_pie') <=
                Math.min(block.ids.indexOf('goal_preview'), block.ids.indexOf('recent_tx')) ? (
                  <>
                    {renderWidgetCard('expense_pie', { height: '100%' })}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 16, height: '100%' }}>
                      {renderWidgetCard('goal_preview')}
                      {renderWidgetCard('recent_tx', { flex: 1 })}
                    </div>
                  </>
                ) : (
                  <>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 16, height: '100%' }}>
                      {renderWidgetCard('goal_preview')}
                      {renderWidgetCard('recent_tx', { flex: 1 })}
                    </div>
                    {renderWidgetCard('expense_pie', { height: '100%' })}
                  </>
                )}
              </section>

              {(() => {
                const extraIds = block.ids.filter(
                  (id) => id !== 'expense_pie' && id !== 'goal_preview' && id !== 'recent_tx'
                );
                if (extraIds.length === 0) return null;
                return (
                  <section
                    className={styles.mainGrid}
                    style={extraIds.length === 1 ? { gridTemplateColumns: '1fr' } : undefined}
                  >
                    {extraIds.map((id) => renderWidgetCard(id))}
                  </section>
                );
              })()}
            </div>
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
