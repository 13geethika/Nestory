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
import { buildTransactionPieSlices, type PieSlice } from '../lib/categoryPie';
import { formatMoney } from '../lib/currency';
import { getTranslations } from '../lib/i18n';
import type {
  CashFlowMeasure,
  CashFlowPoint,
  CurrencyCode,
  LanguageCode,
  PeriodGranularity,
  PeriodSelection,
  SpaceKind,
  Transaction,
  UserCategory,
} from '../types/finance';
import { CashFlowChart } from './CashFlowChart';
import { CategorySpendingPie } from './CategorySpendingPie';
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
  periodIncome: number;
  periodExpenses: number;
  periodExpensePieSlices: PieSlice[];
  periodExpensePieTotal: number;
  trendSeries: CashFlowPoint[];
  comparisonSeries: CashFlowPoint[];
  periodTransactions: Transaction[];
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
  periodSelection,
  onChangePeriodSelection,
  availableYears,
  activePeriodLabel,
  currency,
  language,
  customCategories,
  periodIncome,
  periodExpenses,
  periodExpensePieSlices,
  periodExpensePieTotal,
  trendSeries,
  comparisonSeries,
  periodTransactions,
}: ReportsPageProps) {
  const [trendMeasure, setTrendMeasure] = useState<CashFlowMeasure>('expenses');
  const [pieMeasure, setPieMeasure] = useState<CashFlowMeasure>('expenses');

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

  const activePieSlices = pieMeasure === 'income' ? incomePie.slices : periodExpensePieSlices;
  const activePieTotal = pieMeasure === 'income' ? incomePie.totalExpenses : periodExpensePieTotal;

  const comparisonData = useMemo(
    () =>
      comparisonSeries.map((pt) => {
        const savings = pt.savings ?? 0;
        return {
          label: pt.label,
          Income: pt.income,
          Expenses: pt.expenses,
          Savings: savings,
          Unallocated: Math.max(0, pt.income - pt.expenses - savings),
        };
      }),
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
          <p style={{ fontSize: 13.5, color: '#56655E', marginTop: 4 }}>
            {space === 'personal'
              ? `Personal trends and comparisons for ${activePeriodLabel} (${currency})`
              : `${householdName ?? 'Household'} trends and comparisons for ${activePeriodLabel} (${currency})`}
          </p>
        </div>

        <PeriodControl
          value={periodSelection}
          onChange={onChangePeriodSelection}
          availableYears={availableYears}
          allowDaily={false}
        />
      </div>

      {/* Trends + Category breakdown */}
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
              <p className="tabular-nums" style={{ fontSize: 12.5, color: '#56655E', marginTop: 2 }}>
                {periodNoun} {trendMeasure === 'income' ? 'income' : 'expenses'}:{' '}
                <strong style={{ color: trendMeasure === 'income' ? '#1F5744' : '#A75848' }}>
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
                background: '#EFEDE6',
                border: '1px solid #E7E5DE',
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
                    background: trendMeasure === m ? '#FFFFFF' : 'transparent',
                    color: trendMeasure === m ? '#1A2922' : '#56655E',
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
            height={195}
          />
        </section>

        <section className={shared.card} style={{ padding: '18px 20px' }}>
          <div className={shared.cardHeader} style={{ marginBottom: 10 }}>
            <div>
              <h2 className={shared.cardTitle}>Category breakdown · {activePeriodLabel}</h2>
              <p style={{ fontSize: 12.5, color: '#56655E', marginTop: 2 }}>
                {pieMeasure === 'income' ? 'Income sources' : 'Spending share'} (small categories
                grouped under Other)
              </p>
            </div>

            <div
              style={{
                display: 'inline-flex',
                background: '#EFEDE6',
                border: '1px solid #E7E5DE',
                borderRadius: 8,
                padding: 2.5,
              }}
              role="group"
              aria-label="Category breakdown measure"
            >
              {(['expenses', 'income'] as CashFlowMeasure[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setPieMeasure(m)}
                  style={{
                    padding: '4px 9px',
                    borderRadius: 6,
                    fontSize: 11.5,
                    fontWeight: pieMeasure === m ? 600 : 500,
                    background: pieMeasure === m ? '#FFFFFF' : 'transparent',
                    color: pieMeasure === m ? '#1A2922' : '#56655E',
                  }}
                >
                  {m === 'income' ? t.income : t.expenses}
                </button>
              ))}
            </div>
          </div>

          <CategorySpendingPie
            slices={activePieSlices}
            totalExpenses={activePieTotal}
            currency={currency}
            measureLabel={pieMeasure === 'income' ? 'income' : 'expenses'}
            compact
            customCategories={customCategories}
          />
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
                <CartesianGrid vertical={false} stroke="#EEECE6" strokeDasharray="3 3" />
                <XAxis
                  dataKey="label"
                  axisLine={{ stroke: '#EAE7E0' }}
                  tickLine={false}
                  tick={{ fill: '#7D8B84', fontSize: 11.5 }}
                />
                <YAxis hide />
                <Tooltip content={<ComparisonTooltip currency={currency} />} />
                <Bar dataKey="Income" fill="#1F5744" radius={[5, 5, 0, 0]} />
                <Bar dataKey="Expenses" fill="#C7983E" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
              <thead>
                <tr
                  style={{
                    borderBottom: '1px solid #E7E5DE',
                    fontSize: 11,
                    textTransform: 'uppercase',
                    letterSpacing: '0.06em',
                    color: '#7D8B84',
                  }}
                >
                  <th style={{ padding: '6px 6px' }}>Period</th>
                  <th style={{ padding: '6px 6px', textAlign: 'right' }}>Income</th>
                  <th style={{ padding: '6px 6px', textAlign: 'right' }}>Expenses</th>
                  <th style={{ padding: '6px 6px', textAlign: 'right' }}>Savings</th>
                  <th style={{ padding: '6px 6px', textAlign: 'right' }}>Unallocated</th>
                </tr>
              </thead>
              <tbody>
                {comparisonData.map((row) => (
                  <tr key={row.label} style={{ borderBottom: '1px solid #EFEDE7' }}>
                    <td style={{ padding: '8px 6px', fontSize: 12.5, fontWeight: 600 }}>
                      {row.label}
                    </td>
                    <td
                      className="tabular-nums"
                      style={{
                        padding: '8px 6px',
                        textAlign: 'right',
                        fontSize: 12.5,
                        color: '#1F5744',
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
                        color: '#A75848',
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
                        color: '#2B8073',
                        fontWeight: 600,
                      }}
                    >
                      {formatMoney(row.Savings, currency)}
                    </td>
                    <td
                      className="tabular-nums"
                      style={{
                        padding: '8px 6px',
                        textAlign: 'right',
                        fontSize: 12.5,
                        fontWeight: 700,
                      }}
                    >
                      {formatMoney(row.Unallocated, currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}
