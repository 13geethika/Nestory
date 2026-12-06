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
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { MONTH_OPTIONS } from '../data/sampleData';
import {
  buildCategoryPieSlices,
  buildTransactionPieSlices,
  buildYearlyCategoryPieSlices,
  type YearOption,
} from '../lib/categoryPie';
import { formatMoney } from '../lib/currency';
import type { DerivedMetrics } from '../lib/financeSelectors';
import { getTranslations } from '../lib/i18n';
import type {
  CashFlowMeasure,
  CashFlowPoint,
  CurrencyCode,
  LanguageCode,
  MonthKey,
  PeriodGranularity,
  SpaceKind,
  Transaction,
} from '../types/finance';
import { CashFlowChart } from './CashFlowChart';
import { CategorySpendingPie } from './CategorySpendingPie';
import shared from './SharedStyles.module.css';

interface ReportsPageProps {
  space: SpaceKind;
  householdName?: string;
  period: PeriodGranularity;
  onChangePeriod: (period: PeriodGranularity) => void;
  selectedMonth: MonthKey;
  onChangeMonth: (month: MonthKey) => void;
  currency: CurrencyCode;
  language: LanguageCode;
  metrics: DerivedMetrics;
  cashFlow: CashFlowPoint[];
  visibleTransactions: Transaction[];
}

type ReportTab = 'trends' | 'breakdown' | 'comparison';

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
        backgroundColor: '#FFFFFF',
        border: '1px solid #E7E5DE',
        borderRadius: 10,
        padding: '9px 12px',
        boxShadow: '0 8px 20px rgba(26, 41, 34, 0.08)',
        fontSize: '12.5px',
      }}
    >
      <div style={{ fontWeight: 600, color: '#1A2922', marginBottom: 4 }}>{label}</div>
      {payload.map((entry) => (
        <div
          key={entry.name}
          style={{ display: 'flex', justifyContent: 'space-between', gap: 14, marginTop: 2 }}
        >
          <span style={{ color: '#56655E' }}>{entry.name}</span>
          <span className="tabular-nums" style={{ fontWeight: 600, color: '#1A2922' }}>
            {formatMoney(entry.value ?? 0, currency)}
          </span>
        </div>
      ))}
    </div>
  );
}

