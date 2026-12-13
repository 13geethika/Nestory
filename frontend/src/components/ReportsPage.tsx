import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatMoney, getCurrencyPrefix, getTodayLocalIso } from '../lib/currency';
import {
  buildBudgetTrackingData,
  buildGoalTrends12Months,
  buildGoalTrendsDaily,
  buildPeriodComparisonByCategory,
  computeSavingsRateSummary,
  type BudgetTrackingMonthlyRow,
  type BudgetTrackingYearlyRow,
  type ComparisonCategoryBarRow,
  type ComparisonCategoryMeta,
  type GoalTrendPoint,
  type GoalTrendSeriesMeta,
} from '../lib/financeSelectors';
import { getTranslations } from '../lib/i18n';
import {
  formatShortMonthYear,
  getMonthBounds,
  getPeriodBounds,
  getPreviousMonths,
} from '../lib/periodUtils';
import type {
  BudgetPlan,
  CurrencyCode,
  Household,
  LanguageCode,
  PeriodSelection,
  SavingsGoal,
  SpaceKind,
  Transaction,
  UserCategory,
} from '../types/finance';
import { PeriodControl } from './PeriodControl';
import periodStyles from './PeriodControl.module.css';
import shared from './SharedStyles.module.css';

interface ReportsPageProps {
  space: SpaceKind;
  householdName?: string;
  householdId?: string;
  currentUserId: string;
  periodSelection: PeriodSelection;
  onChangePeriodSelection: (next: PeriodSelection) => void;
  availableYears: string[];
  activePeriodLabel: string;
  currency: CurrencyCode;
  language: LanguageCode;
  customCategories: UserCategory[];
  isDark?: boolean;
  goals: SavingsGoal[];
  households: Household[];
  budgetPlans: BudgetPlan[];
  scopedTransactions: Transaction[];
}

function formatCompactMoney(amount: number, currency: CurrencyCode): string {
  const prefix = getCurrencyPrefix(currency);
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 1000) {
    const k = abs / 1000;
    const formatted = Number.isInteger(k) ? String(k) : k.toFixed(1).replace(/\.0$/, '');
    return `${sign}${prefix}${formatted}K`;
  }
  return `${sign}${prefix}${Math.round(abs)}`;
}

interface GoalTrendTooltipProps {
  active?: boolean;
  payload?: Array<{ payload?: GoalTrendPoint }>;
  series: GoalTrendSeriesMeta[];
  currency: CurrencyCode;
}

function GoalTrendTooltip({ active, payload, series, currency }: GoalTrendTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0]?.payload;
  if (!row) return null;

  return (
    <div
      style={{
        backgroundColor: 'var(--bg-surface)',
        border: '1px solid var(--border-subtle)',
        borderRadius: 10,
        padding: '10px 12px',
        boxShadow: 'var(--shadow-popover)',
        fontSize: '12.5px',
        minWidth: 210,
      }}
    >
      <div style={{ fontWeight: 600, color: 'var(--text-primary)', marginBottom: 6 }}>
        {row.periodTitle}
      </div>
      {series.map((s) => {
        const saved = row.savedByGoalId[s.id] ?? 0;
        const pct = row.rawPctByGoalId[s.id] ?? 0;
        return (
          <div
            key={s.id}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              marginTop: 4,
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--text-secondary)' }}>
              <span
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: '50%',
                  backgroundColor: s.color,
                  flexShrink: 0,
                }}
              />
              {s.label}
            </span>
            <span className="tabular-nums" style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
              {pct}% ({formatMoney(saved, currency)})
            </span>
          </div>
        );
      })}
    </div>
  );
}

interface BudgetYearTooltipProps {
  active?: boolean;
  payload?: Array<{ payload?: BudgetTrackingYearlyRow }>;
  currency: CurrencyCode;
}

function BudgetYearTooltip({ active, payload, currency }: BudgetYearTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0]?.payload;
  if (!row) return null;

  const spentVal = row.actualSpent ?? 0;
  const diff = Math.abs(row.variance);

  return (
    <div
      style={{
        backgroundColor: 'var(--bg-surface)',
        border: '1px solid var(--border-subtle)',
        borderRadius: 10,
        padding: '10px 12px',
        boxShadow: 'var(--shadow-popover)',
        fontSize: '12.5px',
        minWidth: 215,
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          marginBottom: 6,
        }}
      >
        <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{row.periodTitle}</span>
        {row.isFuture ? (
          <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)' }}>
            Future month
          </span>
        ) : row.isCurrentMonth ? (
          <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--accent-forest)' }}>
            In progress
          </span>
        ) : null}
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 14, marginTop: 4 }}>
        <span style={{ color: 'var(--text-secondary)' }}>Budget limit</span>
        <span className="tabular-nums" style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
          {formatMoney(row.budgetLimit, currency)}
        </span>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 14, marginTop: 4 }}>
        <span style={{ color: 'var(--text-secondary)' }}>Actual spending</span>
        <span className="tabular-nums" style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
          {row.isFuture ? 'Not spent yet' : formatMoney(spentVal, currency)}
        </span>
      </div>

      {!row.isFuture && row.budgetLimit > 0 && (
        <div
          style={{
            marginTop: 7,
            paddingTop: 6,
            borderTop: '1px solid var(--border-divider)',
            display: 'flex',
            justifyContent: 'space-between',
            fontWeight: 700,
            color: row.isOverBudget ? 'var(--accent-terracotta)' : 'var(--accent-forest)',
          }}
        >
          <span>{row.isOverBudget ? 'Over budget by' : 'Under budget by'}</span>
          <span className="tabular-nums">{formatMoney(diff, currency)}</span>
        </div>
      )}
    </div>
  );
}

interface BudgetMonthTooltipProps {
  active?: boolean;
  payload?: Array<{ payload?: BudgetTrackingMonthlyRow }>;
  currency: CurrencyCode;
}

