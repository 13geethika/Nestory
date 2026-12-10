import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { getIconComponent, resolveCategoryVisual } from '../lib/categoryRegistry';
import { formatMoney } from '../lib/currency';
import type { BudgetPerformanceStatus, PeriodBudgetPerformance } from '../lib/financeSelectors';
import { getTranslations } from '../lib/i18n';
import type {
  CashFlowMeasure,
  CashFlowPoint,
  CurrencyCode,
  LanguageCode,
  PeriodGranularity,
  PeriodSelection,
  SpaceKind,
  UserCategory,
} from '../types/finance';
import { CashFlowChart } from './CashFlowChart';
import { PeriodControl } from './PeriodControl';
import shared from './SharedStyles.module.css';

interface ReportsPageProps {
  space: SpaceKind;
  householdName?: string;
  periodSelection: PeriodSelection;
  onChangePeriodSelection: (next: PeriodSelection) => void;
  availableYears: string[];
  activePeriodLabel: string;
  currency: CurrencyCode;
  language: LanguageCode;
  customCategories: UserCategory[];
  isDark?: boolean;
  periodIncome: number;
  periodExpenses: number;
  budgetPerformance: PeriodBudgetPerformance;
  trendSeries: CashFlowPoint[];
  comparisonSeries: CashFlowPoint[];
}

interface ComparisonTooltipProps {
  active?: boolean;
  payload?: Array<{ name?: string; value?: number; color?: string }>;
  label?: string;
  currency: CurrencyCode;
}

function ComparisonTooltip({ active, payload, label, currency }: ComparisonTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div
      style={{
        backgroundColor: 'var(--bg-surface)',
        border: '1px solid var(--border-subtle)',
        borderRadius: 10,
        padding: '9px 12px',
        boxShadow: 'var(--shadow-popover)',
        fontSize: '12.5px',
      }}
    >
      <div style={{ fontWeight: 600, color: 'var(--text-primary)', marginBottom: 4 }}>{label}</div>
      {payload.map((entry) => (
        <div
          key={entry.name}
          style={{ display: 'flex', justifyContent: 'space-between', gap: 14, marginTop: 2 }}
        >
          <span style={{ color: 'var(--text-secondary)' }}>{entry.name}</span>
          <span className="tabular-nums" style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
            {formatMoney(entry.value ?? 0, currency)}
          </span>
        </div>
      ))}
    </div>
  );
}

function getStatusColors(status: BudgetPerformanceStatus) {
  if (status === 'Over limit') {
    return {
      fillClass: shared.progressFillTerracotta,
      badgeBg: 'var(--accent-terracotta-soft)',
      badgeColor: 'var(--accent-terracotta)',
      badgeBorder: 'var(--accent-terracotta-border)',
      textColor: 'var(--accent-terracotta)',
    };
  }
  if (status === 'Near limit') {
    return {
      fillClass: shared.progressFillOchre,
      badgeBg: 'var(--accent-ochre-soft)',
      badgeColor: 'var(--accent-ochre-deep)',
      badgeBorder: 'var(--accent-ochre-border)',
      textColor: 'var(--accent-ochre-deep)',
    };
  }
  return {
    fillClass: shared.progressFillForest,
    badgeBg: 'var(--accent-forest-soft)',
    badgeColor: 'var(--accent-forest)',
    badgeBorder: 'var(--accent-forest-border)',
    textColor: 'var(--accent-forest)',
  };
}

