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
import type { PieSlice } from '../lib/categoryPie';
import { formatMoney } from '../lib/currency';
import { getTranslations } from '../lib/i18n';
import type {
  CashFlowMeasure,
  CashFlowPoint,
  CurrencyCode,
  LanguageCode,
  PeriodGranularity,
  SpaceKind,
  Transaction,
} from '../types/finance';
import { buildTransactionPieSlices } from '../lib/categoryPie';
import { CashFlowChart } from './CashFlowChart';
import { CategorySpendingPie } from './CategorySpendingPie';
import shared from './SharedStyles.module.css';

interface ReportsPageProps {
  space: SpaceKind;
  householdName?: string;
  period: PeriodGranularity;
  activePeriodLabel: string;
  currency: CurrencyCode;
  language: LanguageCode;
  periodIncome: number;
  periodExpenses: number;
  periodExpensePieSlices: PieSlice[];
  periodExpensePieTotal: number;
  cashFlow: CashFlowPoint[];
  periodTransactions: Transaction[];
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
  activePeriodLabel,
  currency,
  language,
  periodIncome,
  periodExpenses,
  periodExpensePieSlices,
  periodExpensePieTotal,
  cashFlow,
  periodTransactions,
}: ReportsPageProps) {
  const [reportTab, setReportTab] = useState<ReportTab>('trends');
  const [measure, setMeasure] = useState<CashFlowMeasure>('expenses');

  const t = getTranslations(language);
  const periodNoun = period === 'weekly' ? t.weekly : period === 'monthly' ? t.monthly : t.yearly;

  const incomePie = useMemo(() => {
    if (period === 'yearly') {
      return {
        slices: [
          {
            name: space === 'personal' ? 'Your recorded income' : 'Shared contributions',
            value: periodIncome,
            pctOfExpenses: 100,
            pctOfIncome: 100,
            color: '#1F5744',
          },
        ],
        totalExpenses: periodIncome,
      };
    }
    return buildTransactionPieSlices(periodTransactions, 'income', periodIncome, {
      maxPrimary: 4,
    });
  }, [period, space, periodIncome, periodTransactions]);

  const activeSlices = measure === 'income' ? incomePie.slices : periodExpensePieSlices;
  const activePieTotal = measure === 'income' ? incomePie.totalExpenses : periodExpensePieTotal;

  const comparisonData = useMemo(
    () =>
      cashFlow.slice(-4).map((pt) => ({
        label: pt.label,
        Income: pt.income,
        Expenses: pt.expenses,
        MoneyLeft: Math.max(0, pt.income - pt.expenses),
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
              ? `Personal trends, category breakdowns, and comparisons · ${activePeriodLabel}`
              : `${householdName ?? 'Household'} trends, category breakdowns, and comparisons · ${activePeriodLabel}`}
          </p>
        </div>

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
                {t.income} ({activePeriodLabel}): {formatMoney(periodIncome, currency)}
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
                {t.expenses} ({activePeriodLabel}): {formatMoney(periodExpenses, currency)}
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
                    ? 'Recent weeks (Oct – Nov 2026)'
                    : period === 'monthly'
                      ? 'Recent months (Jun – Nov 2026)'
                      : 'Recent years (2022 – 2026)'}{' '}
                  · Hover any point to inspect that period’s total
                </p>
              </div>
              <CashFlowChart data={cashFlow} currency={currency} measure={measure} height={280} />
            </div>
          )}

          {reportTab === 'breakdown' && (
            <div>
              <div style={{ marginBottom: 16 }}>
                <h2 className={shared.cardTitle}>
                  {activePeriodLabel} {measure === 'income' ? 'income' : 'spending'}
                </h2>
                <p className={shared.cardSubtitle}>
                  Each category’s share of {activePeriodLabel}{' '}
                  {measure === 'income' ? 'income' : 'spending'} (smaller categories grouped under
                  Other)
                </p>
              </div>

              <CategorySpendingPie
                slices={activeSlices}
                totalExpenses={activePieTotal}
                currency={currency}
                centerLabel={activePeriodLabel}
                measureLabel={measure === 'income' ? 'income' : 'expenses'}
              />
            </div>
          )}

          {reportTab === 'comparison' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
              <div>
                <h2 className={shared.cardTitle}>{periodNoun} period comparison</h2>
                <p className={shared.cardSubtitle}>
                  Income, expenses, and money left across recent{' '}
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
                      <th style={{ padding: '8px 6px', textAlign: 'right' }}>Money left</th>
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
                          {formatMoney(row.MoneyLeft, currency)}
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