function BudgetMonthTooltip({ active, payload, currency }: BudgetMonthTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0]?.payload;
  if (!item) return null;
  const diff = Math.abs(item.variance);

  return (
    <div
      style={{
        backgroundColor: 'var(--bg-surface)',
        border: '1px solid var(--border-subtle)',
        borderRadius: 10,
        padding: '10px 12px',
        boxShadow: 'var(--shadow-popover)',
        fontSize: '12.5px',
        minWidth: 205,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 6 }}>
        <span
          style={{
            width: 8,
            height: 8,
            borderRadius: 2,
            backgroundColor: item.color,
            flexShrink: 0,
          }}
        />
        <span>{item.category}</span>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
        <span style={{ color: 'var(--text-secondary)' }}>Budget limit</span>
        <span className="tabular-nums" style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
          {formatMoney(item.budgetLimit, currency)}
        </span>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, marginTop: 4 }}>
        <span style={{ color: 'var(--text-secondary)' }}>Actual spending</span>
        <span className="tabular-nums" style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
          {formatMoney(item.actualSpent, currency)}
        </span>
      </div>
      <div
        style={{
          marginTop: 7,
          paddingTop: 6,
          borderTop: '1px solid var(--border-divider)',
          display: 'flex',
          justifyContent: 'space-between',
          gap: 12,
          fontWeight: 700,
          color: item.isOverBudget ? 'var(--accent-terracotta)' : 'var(--accent-forest)',
        }}
      >
        <span>{item.isOverBudget ? 'Over budget by' : 'Remaining'}</span>
        <span className="tabular-nums">{formatMoney(diff, currency)}</span>
      </div>
    </div>
  );
}

interface CategoryBreakdownTooltipProps {
  active?: boolean;
  payload?: Array<{ payload?: ComparisonCategoryBarRow }>;
  categories: ComparisonCategoryMeta[];
  currency: CurrencyCode;
}

function CategoryBreakdownTooltip({
  active,
  payload,
  categories,
  currency,
}: CategoryBreakdownTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0]?.payload;
  if (!row) return null;

  const activeCategories = categories.filter((c) => (row.amountByCat[c.name] ?? 0) > 0);

  return (
    <div
      style={{
        backgroundColor: 'var(--bg-surface)',
        border: '1px solid var(--border-subtle)',
        borderRadius: 10,
        padding: '10px 12px',
        boxShadow: 'var(--shadow-popover)',
        fontSize: '12.5px',
        minWidth: 215,
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          gap: 14,
          fontWeight: 600,
          color: 'var(--text-primary)',
          marginBottom: 6,
        }}
      >
        <span>{row.label}</span>
        <span className="tabular-nums">{formatMoney(row.totalAmount, currency)}</span>
      </div>
      {activeCategories.length === 0 ? (
        <div style={{ color: 'var(--text-muted)' }}>No transactions recorded</div>
      ) : (
        activeCategories.map((cat) => {
          const amt = row.amountByCat[cat.name] ?? 0;
          const exactPct = row.totalAmount > 0 ? Math.round((amt / row.totalAmount) * 100) : 0;
          return (
            <div
              key={cat.name}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                marginTop: 4,
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--text-secondary)' }}>
                <span
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: 2,
                    backgroundColor: cat.color,
                    flexShrink: 0,
                  }}
                />
                {cat.name}
              </span>
              <span className="tabular-nums" style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                {exactPct}% · {formatMoney(amt, currency)}
              </span>
            </div>
          );
        })
      )}
    </div>
  );
}

interface LabelPropsLike {
  x?: string | number;
  y?: string | number;
  width?: string | number;
  height?: string | number;
  value?: string | number | boolean | null;
  index?: number;
}