export function ReportsPage({
  space,
  householdName,
  periodSelection,
  onChangePeriodSelection,
  availableYears,
  activePeriodLabel,
  currency,
  language,
  customCategories,
  isDark = false,
  periodIncome,
  periodExpenses,
  budgetPerformance,
  trendSeries,
  comparisonSeries,
}: ReportsPageProps) {
  const [trendMeasure, setTrendMeasure] = useState<CashFlowMeasure>('expenses');

  const t = getTranslations(language);
  const period = periodSelection.granularity;

  const periodNounMap: Record<PeriodGranularity, string> = {
    daily: 'Daily',
    weekly: t.weekly,
    monthly: t.monthly,
    yearly: t.yearly,
    custom: 'Custom period',
  };
  const periodNoun = periodNounMap[period];

  const comparisonData = useMemo(
    () =>
      comparisonSeries.map((pt) => ({
        label: pt.label,
        Income: pt.income,
        Expenses: pt.expenses,
        Savings: pt.income - pt.expenses,
      })),
    [comparisonSeries]
  );

  const comparisonSubtitle =
    period === 'weekly'
      ? `4-week comparison through ${activePeriodLabel}`
      : period === 'monthly'
        ? `4-month comparison through ${activePeriodLabel}`
        : period === 'yearly'
          ? `Multi-year comparison through ${activePeriodLabel}`
          : `Selected range (${activePeriodLabel}) vs prior equal period`;

  const overallColors = getStatusColors(budgetPerformance.overallStatus);
  const overallOver = budgetPerformance.totalRemaining < 0;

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
          allowDaily={false}
        />
      </div>

      {/* Trends + Budget performance */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))',
          gap: 16,
          alignItems: 'stretch',
        }}
      >
        <section className={shared.card} style={{ padding: '18px 20px' }}>
          <div className={shared.cardHeader} style={{ marginBottom: 10 }}>
            <div>
              <h2 className={shared.cardTitle}>Trends · {activePeriodLabel}</h2>
              <p className="tabular-nums" style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 2 }}>
                {periodNoun} {trendMeasure === 'income' ? 'income' : 'expenses'}:{' '}
                <strong
                  style={{
                    color:
                      trendMeasure === 'income'
                        ? 'var(--accent-forest)'
                        : 'var(--accent-terracotta)',
                  }}
                >
                  {formatMoney(
                    trendMeasure === 'income' ? periodIncome : periodExpenses,
                    currency
                  )}
                </strong>
              </p>
            </div>

            <div
              style={{
                display: 'inline-flex',
                background: 'var(--bg-segmented)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 8,
                padding: 2.5,
              }}
              role="group"
              aria-label="Trend measure"
            >
              {(['expenses', 'income'] as CashFlowMeasure[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setTrendMeasure(m)}
                  style={{
                    padding: '4px 9px',
                    borderRadius: 6,
                    fontSize: 11.5,
                    fontWeight: trendMeasure === m ? 600 : 500,
                    background: trendMeasure === m ? 'var(--bg-surface)' : 'transparent',
                    color: trendMeasure === m ? 'var(--text-primary)' : 'var(--text-secondary)',
                  }}
                >
                  {m === 'income' ? t.income : t.expenses}
                </button>
              ))}
            </div>
          </div>

          <CashFlowChart
            data={trendSeries}
            currency={currency}
            measure={trendMeasure}
            height={215}
          />
        </section>

        <section
          className={shared.card}
          style={{
            padding: '18px 20px',
            display: 'flex',
            flexDirection: 'column',
            gap: 14,
          }}
        >
          <div className={shared.cardHeader} style={{ marginBottom: 0 }}>
            <div>
              <h2 className={shared.cardTitle}>Budget performance · {activePeriodLabel}</h2>
              <p className={shared.cardSubtitle}>{budgetPerformance.scaleNote}</p>
            </div>
            {budgetPerformance.categories.length > 0 && (
              <span
                style={{
                  padding: '2px 9px',
                  borderRadius: 999,
                  fontSize: 11,
                  fontWeight: 600,
                  background: overallColors.badgeBg,
                  color: overallColors.badgeColor,
                  border: `1px solid ${overallColors.badgeBorder}`,
                  whiteSpace: 'nowrap',
                }}
              >
                {budgetPerformance.overallStatus}
              </span>
            )}
          </div>

          {budgetPerformance.categories.length === 0 ? (
            <div style={{ padding: '20px 0', fontSize: 13, color: 'var(--text-secondary)' }}>
              No spending limits set yet. Add category limits in Budgets to track performance here.
            </div>
          ) : (
            <>
              {/* Overall budget summary */}
              <div
                style={{
                  padding: '11px 13px',
                  borderRadius: 10,
                  background: 'var(--bg-field)',
                  border: '1px solid var(--border-subtle)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                }}
              >
                <div
                  className="tabular-nums"
                  style={{
                    display: 'flex',
                    alignItems: 'baseline',
                    justifyContent: 'space-between',
                    gap: 10,
                    flexWrap: 'wrap',
                  }}
                >
                  <span style={{ fontSize: 13, color: 'var(--text-primary)' }}>
                    <strong>{formatMoney(budgetPerformance.totalSpentInBudgeted, currency)}</strong>{' '}
                    <span style={{ color: 'var(--text-secondary)' }}>
                      spent of {formatMoney(budgetPerformance.totalBudgetLimit, currency)} budgeted
                    </span>
                  </span>
                  <span
                    style={{
                      fontSize: 12.5,
                      fontWeight: 600,
                      color: overallColors.textColor,
                    }}
                  >
                    {overallOver
                      ? `${formatMoney(Math.abs(budgetPerformance.totalRemaining), currency)} over limit`
                      : `${formatMoney(budgetPerformance.totalRemaining, currency)} remaining`}
                  </span>
                </div>

                <div className={shared.progressTrack} style={{ height: 7 }}>
                  <div
                    className={overallColors.fillClass}
                    style={{ width: `${Math.min(100, budgetPerformance.overallPct)}%` }}
                  />
                </div>

                <div
                  className="tabular-nums"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    fontSize: 11.5,
                    color: 'var(--text-secondary)',
                    flexWrap: 'wrap',
                  }}
                >
                  <span>{budgetPerformance.overallPct}% of total budget used</span>
                  <span>
                    {budgetPerformance.onTrackCount} On track · {budgetPerformance.nearLimitCount}{' '}
                    Near limit · {budgetPerformance.overLimitCount} Over limit
                  </span>
                </div>
              </div>

              {/* Per-category horizontal progress bars */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
                {budgetPerformance.categories.map((cat) => {
                  const colors = getStatusColors(cat.status);
                  const visual = resolveCategoryVisual(cat.category, customCategories, isDark);
                  const CatIcon = getIconComponent(visual.icon);
                  const isOverCat = cat.remaining < 0;
                  const fillWidth = Math.min(100, Math.max(0, cat.pct));

                  return (
                    <div key={cat.id} style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 10,
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
                          <CatIcon size={14} color={visual.color} style={{ flexShrink: 0 }} />
                          <span
                            style={{
                              fontSize: 13,
                              fontWeight: 600,
                              color: 'var(--text-primary)',
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                            }}
                          >
                            {cat.category}
                          </span>
                        </div>

                        <div
                          className="tabular-nums"
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 8,
                            flexShrink: 0,
                          }}
                        >
                          <span style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                            <strong style={{ color: 'var(--text-primary)' }}>
                              {formatMoney(cat.spent, currency)}
                            </strong>{' '}
                            / {formatMoney(cat.limit, currency)}
                          </span>
                          <span
                            style={{
                              padding: '1.5px 7px',
                              borderRadius: 999,
                              fontSize: 11,
                              fontWeight: 600,
                              background: colors.badgeBg,
                              color: colors.badgeColor,
                              border: `1px solid ${colors.badgeBorder}`,
                            }}
                          >
                            {cat.status}
                          </span>
                        </div>
                      </div>

                      <div className={shared.progressTrack} style={{ height: 6 }}>
                        <div className={colors.fillClass} style={{ width: `${fillWidth}%` }} />
                      </div>

                      <div
                        className="tabular-nums"
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 8,
                          fontSize: 11.5,
                        }}
                      >
                        <span style={{ color: 'var(--text-muted)' }}>
                          {cat.pct}% used · near limit at {cat.nearThreshold}%
                        </span>
                        <span style={{ fontWeight: 600, color: colors.textColor }}>
                          {isOverCat
                            ? `${formatMoney(Math.abs(cat.remaining), currency)} over limit`
                            : `${formatMoney(cat.remaining, currency)} remaining`}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </section>
      </div>

      {/* Period comparison */}
      <section className={shared.card} style={{ padding: '18px 20px' }}>
        <div className={shared.cardHeader} style={{ marginBottom: 12 }}>
          <div>
            <h2 className={shared.cardTitle}>Period comparison</h2>
            <p className={shared.cardSubtitle}>{comparisonSubtitle}</p>
          </div>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
            gap: 20,
            alignItems: 'center',
          }}
        >
          <div style={{ width: '100%', height: 185 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={comparisonData} margin={{ top: 8, right: 8, left: 0, bottom: 2 }}>
                <CartesianGrid vertical={false} stroke="var(--border-divider)" strokeDasharray="3 3" />
                <XAxis
                  dataKey="label"
                  axisLine={{ stroke: 'var(--border-subtle)' }}
                  tickLine={false}
                  tick={{ fill: 'var(--text-muted)', fontSize: 11.5 }}
                />
                <YAxis hide />
                <Tooltip content={<ComparisonTooltip currency={currency} />} />
                <Bar
                  dataKey="Income"
                  fill={isDark ? '#3FA87B' : '#1F5744'}
                  radius={[5, 5, 0, 0]}
                />
                <Bar
                  dataKey="Expenses"
                  fill={isDark ? '#E0B354' : '#C7983E'}
                  radius={[5, 5, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
              <thead>
                <tr
                  style={{
                    borderBottom: '1px solid var(--border-subtle)',
                    fontSize: 11,
                    textTransform: 'uppercase',
                    letterSpacing: '0.06em',
                    color: 'var(--text-muted)',
                  }}
                >
                  <th style={{ padding: '6px 6px' }}>Period</th>
                  <th style={{ padding: '6px 6px', textAlign: 'right' }}>Income</th>
                  <th style={{ padding: '6px 6px', textAlign: 'right' }}>Expenses</th>
                  <th style={{ padding: '6px 6px', textAlign: 'right' }}>Savings</th>
                </tr>
              </thead>
              <tbody>
                {comparisonData.map((row) => {
                  const overspent = row.Savings < 0;
                  return (
                    <tr key={row.label} style={{ borderBottom: '1px solid var(--border-divider)' }}>
                      <td style={{ padding: '8px 6px', fontSize: 12.5, fontWeight: 600 }}>
                        {row.label}
                      </td>
                      <td
                        className="tabular-nums"
                        style={{
                          padding: '8px 6px',
                          textAlign: 'right',
                          fontSize: 12.5,
                          color: 'var(--accent-forest)',
                          fontWeight: 600,
                        }}
                      >
                        {formatMoney(row.Income, currency)}
                      </td>
                      <td
                        className="tabular-nums"
                        style={{
                          padding: '8px 6px',
                          textAlign: 'right',
                          fontSize: 12.5,
                          color: 'var(--accent-terracotta)',
                          fontWeight: 600,
                        }}
                      >
                        {formatMoney(row.Expenses, currency)}
                      </td>
                      <td
                        className="tabular-nums"
                        style={{
                          padding: '8px 6px',
                          textAlign: 'right',
                          fontSize: 12.5,
                          fontWeight: 700,
                          color: overspent ? 'var(--accent-terracotta)' : 'var(--accent-forest)',
                        }}
                      >
                        {overspent
                          ? `-${formatMoney(Math.abs(row.Savings), currency)}`
                          : formatMoney(row.Savings, currency)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}