export function ReportsPage({
  space,
  householdName,
  period,
  onChangePeriod,
  selectedMonth,
  onChangeMonth,
  currency,
  language,
  metrics,
  cashFlow,
  visibleTransactions,
}: ReportsPageProps) {
  const [reportTab, setReportTab] = useState<ReportTab>('trends');
  const [measure, setMeasure] = useState<CashFlowMeasure>('expenses');
  const [selectedYear, setSelectedYear] = useState<YearOption>('2026');

  const t = getTranslations(language);
  const currentMonthIdx = MONTH_OPTIONS.findIndex((m) => m.key === selectedMonth);
  const activeMonthLabel = MONTH_OPTIONS[currentMonthIdx]?.label ?? 'November 2026';

  const latestPoint = cashFlow[cashFlow.length - 1];
  const weeklyIncome = latestPoint?.income ?? Math.round(metrics.income * 0.24);
  const weeklyScale = 0.24;

  const yearlyData = useMemo(
    () =>
      buildYearlyCategoryPieSlices({
        space,
        year: selectedYear,
        currencyMultiplier: currency === 'INR' && space === 'personal' ? 62 : 1,
        maxPrimary: 4,
      }),
    [space, selectedYear, currency]
  );

  const monthlyExpensePie = useMemo(
    () =>
      buildCategoryPieSlices(metrics.categoryBudgets, space, metrics.income, {
        scale: 1,
        maxPrimary: 4,
      }),
    [metrics.categoryBudgets, space, metrics.income]
  );

  const weeklyExpensePie = useMemo(
    () =>
      buildCategoryPieSlices(metrics.categoryBudgets, space, weeklyIncome, {
        scale: weeklyScale,
        maxPrimary: 4,
      }),
    [metrics.categoryBudgets, space, weeklyIncome]
  );

  const monthlyIncomePie = useMemo(
    () =>
      buildTransactionPieSlices(visibleTransactions, 'income', metrics.income, {
        scale: 1,
        maxPrimary: 4,
      }),
    [visibleTransactions, metrics.income]
  );

  const weeklyIncomePie = useMemo(
    () =>
      buildTransactionPieSlices(visibleTransactions, 'income', weeklyIncome, {
        scale: weeklyScale,
        maxPrimary: 4,
      }),
    [visibleTransactions, weeklyIncome]
  );

  const headerIncome =
    period === 'yearly'
      ? yearlyData.totalIncome
      : period === 'weekly'
        ? weeklyIncome
        : metrics.income;

  const headerExpenses =
    period === 'yearly'
      ? yearlyData.totalExpenses
      : period === 'weekly'
        ? weeklyExpensePie.totalExpenses
        : monthlyExpensePie.totalExpenses;

  const activeSlices =
    measure === 'income'
      ? period === 'yearly'
        ? [
            {
              name: space === 'personal' ? 'Your income' : 'Shared contributions',
              value: yearlyData.totalIncome,
              pctOfExpenses: 100,
              pctOfIncome: 100,
              color: '#1F5744',
            },
          ]
        : period === 'weekly'
          ? weeklyIncomePie.slices
          : monthlyIncomePie.slices
      : period === 'yearly'
        ? yearlyData.slices
        : period === 'weekly'
          ? weeklyExpensePie.slices
          : monthlyExpensePie.slices;

  const activePieTotal = measure === 'income' ? headerIncome : headerExpenses;
  const periodNoun = period === 'weekly' ? t.weekly : period === 'monthly' ? t.monthly : t.yearly;
  const activePeriodBadge =
    period === 'yearly'
      ? selectedYear
      : period === 'monthly'
        ? activeMonthLabel
        : 'Week of Nov 23, 2026';

  const comparisonData = useMemo(
    () =>
      cashFlow.slice(-4).map((pt) => ({
        label: pt.label,
        Income: pt.income,
        Expenses: pt.expenses,
        Saved: Math.max(0, pt.income - pt.expenses),
      })),
    [cashFlow]
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-end',
          justifyContent: 'space-between',
          gap: 16,
          flexWrap: 'wrap',
        }}
      >
        <div>
          <h1 style={{ fontSize: 24, fontWeight: 700, letterSpacing: '-0.025em' }}>
            {t.navReports}
          </h1>
          <p style={{ fontSize: 13.5, color: '#56655E', marginTop: 4 }}>
            {space === 'personal'
              ? `Personal trends, category breakdowns, and period comparisons (${currency}).`
              : `${householdName ?? 'Household'} trends, category breakdowns, and period comparisons (${currency}).`}
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <div
            style={{
              display: 'inline-flex',
              background: '#EFEDE6',
              border: '1px solid #E7E5DE',
              borderRadius: 10,
              padding: 3,
            }}
            role="tablist"
            aria-label="Report sections"
          >
            {(
              [
                { id: 'trends', label: 'Trends' },
                { id: 'breakdown', label: 'Category breakdown' },
                { id: 'comparison', label: 'Period comparison' },
              ] as { id: ReportTab; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={reportTab === tab.id}
                onClick={() => setReportTab(tab.id)}
                style={{
                  padding: '6px 12px',
                  borderRadius: 7.5,
                  fontSize: 12.5,
                  fontWeight: reportTab === tab.id ? 600 : 500,
                  background: reportTab === tab.id ? '#FFFFFF' : 'transparent',
                  color: reportTab === tab.id ? '#1A2922' : '#56655E',
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div
            style={{
              display: 'inline-flex',
              background: '#EFEDE6',
              border: '1px solid #E7E5DE',
              borderRadius: 10,
              padding: 3,
            }}
            role="group"
            aria-label="Period"
          >
            {(['weekly', 'monthly', 'yearly'] as PeriodGranularity[]).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => onChangePeriod(p)}
                style={{
                  padding: '6px 11px',
                  borderRadius: 7.5,
                  fontSize: 12.5,
                  fontWeight: period === p ? 600 : 500,
                  background: period === p ? '#FFFFFF' : 'transparent',
                  color: period === p ? '#1A2922' : '#56655E',
                }}
              >
                {p === 'weekly' ? t.weekly : p === 'monthly' ? t.monthly : t.yearly}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Single primary chart at a time */}
      <section className={shared.card} style={{ padding: 0, overflow: 'hidden' }}>
        {reportTab !== 'comparison' && (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              borderBottom: '1px solid #E7E5DE',
              background: '#FAFAF7',
            }}
            role="tablist"
            aria-label="Measure selector"
          >
            <button
              type="button"
              role="tab"
              aria-selected={measure === 'income'}
              onClick={() => setMeasure('income')}
              style={{
                padding: '13px 18px',
                textAlign: 'center',
                fontSize: 14,
                fontWeight: measure === 'income' ? 700 : 500,
                color: measure === 'income' ? '#1F5744' : '#7D8B84',
                borderBottom:
                  measure === 'income' ? '2.5px solid #1F5744' : '2.5px solid transparent',
                background: measure === 'income' ? '#FFFFFF' : 'transparent',
              }}
            >
              <span className="tabular-nums">
                {t.income} ({activePeriodBadge}): {formatMoney(headerIncome, currency)}
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={measure === 'expenses'}
              onClick={() => setMeasure('expenses')}
              style={{
                padding: '13px 18px',
                textAlign: 'center',
                fontSize: 14,
                fontWeight: measure === 'expenses' ? 700 : 500,
                color: measure === 'expenses' ? '#A75848' : '#7D8B84',
                borderBottom:
                  measure === 'expenses' ? '2.5px solid #A75848' : '2.5px solid transparent',
                background: measure === 'expenses' ? '#FFFFFF' : 'transparent',
              }}
            >
              <span className="tabular-nums">
                {t.expenses} ({activePeriodBadge}): {formatMoney(headerExpenses, currency)}
              </span>
            </button>
          </div>
        )}

        <div style={{ padding: '22px 24px' }}>
          {reportTab === 'trends' && (
            <div>
              <div style={{ marginBottom: 14 }}>
                <h2 className={shared.cardTitle}>
                  {periodNoun} {measure === 'income' ? 'income' : 'expense'} trend
                </h2>
                <p className={shared.cardSubtitle}>
                  {period === 'weekly'
                    ? 'Last 6 weeks (Oct – Nov 2026)'
                    : period === 'monthly'
                      ? 'Last 6 months (Jun – Nov 2026)'
                      : 'Last 5 years (2022 – 2026)'}{' '}
                  · Hover any point to inspect that period’s total
                </p>
              </div>
              <CashFlowChart data={cashFlow} currency={currency} measure={measure} height={280} />
            </div>
          )}

          {reportTab === 'breakdown' && (
            <div>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  flexWrap: 'wrap',
                  marginBottom: 16,
                }}
              >
                <div>
                  <h2 className={shared.cardTitle}>
                    {period === 'yearly'
                      ? `${selectedYear} ${measure === 'income' ? 'income' : 'spending'}`
                      : period === 'monthly'
                        ? `${activeMonthLabel} ${measure === 'income' ? 'income' : 'spending'}`
                        : `Weekly ${measure === 'income' ? 'income' : 'spending'}`}
                  </h2>
                  <p className={shared.cardSubtitle}>
                    {period === 'yearly'
                      ? `Each category’s share of ${selectedYear} total (smaller categories grouped under Other)`
                      : period === 'monthly'
                        ? `Each category’s share of ${activeMonthLabel} total (smaller categories grouped under Other)`
                        : 'Weekly category estimate (smaller categories grouped under Other)'}
                  </p>
                </div>

                {period === 'monthly' && (
                  <div
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      background: '#FAFAF7',
                      border: '1px solid #E7E5DE',
                      borderRadius: 8,
                      padding: '3px 6px',
                    }}
                  >
                    <button
                      type="button"
                      disabled={currentMonthIdx >= MONTH_OPTIONS.length - 1}
                      onClick={() => onChangeMonth(MONTH_OPTIONS[currentMonthIdx + 1].key)}
                      aria-label="Previous month"
                      style={{
                        width: 22,
                        height: 22,
                        display: 'grid',
                        placeItems: 'center',
                        color:
                          currentMonthIdx >= MONTH_OPTIONS.length - 1 ? '#C7C4BA' : '#56655E',
                      }}
                    >
                      <ChevronLeft size={14} />
                    </button>
                    <span style={{ fontSize: 12.5, fontWeight: 600, padding: '0 4px' }}>
                      {activeMonthLabel}
                    </span>
                    <button
                      type="button"
                      disabled={currentMonthIdx <= 0}
                      onClick={() => onChangeMonth(MONTH_OPTIONS[currentMonthIdx - 1].key)}
                      aria-label="Next month"
                      style={{
                        width: 22,
                        height: 22,
                        display: 'grid',
                        placeItems: 'center',
                        color: currentMonthIdx <= 0 ? '#C7C4BA' : '#56655E',
                      }}
                    >
                      <ChevronRight size={14} />
                    </button>
                  </div>
                )}

                {period === 'yearly' && (
                  <div
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      background: '#FAFAF7',
                      border: '1px solid #E7E5DE',
                      borderRadius: 8,
                      padding: '3px',
                    }}
                    role="group"
                    aria-label="Select year"
                  >
                    {(['2026', '2025'] as YearOption[]).map((yr) => (
                      <button
                        key={yr}
                        type="button"
                        onClick={() => setSelectedYear(yr)}
                        style={{
                          padding: '4px 10px',
                          borderRadius: 6,
                          fontSize: 12.5,
                          fontWeight: selectedYear === yr ? 600 : 500,
                          background: selectedYear === yr ? '#FFFFFF' : 'transparent',
                          color: selectedYear === yr ? '#1A2922' : '#56655E',
                          boxShadow:
                            selectedYear === yr ? '0 1px 2px rgba(26,41,34,0.06)' : 'none',
                        }}
                      >
                        {yr}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <CategorySpendingPie
                slices={activeSlices}
                totalExpenses={activePieTotal}
                currency={currency}
                centerLabel={
                  period === 'yearly'
                    ? `${selectedYear} total`
                    : measure === 'income'
                      ? t.income
                      : t.expenses
                }
                measureLabel={measure === 'income' ? 'income' : 'expenses'}
              />
            </div>
          )}

          {reportTab === 'comparison' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
              <div>
                <h2 className={shared.cardTitle}>{periodNoun} period comparison</h2>
                <p className={shared.cardSubtitle}>
                  Side-by-side comparison of income vs. expenses across recent{' '}
                  {period === 'weekly' ? 'weeks' : period === 'monthly' ? 'months' : 'years'}
                </p>
              </div>

              <div style={{ width: '100%', height: 250 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={comparisonData} margin={{ top: 10, right: 12, left: 0, bottom: 4 }}>
                    <CartesianGrid vertical={false} stroke="#EEECE6" strokeDasharray="3 3" />
                    <XAxis
                      dataKey="label"
                      axisLine={{ stroke: '#EAE7E0' }}
                      tickLine={false}
                      tick={{ fill: '#7D8B84', fontSize: 12 }}
                    />
                    <YAxis hide />
                    <Tooltip content={<ComparisonTooltip currency={currency} />} />
                    <Bar dataKey="Income" fill="#1F5744" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="Expenses" fill="#C7983E" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                  <thead>
                    <tr
                      style={{
                        borderBottom: '1px solid #E7E5DE',
                        fontSize: 11.5,
                        textTransform: 'uppercase',
                        letterSpacing: '0.06em',
                        color: '#7D8B84',
                      }}
                    >
                      <th style={{ padding: '8px 6px' }}>Period</th>
                      <th style={{ padding: '8px 6px', textAlign: 'right' }}>Income</th>
                      <th style={{ padding: '8px 6px', textAlign: 'right' }}>Expenses</th>
                      <th style={{ padding: '8px 6px', textAlign: 'right' }}>Net saved</th>
                    </tr>
                  </thead>
                  <tbody>
                    {comparisonData.map((row) => (
                      <tr key={row.label} style={{ borderBottom: '1px solid #EFEDE7' }}>
                        <td style={{ padding: '10px 6px', fontWeight: 600 }}>{row.label}</td>
                        <td
                          className="tabular-nums"
                          style={{
                            padding: '10px 6px',
                            textAlign: 'right',
                            color: '#1F5744',
                            fontWeight: 600,
                          }}
                        >
                          {formatMoney(row.Income, currency)}
                        </td>
                        <td
                          className="tabular-nums"
                          style={{
                            padding: '10px 6px',
                            textAlign: 'right',
                            color: '#A75848',
                            fontWeight: 600,
                          }}
                        >
                          {formatMoney(row.Expenses, currency)}
                        </td>
                        <td
                          className="tabular-nums"
                          style={{ padding: '10px 6px', textAlign: 'right', fontWeight: 700 }}
                        >
                          {formatMoney(row.Saved, currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
