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
import { MONTH_OPTIONS } from '../data/sampleData';
import {
  buildCategoryPieSlices,
  buildYearlyCategoryPieSlices,
  type YearOption,
} from '../lib/categoryPie';
import { formatLocalizedDate, formatMoney } from '../lib/currency';
import { computeGroupBalances, type DerivedMetrics } from '../lib/financeSelectors';
import { getTranslations } from '../lib/i18n';
import type {
  CountryCode,
  CurrencyCode,
  ExpenseGroup,
  Household,
  LanguageCode,
  MonthKey,
  NavPage,
  OverviewWidgetConfig,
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
  selectedMonth: MonthKey;
  currency: CurrencyCode;
  country: CountryCode;
  language: LanguageCode;
  currentUserName: string;
  currentUserId: string;
  metrics: DerivedMetrics;
  visibleTransactions: Transaction[];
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
  selectedMonth,
  currency,
  country,
  language,
  currentUserName,
  currentUserId,
  metrics,
  visibleTransactions,
  savingsGoals,
  expenseGroups,
  widgets,
  onOpenCustomize,
  onResetWidgets,
  onNavigate,
  onToggleVisibility,
  onEditTransaction,
}: OverviewPageProps) {
  const [pieGranularity, setPieGranularity] = useState<'monthly' | 'yearly'>('monthly');
  const [pieYear, setPieYear] = useState<YearOption>('2026');

  const t = getTranslations(language);
  const selectedMonthLabel =
    MONTH_OPTIONS.find((m) => m.key === selectedMonth)?.label ?? 'November 2026';

  const monthlyPie = useMemo(
    () =>
      buildCategoryPieSlices(metrics.categoryBudgets, space, metrics.income, {
        maxPrimary: 3,
      }),
    [metrics.categoryBudgets, space, metrics.income]
  );

  const yearlyPie = useMemo(
    () =>
      buildYearlyCategoryPieSlices({
        space,
        year: pieYear,
        currencyMultiplier: currency === 'INR' && space === 'personal' ? 62 : 1,
        maxPrimary: 3,
      }),
    [space, pieYear, currency]
  );

  const activePieSlices = pieGranularity === 'monthly' ? monthlyPie.slices : yearlyPie.slices;
  const activePieTotal =
    pieGranularity === 'monthly' ? monthlyPie.totalExpenses : yearlyPie.totalExpenses;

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

  const latestThree = visibleTransactions.slice(0, 3);
  const topTwoBudgets = metrics.categoryBudgets.slice(0, 2);
  const activeGoal = savingsGoals[0];
  const activeGoalRecorded = activeGoal
    ? activeGoal.contributions.reduce((sum, c) => sum + c.amount, 0)
    : 0;

  const isOverBudget = metrics.budgetRemaining < 0;
  const isApproachingBudget =
    !isOverBudget && metrics.totalBudgetLimit > 0 && metrics.spent / metrics.totalBudgetLimit >= 0.8;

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
                  {pieGranularity === 'monthly'
                    ? `${selectedMonthLabel} spending`
                    : `${pieYear} spending`}
                </h2>
                <p className={shared.cardSubtitle}>
                  Where spending went{pieGranularity === 'yearly' ? ' · share of yearly total' : ''}
                </p>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <div
                  className={`${styles.segmented} ${styles.segmentedCompact}`}
                  role="group"
                  aria-label="Spending pie period"
                >
                  <button
                    type="button"
                    className={`${styles.segmentedBtn} ${
                      pieGranularity === 'monthly' ? styles.segmentedBtnActive : ''
                    }`}
                    onClick={() => setPieGranularity('monthly')}
                  >
                    Monthly
                  </button>
                  <button
                    type="button"
                    className={`${styles.segmentedBtn} ${
                      pieGranularity === 'yearly' ? styles.segmentedBtnActive : ''
                    }`}
                    onClick={() => setPieGranularity('yearly')}
                  >
                    Yearly
                  </button>
                </div>

                {pieGranularity === 'yearly' && (
                  <select
                    aria-label="Select year for spending chart"
                    value={pieYear}
                    onChange={(e) => setPieYear(e.target.value as YearOption)}
                    style={{
                      padding: '4.5px 8px',
                      borderRadius: 7,
                      border: '1px solid #E7E5DE',
                      background: '#FAFAF7',
                      fontSize: 12,
                      fontWeight: 600,
                      color: '#1A2922',
                    }}
                  >
                    <option value="2026">2026</option>
                    <option value="2025">2025</option>
                  </select>
                )}
              </div>
            </div>

            <CategorySpendingPie
              slices={activePieSlices}
              totalExpenses={activePieTotal}
              currency={currency}
              centerLabel={pieGranularity === 'monthly' ? 'Month total' : `${pieYear} total`}
              compact
            />
          </div>

          <div className={styles.cardFooterLink}>
            <span>
              {pieGranularity === 'monthly'
                ? `Synced with ${selectedMonthLabel}`
                : 'Yearly view stays local to this chart'}
            </span>
            <button
              type="button"
              className={shared.linkAction}
              onClick={() => onNavigate('reports')}
            >
              <span>Reports</span>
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
                <p className={shared.cardSubtitle}>Latest 3 entries · {selectedMonthLabel}</p>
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
                  No transactions recorded for {selectedMonthLabel} yet.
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
                              {formatLocalizedDate(tx.occurredOn, language, country)} · {tx.category}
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
              ? `A calm snapshot of your personal finances for ${selectedMonthLabel}.`
              : `Combined shared finances visible to ${activeHousehold?.members
                  .map((m) => m.firstName)
                  .join(', ')}.`}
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
                  {space === 'personal' ? t.personalIncome : t.householdIncome}
                </span>
                <span className={`${styles.summaryValue} ${styles.summaryValueSavings} tabular-nums`}>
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
                  {formatMoney(metrics.spent, currency)}
                </span>
                <span
                  className={styles.summaryMeta}
                  style={{
                    color: isOverBudget ? '#A75848' : isApproachingBudget ? '#9C7222' : undefined,
                  }}
                >
                  {isOverBudget
                    ? `${formatMoney(Math.abs(metrics.budgetRemaining), currency)} over budget`
                    : `${Math.round((metrics.spent / (metrics.totalBudgetLimit || 1)) * 100)}% of budget`}
                </span>
              </div>

              <div className={styles.summaryCell}>
                <span className={styles.summaryLabel}>Income left after tracked spending</span>
                <span className={`${styles.summaryValue} tabular-nums`}>
                  {formatMoney(metrics.availableToPlan, currency)}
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