function getSegmentLabelColor(hex: string): string {
  const cleaned = hex.replace('#', '');
  if (cleaned.length !== 6) return '#FFFFFF';
  const r = parseInt(cleaned.slice(0, 2), 16);
  const g = parseInt(cleaned.slice(2, 4), 16);
  const b = parseInt(cleaned.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.62 ? '#0E241B' : '#FFFFFF';
}

function renderCategoryPctLabel(
  props: LabelPropsLike,
  categoryName: string,
  categoryColor: string,
  rows: ComparisonCategoryBarRow[]
) {
  const x = Number(props.x ?? 0);
  const y = Number(props.y ?? 0);
  const width = Number(props.width ?? 0);
  const height = Number(props.height ?? 0);
  const idx = Number(props.index ?? -1);
  const row = rows[idx];
  if (!row) return null;

  const pct = row.displayPctByCat[categoryName] ?? 0;
  if (pct <= 0 || height < 18 || width < 44) return null;

  const fullText = `${categoryName} ${pct}%`;
  const maxChars = Math.floor((width - 12) / 6.2);
  const labelText = fullText.length <= maxChars ? fullText : `${pct}%`;
  const textColor = getSegmentLabelColor(categoryColor);

  return (
    <text
      x={x + width / 2}
      y={y + height / 2 + 3.5}
      textAnchor="middle"
      fill={textColor}
      fontSize={10.5}
      fontWeight={700}
      style={{
        pointerEvents: 'none',
        textShadow: textColor === '#FFFFFF' ? '0 1px 2px rgba(0,0,0,0.45)' : 'none',
      }}
    >
      {labelText}
    </text>
  );
}

export function ReportsPage({
  space,
  householdName,
  householdId,
  currentUserId,
  periodSelection,
  onChangePeriodSelection,
  availableYears,
  activePeriodLabel,
  currency,
  language,
  customCategories,
  isDark = false,
  goals,
  households,
  budgetPlans,
  scopedTransactions,
}: ReportsPageProps) {
  const t = getTranslations(language);

  const [todayIso] = useState(getTodayLocalIso);
  const defaultCurrentMonth = todayIso.slice(0, 7);
  const defaultPrevMonth = getPreviousMonths(defaultCurrentMonth, 2)[0] ?? defaultCurrentMonth;
  const defaultCurrentYear = todayIso.slice(0, 4);
  const defaultPrevYear = String(Number(defaultCurrentYear) - 1);

  const [compareMode, setCompareMode] = useState<'month' | 'year'>('month');
  const [compareMonthA, setCompareMonthA] = useState<string>(defaultPrevMonth);
  const [compareMonthB, setCompareMonthB] = useState<string>(defaultCurrentMonth);
  const [compareYearA, setCompareYearA] = useState<string>(defaultPrevYear);
  const [compareYearB, setCompareYearB] = useState<string>(defaultCurrentYear);
  const [includeIncome, setIncludeIncome] = useState<boolean>(true);
  const [includeExpenses, setIncludeExpenses] = useState<boolean>(true);

  const yearOptions = useMemo(() => {
    const curYr = todayIso.slice(0, 4);
    const prevYr = String(Number(curYr) - 1);
    const set = new Set<string>([prevYr, curYr, ...availableYears]);
    for (const tx of scopedTransactions) {
      const y = tx.occurredOn.slice(0, 4);
      if (y) set.add(y);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [availableYears, scopedTransactions, todayIso]);

  const todayMonthKey = todayIso.slice(0, 7);

  const isGoalDailyMode = periodSelection.granularity !== 'yearly';

  // Keep Goal Progress X-axis consistent: 12 months when Year is selected, daily tracking when Month/other is selected
  const trendsEndMonth = useMemo(() => {
    if (
      periodSelection.granularity === 'yearly' &&
      periodSelection.yearKey !== todayMonthKey.slice(0, 4)
    ) {
      return `${periodSelection.yearKey}-12`;
    }
    return todayMonthKey;
  }, [periodSelection.granularity, periodSelection.yearKey, todayMonthKey]);

  const goalTrendData = useMemo(() => {
    if (!isGoalDailyMode) {
      return buildGoalTrends12Months({
        goals,
        households,
        endMonthKey: trendsEndMonth,
        isDark,
      });
    }
    const bounds =
      periodSelection.granularity === 'monthly'
        ? getMonthBounds(periodSelection.monthKey)
        : periodSelection.granularity === 'daily'
          ? getMonthBounds(periodSelection.dateIso.slice(0, 7))
          : getPeriodBounds(periodSelection);
    return buildGoalTrendsDaily({
      goals,
      households,
      startIso: bounds.startIso,
      endIso: bounds.endIso,
      isDark,
    });
  }, [goals, households, isGoalDailyMode, periodSelection, trendsEndMonth, isDark]);

  const savingsRateSummary = useMemo(
    () =>
      computeSavingsRateSummary({
        scopedTransactions,
        periodSelection,
        todayIso,
      }),
    [scopedTransactions, periodSelection, todayIso]
  );

  const budgetData = useMemo(
    () =>
      buildBudgetTrackingData({
        budgetPlans,
        scopedTransactions,
        space,
        householdId,
        currentUserId,
        periodSelection,
        customCategories,
        todayMonthKey,
        isDark,
      }),
    [
      budgetPlans,
      scopedTransactions,
      space,
      householdId,
      currentUserId,
      periodSelection,
      customCategories,
      todayMonthKey,
      isDark,
    ]
  );

  const periodAKey = compareMode === 'month' ? compareMonthA : compareYearA;
  const periodBKey = compareMode === 'month' ? compareMonthB : compareYearB;

  const comparison = useMemo(
    () =>
      buildPeriodComparisonByCategory({
        scopedTransactions,
        mode: compareMode,
        periodA: periodAKey,
        periodB: periodBKey,
        customCategories,
        isDark,
      }),
    [scopedTransactions, compareMode, periodAKey, periodBKey, customCategories, isDark]
  );

  const isBudgetYearly = periodSelection.granularity === 'yearly';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-end',
          justifyContent: 'space-between',
          gap: 14,
          flexWrap: 'wrap',
        }}
      >
        <div>
          <h1 style={{ fontSize: 24, fontWeight: 700, letterSpacing: '-0.025em' }}>
            {t.navReports}
          </h1>
          <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', marginTop: 4 }}>
            {space === 'personal'
              ? `Personal trends, budgets, and comparisons for ${activePeriodLabel} (${currency})`
              : `${householdName ?? 'Household'} trends, budgets, and comparisons for ${activePeriodLabel} (${currency})`}
          </p>
        </div>

        <PeriodControl
          value={periodSelection}
          onChange={onChangePeriodSelection}
          availableYears={availableYears}
          allowDaily
          variant="dropdown"
        />
      </div>

      {/* Savings Rate card + compact vs last month summary line */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <section
          className={shared.card}
          aria-label="Savings Rate"
          style={{
            padding: '14px 18px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 14,
            flexWrap: 'wrap',
          }}
        >
          <div>
            <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>
              Savings Rate · {activePeriodLabel}
            </div>
            <div
              className="tabular-nums"
              style={{
                fontSize: 22,
                fontWeight: 700,
                letterSpacing: '-0.02em',
                marginTop: 2,
                color:
                  savingsRateSummary.currentRate === null
                    ? 'var(--text-secondary)'
                    : savingsRateSummary.currentRate < 0
                      ? 'var(--accent-terracotta)'
                      : 'var(--accent-forest)',
              }}
            >
              {savingsRateSummary.currentRate !== null
                ? `${savingsRateSummary.currentRate.toFixed(1)}%`
                : 'No income'}
            </div>
          </div>

          <div
            className="tabular-nums"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 18,
              flexWrap: 'wrap',
              fontSize: 12.5,
              color: 'var(--text-secondary)',
            }}
          >
            <span>
              Income:{' '}
              <strong style={{ color: 'var(--text-primary)' }}>
                {formatMoney(savingsRateSummary.currentIncome, currency)}
              </strong>
            </span>
            <span>
              Expenses:{' '}
              <strong style={{ color: 'var(--text-primary)' }}>
                {formatMoney(savingsRateSummary.currentExpenses, currency)}
              </strong>
            </span>
            <span>
              Net:{' '}
              <strong
                style={{
                  color:
                    savingsRateSummary.currentSavings < 0
                      ? 'var(--accent-terracotta)'
                      : 'var(--accent-forest)',
                }}
              >
                {savingsRateSummary.currentSavings < 0
                  ? `-${formatMoney(Math.abs(savingsRateSummary.currentSavings), currency)}`
                  : formatMoney(savingsRateSummary.currentSavings, currency)}
              </strong>
            </span>
          </div>
        </section>

        <p
          className="tabular-nums"
          style={{
            fontSize: 12.5,
            color: 'var(--text-secondary)',
            paddingLeft: 2,
            lineHeight: 1.4,
          }}
        >
          {(() => {
            const { asOfLabel, currentRate, diffPoints, prevRate, prevMonthLabel } =
              savingsRateSummary;
            if (currentRate === null) {
              return prevRate !== null
                ? `As of ${asOfLabel}: No income recorded for ${activePeriodLabel} · Last month (${prevMonthLabel}): ${prevRate.toFixed(1)}%`
                : `As of ${asOfLabel}: No income recorded for ${activePeriodLabel} · Insufficient data to compare vs last month`;
            }
            const rateStr = `${currentRate.toFixed(1)}%`;
            if (diffPoints === null) {
              return `As of ${asOfLabel}: ${rateStr} · No income recorded for last month (${prevMonthLabel})`;
            }
            const absRounded = Math.abs(diffPoints).toFixed(1);
            const changeStr =
              diffPoints > 0 && absRounded !== '0.0'
                ? `+${absRounded} percentage points vs last month`
                : diffPoints < 0 && absRounded !== '0.0'
                  ? `-${absRounded} percentage points vs last month`
                  : '0.0 percentage points vs last month';
            return `As of ${asOfLabel}: ${rateStr} · ${changeStr}`;
          })()}
        </p>
      </div>

      {/* Top Grid: Goal progress + Budget Tracking */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(380px, 1fr))',
          gap: 16,
          alignItems: 'stretch',
        }}
      >
        {/* Goal progress (no redundant "Trends" header) */}
        <section
          className={shared.card}
          style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}
        >
          <div>
            <div className={shared.cardHeader} style={{ marginBottom: 12 }}>
              <div>
                <h2 className={shared.cardTitle}>
                  {isGoalDailyMode
                    ? `Goal progress · ${
                        periodSelection.granularity === 'monthly'
                          ? formatShortMonthYear(periodSelection.monthKey)
                          : activePeriodLabel
                      } (daily)`
                    : 'Goal progress · Last 12 months'}
                </h2>
                <p className={shared.cardSubtitle}>
                  Cumulative progress toward each goal&apos;s target.
                </p>
              </div>
            </div>

            {goalTrendData.series.length === 0 ? (
              <div
                style={{
                  minHeight: 220,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  textAlign: 'center',
                  color: 'var(--text-muted)',
                  fontSize: 13,
                  background: 'var(--bg-inset)',
                  borderRadius: 10,
                  padding: 20,
                }}
              >
                No goals available yet. Create a savings goal on the Goals page to track 12-month progress.
              </div>
            ) : (
              <>
                <div style={{ width: '100%', height: 235 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={goalTrendData.points}
                      margin={{ top: 10, right: 14, left: -12, bottom: 4 }}
                    >
                      <CartesianGrid
                        vertical={false}
                        stroke="var(--border-divider)"
                        strokeDasharray="3 3"
                      />
                      <XAxis
                        dataKey="label"
                        axisLine={{ stroke: 'var(--border-subtle)' }}
                        tickLine={false}
                        interval={isGoalDailyMode ? 'preserveStartEnd' : 0}
                        minTickGap={isGoalDailyMode ? 18 : 10}
                        tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                      />
                      <YAxis
                        domain={[0, 100]}
                        ticks={[0, 25, 50, 75, 100]}
                        tickFormatter={(v) => `${v}%`}
                        axisLine={{ stroke: 'var(--border-subtle)' }}
                        tickLine={{ stroke: 'var(--border-subtle)' }}
                        tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                        width={46}
                      />
                      <Tooltip
                        content={<GoalTrendTooltip series={goalTrendData.series} currency={currency} />}
                      />
                      {goalTrendData.series.map((s) => (
                        <Line
                          key={s.id}
                          type="monotone"
                          dataKey={s.id}
                          name={s.label}
                          stroke={s.color}
                          strokeWidth={2.2}
                          dot={false}
                          activeDot={{
                            r: 4,
                            strokeWidth: 2,
                            fill: 'var(--bg-surface)',
                            stroke: s.color,
                          }}
                          isAnimationActive={false}
                        />
                      ))}
                    </LineChart>
                  </ResponsiveContainer>
                </div>

                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'center',
                    gap: '8px 16px',
                    marginTop: 10,
                  }}
                >
                  {goalTrendData.series.map((s) => (
                    <span
                      key={s.id}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                        fontSize: 12.5,
                        color: 'var(--text-secondary)',
                      }}
                    >
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          width: 14,
                          height: 2,
                          backgroundColor: s.color,
                          position: 'relative',
                        }}
                      >
                        <span
                          style={{
                            width: 7,
                            height: 7,
                            borderRadius: '50%',
                            backgroundColor: 'var(--bg-surface)',
                            border: `2px solid ${s.color}`,
                          }}
                        />
                      </span>
                      {s.label}
                    </span>
                  ))}
                </div>
              </>
            )}
          </div>
        </section>

        {/* Budget Tracking */}
        <section
          className={shared.card}
          style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}
        >
          <div>
            <div className={shared.cardHeader} style={{ marginBottom: 12 }}>
              <div>
                <h2 className={shared.cardTitle}>
                  {isBudgetYearly
                    ? `Budget Tracking · ${periodSelection.yearKey}`
                    : 'Monthly Budget Tracking'}
                </h2>
                <p className={shared.cardSubtitle}>
                  {isBudgetYearly
                    ? `Actual monthly spending vs budget limit (${formatMoney(budgetData.totalAllocated, currency)}/mo)`
                    : `Actual spending vs budget limit · ${activePeriodLabel} (${formatMoney(budgetData.totalPeriodSpent, currency)} of ${formatMoney(budgetData.totalPeriodLimit, currency)})`}
                </p>
              </div>
            </div>

            {budgetData.categories.length === 0 ? (
              <div
                style={{
                  minHeight: 230,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  textAlign: 'center',
                  color: 'var(--text-muted)',
                  fontSize: 13,
                  background: 'var(--bg-inset)',
                  borderRadius: 10,
                  padding: 20,
                }}
              >
                No budgets configured in this space yet. Set category limits on the Budgets page to track spending against limits.
              </div>
            ) : isBudgetYearly ? (
              <>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                    gap: 8,
                    marginBottom: 12,
                  }}
                >
                  <div
                    style={{
                      padding: '8px 10px',
                      borderRadius: 9,
                      background: 'var(--bg-inset)',
                      border: '1px solid var(--border-subtle)',
                    }}
                  >
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 500 }}>
                      Budgeted to date
                    </div>
                    <div
                      className="tabular-nums"
                      style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)', marginTop: 2 }}
                    >
                      {formatMoney(budgetData.budgetedToDate, currency)}
                    </div>
                  </div>
                  <div
                    style={{
                      padding: '8px 10px',
                      borderRadius: 9,
                      background: 'var(--bg-inset)',
                      border: '1px solid var(--border-subtle)',
                    }}
                  >
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 500 }}>
                      Spent to date
                    </div>
                    <div
                      className="tabular-nums"
                      style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)', marginTop: 2 }}
                    >
                      {formatMoney(budgetData.spentToDate, currency)}
                    </div>
                  </div>
                  <div
                    style={{
                      padding: '8px 10px',
                      borderRadius: 9,
                      background: 'var(--bg-inset)',
                      border: '1px solid var(--border-subtle)',
                    }}
                  >
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 500 }}>
                      {budgetData.remainingToDate < 0 ? 'Over to date' : 'Remaining'}
                    </div>
                    <div
                      className="tabular-nums"
                      style={{
                        fontSize: 14,
                        fontWeight: 700,
                        marginTop: 2,
                        color:
                          budgetData.remainingToDate < 0
                            ? 'var(--accent-terracotta)'
                            : 'var(--accent-forest)',
                      }}
                    >
                      {budgetData.remainingToDate < 0
                        ? `-${formatMoney(Math.abs(budgetData.remainingToDate), currency)}`
                        : formatMoney(budgetData.remainingToDate, currency)}
                    </div>
                  </div>
                </div>

                <div style={{ width: '100%', height: 220 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={budgetData.yearlyRows}
                      margin={{ top: 8, right: 6, left: -4, bottom: 2 }}
                      barGap={2}
                      barCategoryGap="22%"
                    >
                      <CartesianGrid
                        vertical={false}
                        stroke="var(--border-divider)"
                        strokeDasharray="3 3"
                      />
                      <XAxis
                        dataKey="label"
                        axisLine={{ stroke: 'var(--border-subtle)' }}
                        tickLine={false}
                        interval={isGoalDailyMode ? 'preserveStartEnd' : 0}
                        minTickGap={isGoalDailyMode ? 18 : 10}
                        tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                      />
                      <YAxis
                        tickFormatter={(v) => formatCompactMoney(Number(v), currency)}
                        axisLine={{ stroke: 'var(--border-subtle)' }}
                        tickLine={{ stroke: 'var(--border-subtle)' }}
                        tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                        width={58}
                      />
                      <Tooltip
                        content={<BudgetYearTooltip currency={currency} />}
                        cursor={{ fill: 'var(--bg-hover)' }}
                      />
                      <Bar
                        dataKey="budgetLimit"
                        name="Budget limit"
                        radius={[3, 3, 0, 0]}
                        isAnimationActive={false}
                      >
                        {budgetData.yearlyRows.map((row) => (
                          <Cell
                            key={`limit-${row.monthKey}`}
                            fill={isDark ? '#4F675C' : '#B7C8BF'}
                            fillOpacity={row.isFuture ? 0.45 : 0.9}
                          />
                        ))}
                      </Bar>
                      <Bar
                        dataKey="actualSpent"
                        name="Actual spending"
                        radius={[3, 3, 0, 0]}
                        isAnimationActive={false}
                      >
                        {budgetData.yearlyRows.map((row) => (
                          <Cell
                            key={`spent-${row.monthKey}`}
                            fill={
                              row.isOverBudget
                                ? isDark
                                  ? '#DF826E'
                                  : '#B85D49'
                                : isDark
                                  ? '#3FA87B'
                                  : '#1F5744'
                            }
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'center',
                    gap: '8px 16px',
                    marginTop: 8,
                  }}
                >
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      fontSize: 12,
                      color: 'var(--text-secondary)',
                    }}
                  >
                    <span
                      style={{
                        width: 10,
                        height: 10,
                        borderRadius: 2.5,
                        backgroundColor: isDark ? '#4F675C' : '#B7C8BF',
                      }}
                    />
                    Budget limit
                  </span>
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      fontSize: 12,
                      color: 'var(--text-secondary)',
                    }}
                  >
                    <span
                      style={{
                        width: 10,
                        height: 10,
                        borderRadius: 2.5,
                        backgroundColor: isDark ? '#3FA87B' : '#1F5744',
                      }}
                    />
                    Spending (under budget)
                  </span>
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      fontSize: 12,
                      color: 'var(--text-secondary)',
                    }}
                  >
                    <span
                      style={{
                        width: 10,
                        height: 10,
                        borderRadius: 2.5,
                        backgroundColor: isDark ? '#DF826E' : '#B85D49',
                      }}
                    />
                    Spending (over budget)
                  </span>
                </div>

                {budgetData.hasFutureMonths && (
                  <p
                    style={{
                      fontSize: 11.5,
                      color: 'var(--text-muted)',
                      textAlign: 'center',
                      marginTop: 6,
                    }}
                  >
                    Future months show planned budget limits only (not spent yet).
                  </p>
                )}
              </>
            ) : (
              <>
                <div style={{ width: '100%', height: 245 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={budgetData.monthlyRows}
                      margin={{ top: 10, right: 10, left: -4, bottom: 6 }}
                      barGap={3}
                      barCategoryGap="24%"
                    >
                      <CartesianGrid
                        vertical={false}
                        stroke="var(--border-divider)"
                        strokeDasharray="3 3"
                      />
                      <XAxis
                        dataKey="category"
                        axisLine={{ stroke: 'var(--border-subtle)' }}
                        tickLine={false}
                        interval={0}
                        minTickGap={8}
                        angle={budgetData.monthlyRows.length > 4 ? -20 : 0}
                        textAnchor={budgetData.monthlyRows.length > 4 ? 'end' : 'middle'}
                        height={budgetData.monthlyRows.length > 4 ? 54 : 32}
                        tickFormatter={(val) => {
                          const s = String(val ?? '');
                          return s.length > 12 ? `${s.slice(0, 11).trimEnd()}…` : s;
                        }}
                        tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                      />
                      <YAxis
                        tickFormatter={(v) => formatCompactMoney(Number(v), currency)}
                        axisLine={{ stroke: 'var(--border-subtle)' }}
                        tickLine={{ stroke: 'var(--border-subtle)' }}
                        tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                        width={58}
                      />
                      <Tooltip
                        content={<BudgetMonthTooltip currency={currency} />}
                        cursor={{ fill: 'var(--bg-hover)' }}
                      />
                      <Bar
                        dataKey="budgetLimit"
                        name="Budget limit"
                        fill={isDark ? '#4F675C' : '#B7C8BF'}
                        radius={[4, 4, 0, 0]}
                        isAnimationActive={false}
                      />
                      <Bar
                        dataKey="actualSpent"
                        name="Actual spending"
                        radius={[4, 4, 0, 0]}
                        isAnimationActive={false}
                      >
                        {budgetData.monthlyRows.map((entry) => (
                          <Cell
                            key={entry.category}
                            fill={
                              entry.isOverBudget
                                ? isDark
                                  ? '#DF826E'
                                  : '#B85D49'
                                : isDark
                                  ? '#3FA87B'
                                  : '#1F5744'
                            }
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'center',
                    gap: '8px 16px',
                    marginTop: 8,
                  }}
                >
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      fontSize: 12,
                      color: 'var(--text-secondary)',
                    }}
                  >
                    <span
                      style={{
                        width: 10,
                        height: 10,
                        borderRadius: 2.5,
                        backgroundColor: isDark ? '#4F675C' : '#B7C8BF',
                      }}
                    />
                    Budget limit
                  </span>
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      fontSize: 12,
                      color: 'var(--text-secondary)',
                    }}
                  >
                    <span
                      style={{
                        width: 10,
                        height: 10,
                        borderRadius: 2.5,
                        backgroundColor: isDark ? '#3FA87B' : '#1F5744',
                      }}
                    />
                    Spending (under budget)
                  </span>
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      fontSize: 12,
                      color: 'var(--text-secondary)',
                    }}
                  >
                    <span
                      style={{
                        width: 10,
                        height: 10,
                        borderRadius: 2.5,
                        backgroundColor: isDark ? '#DF826E' : '#B85D49',
                      }}
                    />
                    Spending (over budget)
                  </span>
                </div>
              </>
            )}
          </div>
        </section>
      </div>

      {/* Period comparison */}
      <section className={shared.card}>
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: 14,
            flexWrap: 'wrap',
            marginBottom: 14,
          }}
        >
          <div>
            <h2 className={shared.cardTitle}>Period comparison</h2>
            <p className={shared.cardSubtitle}>
              {comparison.periodALabel} vs {comparison.periodBLabel}
            </p>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'flex-end',
              gap: 10,
              flexWrap: 'wrap',
            }}
          >
            <div className={periodStyles.modeGroup} role="tablist" aria-label="Comparison granularity">
              {(['month', 'year'] as const).map((m) => {
                const active = compareMode === m;
                return (
                  <button
                    key={m}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    className={`${periodStyles.modeBtn} ${active ? periodStyles.modeBtnActive : ''}`}
                    onClick={() => setCompareMode(m)}
                  >
                    {m === 'month' ? 'Month' : 'Year'}
                  </button>
                );
              })}
            </div>

            {compareMode === 'month' ? (
              <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10, flexWrap: 'wrap' }}>
                <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)' }}>
                    First month
                  </span>
                  <input
                    type="month"
                    aria-label="First month"
                    value={compareMonthA}
                    onChange={(e) => {
                      if (/^\d{4}-\d{2}$/.test(e.target.value)) setCompareMonthA(e.target.value);
                    }}
                    style={{
                      height: 34,
                      padding: '0 10px',
                      borderRadius: 9,
                      border: '1px solid var(--border-subtle)',
                      backgroundColor: 'var(--bg-surface)',
                      color: 'var(--text-primary)',
                      fontSize: 12.5,
                      fontWeight: 500,
                      colorScheme: isDark ? 'dark' : 'light',
                    }}
                  />
                </label>

                <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)' }}>
                    Second month
                  </span>
                  <input
                    type="month"
                    aria-label="Second month"
                    value={compareMonthB}
                    onChange={(e) => {
                      if (/^\d{4}-\d{2}$/.test(e.target.value)) setCompareMonthB(e.target.value);
                    }}
                    style={{
                      height: 34,
                      padding: '0 10px',
                      borderRadius: 9,
                      border: '1px solid var(--border-subtle)',
                      backgroundColor: 'var(--bg-surface)',
                      color: 'var(--text-primary)',
                      fontSize: 12.5,
                      fontWeight: 500,
                      colorScheme: isDark ? 'dark' : 'light',
                    }}
                  />
                </label>
              </div>
            ) : (
              <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10, flexWrap: 'wrap' }}>
                <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)' }}>
                    First year
                  </span>
                  <select
                    aria-label="First year"
                    value={compareYearA}
                    onChange={(e) => setCompareYearA(e.target.value)}
                    style={{
                      height: 34,
                      minWidth: 108,
                      padding: '0 10px',
                      borderRadius: 9,
                      border: '1px solid var(--border-subtle)',
                      backgroundColor: 'var(--bg-surface)',
                      color: 'var(--text-primary)',
                      fontSize: 12.5,
                      fontWeight: 500,
                      cursor: 'pointer',
                    }}
                  >
                    {yearOptions.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                </label>

                <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)' }}>
                    Second year
                  </span>
                  <select
                    aria-label="Second year"
                    value={compareYearB}
                    onChange={(e) => setCompareYearB(e.target.value)}
                    style={{
                      height: 34,
                      minWidth: 108,
                      padding: '0 10px',
                      borderRadius: 9,
                      border: '1px solid var(--border-subtle)',
                      backgroundColor: 'var(--bg-surface)',
                      color: 'var(--text-primary)',
                      fontSize: 12.5,
                      fontWeight: 500,
                      cursor: 'pointer',
                    }}
                  >
                    {yearOptions.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            )}
          </div>
        </div>

        {/* Include / Exclude Toggles */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
          <button
            type="button"
            aria-pressed={includeIncome}
            onClick={() => setIncludeIncome((prev) => !prev)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 7,
              padding: '6px 12px',
              borderRadius: 999,
              fontSize: 12.5,
              fontWeight: 600,
              backgroundColor: includeIncome ? 'var(--accent-forest-soft)' : 'var(--bg-inset)',
              color: includeIncome ? 'var(--accent-forest)' : 'var(--text-muted)',
              border: includeIncome
                ? '1.5px solid var(--accent-forest)'
                : '1px solid var(--border-subtle)',
              transition: 'all 140ms ease',
            }}
          >
            <span
              style={{
                width: 7,
                height: 7,
                borderRadius: '50%',
                backgroundColor: includeIncome ? 'var(--accent-forest)' : 'var(--text-muted)',
                opacity: includeIncome ? 1 : 0.45,
              }}
            />
            {includeIncome ? 'Income included' : 'Income excluded'}
          </button>

          <button
            type="button"
            aria-pressed={includeExpenses}
            onClick={() => setIncludeExpenses((prev) => !prev)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 7,
              padding: '6px 12px',
              borderRadius: 999,
              fontSize: 12.5,
              fontWeight: 600,
              backgroundColor: includeExpenses ? 'var(--accent-ochre-soft)' : 'var(--bg-inset)',
              color: includeExpenses ? 'var(--accent-ochre-deep)' : 'var(--text-muted)',
              border: includeExpenses
                ? '1.5px solid var(--accent-ochre)'
                : '1px solid var(--border-subtle)',
              transition: 'all 140ms ease',
            }}
          >
            <span
              style={{
                width: 7,
                height: 7,
                borderRadius: '50%',
                backgroundColor: includeExpenses ? 'var(--accent-ochre)' : 'var(--text-muted)',
                opacity: includeExpenses ? 1 : 0.45,
              }}
            />
            {includeExpenses ? 'Expenses included' : 'Expenses excluded'}
          </button>
        </div>

        {!includeIncome && !includeExpenses ? (
          <div
            style={{
              padding: '28px 20px',
              borderRadius: 12,
              background: 'var(--bg-inset)',
              border: '1px dashed var(--border-subtle)',
              textAlign: 'center',
              color: 'var(--text-muted)',
              fontSize: 13.5,
            }}
          >
            Both Income and Expenses are currently excluded. Enable at least one toggle above to compare periods.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {/* Period summary cards */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
                gap: 12,
              }}
            >
              {comparison.totals.map((tot, idx) => {
                const netNegative = tot.net < 0;
                return (
                  <div
                    key={`${tot.periodKey}-${idx}`}
                    style={{
                      background: 'var(--bg-inset)',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: 12,
                      padding: '14px 16px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 7,
                    }}
                  >
                    <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>
                      {tot.label}
                    </div>
                    {includeIncome && (
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}>
                        <span style={{ color: 'var(--text-secondary)' }}>Income</span>
                        <span
                          className="tabular-nums"
                          style={{ fontWeight: 700, color: 'var(--accent-forest)' }}
                        >
                          {formatMoney(tot.income, currency)}
                        </span>
                      </div>
                    )}
                    {includeExpenses && (
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}>
                        <span style={{ color: 'var(--text-secondary)' }}>Expenses</span>
                        <span
                          className="tabular-nums"
                          style={{ fontWeight: 700, color: 'var(--accent-ochre-deep)' }}
                        >
                          {formatMoney(tot.expenses, currency)}
                        </span>
                      </div>
                    )}
                    {includeIncome && includeExpenses && (
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}>
                        <span style={{ color: 'var(--text-secondary)' }}>Net</span>
                        <span
                          className="tabular-nums"
                          style={{
                            fontWeight: 700,
                            color: netNegative
                              ? 'var(--accent-terracotta)'
                              : 'var(--accent-forest)',
                          }}
                        >
                          {netNegative
                            ? `-${formatMoney(Math.abs(tot.net), currency)}`
                            : formatMoney(tot.net, currency)}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Category Percentage Breakdown Charts */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns:
                  includeIncome && includeExpenses
                    ? 'repeat(auto-fit, minmax(320px, 1fr))'
                    : '1fr',
                gap: 12,
              }}
            >
              {includeIncome && (
                <div
                  style={{
                    border: '1px solid var(--border-subtle)',
                    borderRadius: 12,
                    padding: '14px 16px',
                    background: 'var(--bg-surface)',
                  }}
                >
                  <div style={{ marginBottom: 10 }}>
                    <div style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--text-primary)' }}>
                      Income by category
                    </div>
                    <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                      Each color is an income category; hover smaller segments for exact percentages.
                    </p>
                  </div>

                  {comparison.incomeCategories.length === 0 ? (
                    <div
                      style={{
                        height: 195,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: 'var(--text-muted)',
                        fontSize: 12.5,
                        background: 'var(--bg-inset)',
                        borderRadius: 8,
                      }}
                    >
                      No income recorded in {comparison.periodALabel} or {comparison.periodBLabel}.
                    </div>
                  ) : (
                    <>
                      <div style={{ width: '100%', height: 205 }}>
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart
                            data={comparison.incomeRows}
                            margin={{ top: 8, right: 8, left: -12, bottom: 2 }}
                            barCategoryGap="24%"
                          >
                            <CartesianGrid
                              vertical={false}
                              stroke="var(--border-divider)"
                              strokeDasharray="3 3"
                            />
                            <XAxis
                              dataKey="label"
                              axisLine={{ stroke: 'var(--border-subtle)' }}
                              tickLine={false}
                              tick={{ fill: 'var(--text-muted)', fontSize: 11.5 }}
                            />
                            <YAxis
                              domain={[0, 100]}
                              ticks={[0, 25, 50, 75, 100]}
                              tickFormatter={(v) => `${v}%`}
                              axisLine={{ stroke: 'var(--border-subtle)' }}
                              tickLine={{ stroke: 'var(--border-subtle)' }}
                              tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                              width={46}
                            />
                            <Tooltip
                              content={
                                <CategoryBreakdownTooltip
                                  categories={comparison.incomeCategories}
                                  currency={currency}
                                />
                              }
                              cursor={{ fill: 'var(--bg-hover)' }}
                            />
                            {comparison.incomeCategories.map((cat) => (
                              <Bar
                                key={cat.name}
                                dataKey={cat.name}
                                name={cat.name}
                                stackId="incomePct"
                                fill={cat.color}
                                isAnimationActive={false}
                              >
                                <LabelList
                                  dataKey={cat.name}
                                  content={(props) =>
                                    renderCategoryPctLabel(props, cat.name, cat.color, comparison.incomeRows)
                                  }
                                />
                              </Bar>
                            ))}
                          </BarChart>
                        </ResponsiveContainer>
                      </div>

                      <div
                        style={{
                          display: 'flex',
                          flexWrap: 'wrap',
                          justifyContent: 'center',
                          gap: '8px 14px',
                          marginTop: 8,
                        }}
                      >
                        {comparison.incomeCategories.map((cat) => (
                          <span
                            key={cat.name}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 6,
                              fontSize: 12,
                              color: 'var(--text-secondary)',
                            }}
                          >
                            <span
                              style={{
                                width: 10,
                                height: 10,
                                borderRadius: 2.5,
                                backgroundColor: cat.color,
                                flexShrink: 0,
                              }}
                            />
                            {cat.name}
                          </span>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              )}

              {includeExpenses && (
                <div
                  style={{
                    border: '1px solid var(--border-subtle)',
                    borderRadius: 12,
                    padding: '14px 16px',
                    background: 'var(--bg-surface)',
                  }}
                >
                  <div style={{ marginBottom: 10 }}>
                    <div style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--text-primary)' }}>
                      Expenses by category
                    </div>
                    <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                      Each color is an expense category; hover smaller segments for exact percentages.
                    </p>
                  </div>

                  {comparison.expenseCategories.length === 0 ? (
                    <div
                      style={{
                        height: 195,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: 'var(--text-muted)',
                        fontSize: 12.5,
                        background: 'var(--bg-inset)',
                        borderRadius: 8,
                      }}
                    >
                      No expenses recorded in {comparison.periodALabel} or {comparison.periodBLabel}.
                    </div>
                  ) : (
                    <>
                      <div style={{ width: '100%', height: 205 }}>
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart
                            data={comparison.expenseRows}
                            margin={{ top: 8, right: 8, left: -12, bottom: 2 }}
                            barCategoryGap="24%"
                          >
                            <CartesianGrid
                              vertical={false}
                              stroke="var(--border-divider)"
                              strokeDasharray="3 3"
                            />
                            <XAxis
                              dataKey="label"
                              axisLine={{ stroke: 'var(--border-subtle)' }}
                              tickLine={false}
                              tick={{ fill: 'var(--text-muted)', fontSize: 11.5 }}
                            />
                            <YAxis
                              domain={[0, 100]}
                              ticks={[0, 25, 50, 75, 100]}
                              tickFormatter={(v) => `${v}%`}
                              axisLine={{ stroke: 'var(--border-subtle)' }}
                              tickLine={{ stroke: 'var(--border-subtle)' }}
                              tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                              width={46}
                            />
                            <Tooltip
                              content={
                                <CategoryBreakdownTooltip
                                  categories={comparison.expenseCategories}
                                  currency={currency}
                                />
                              }
                              cursor={{ fill: 'var(--bg-hover)' }}
                            />
                            {comparison.expenseCategories.map((cat) => (
                              <Bar
                                key={cat.name}
                                dataKey={cat.name}
                                name={cat.name}
                                stackId="expensePct"
                                fill={cat.color}
                                isAnimationActive={false}
                              >
                                <LabelList
                                  dataKey={cat.name}
                                  content={(props) =>
                                    renderCategoryPctLabel(props, cat.name, cat.color, comparison.expenseRows)
                                  }
                                />
                              </Bar>
                            ))}
                          </BarChart>
                        </ResponsiveContainer>
                      </div>

                      <div
                        style={{
                          display: 'flex',
                          flexWrap: 'wrap',
                          justifyContent: 'center',
                          gap: '8px 14px',
                          marginTop: 8,
                        }}
                      >
                        {comparison.expenseCategories.map((cat) => (
                          <span
                            key={cat.name}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 6,
                              fontSize: 12,
                              color: 'var(--text-secondary)',
                            }}
                          >
                            <span
                              style={{
                                width: 10,
                                height: 10,
                                borderRadius: 2.5,
                                backgroundColor: cat.color,
                                flexShrink: 0,
                              }}
                            />
                            {cat.name}
                          </span>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
