import { useMemo, useState } from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { formatAmount } from '../lib/currency';
import type {
  BudgetCategory,
  CashFlowMeasure,
  CashFlowPoint,
  CurrencyCode,
  PeriodGranularity,
  ViewMode,
} from '../types/finance';
import { CashFlowChart } from './CashFlowChart';
import shared from './SharedStyles.module.css';

interface ReportsPageProps {
  viewMode: ViewMode;
  onChangeViewMode: (mode: ViewMode) => void;
  period: PeriodGranularity;
  onChangePeriod: (period: PeriodGranularity) => void;
  currency: CurrencyCode;
  cashFlow: CashFlowPoint[];
  budgets: BudgetCategory[];
}

interface PieSlice {
  name: string;
  valueCad: number;
  pctOfExpenses: number;
  pctOfIncome: number;
  color: string;
  groupedNames?: string[];
}

// Harmonious Nestwise palette: forest green, sage, warm ochre, muted terracotta, warm stone
const CATEGORY_COLORS = ['#1F5744', '#4B826D', '#C7983E', '#B86B58'];
const OTHERS_COLOR = '#A9A497';

// Scale monthly category spending lightly when previewing Weekly or Yearly periods
const PERIOD_SCALE: Record<PeriodGranularity, number> = {
  weekly: 0.24,
  monthly: 1,
  yearly: 11.7,
};

interface PieTooltipProps {
  active?: boolean;
  payload?: Array<{ payload?: PieSlice }>;
  currency: CurrencyCode;
}

function CategoryPieTooltip({ active, payload, currency }: PieTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const slice = payload[0]?.payload;
  if (!slice) return null;

  return (
    <div
      style={{
        backgroundColor: '#FFFFFF',
        border: '1px solid #E7E5DE',
        borderRadius: '10px',
        padding: '10px 12px',
        boxShadow: '0 8px 20px rgba(26, 41, 34, 0.08)',
        fontSize: '12.5px',
        maxWidth: 220,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontWeight: 600, color: '#1A2922' }}>
        <span
          style={{
            width: 8,
            height: 8,
            borderRadius: '50%',
            backgroundColor: slice.color,
            flexShrink: 0,
          }}
        />
        <span>{slice.name}</span>
      </div>
      <div className="tabular-nums" style={{ fontWeight: 700, fontSize: '13.5px', marginTop: 4 }}>
        {formatAmount(slice.valueCad, currency)}
      </div>
      <div className="tabular-nums" style={{ color: '#56655E', fontSize: '11.5px', marginTop: 2 }}>
        {slice.pctOfExpenses}% of spending · {slice.pctOfIncome}% of income
      </div>
      {slice.groupedNames && slice.groupedNames.length > 0 && (
        <div style={{ color: '#7D8B84', fontSize: '11px', marginTop: 4, lineHeight: 1.35 }}>
          Includes: {slice.groupedNames.join(', ')}
        </div>
      )}
    </div>
  );
}

export function ReportsPage({
  viewMode,
  onChangeViewMode,
  period,
  onChangePeriod,
  currency,
  cashFlow,
  budgets,
}: ReportsPageProps) {
  const [reportTab, setReportTab] = useState<'spending' | 'trend'>('spending');
  const [trendMeasure, setTrendMeasure] = useState<CashFlowMeasure>('expenses');

  const latestPoint = cashFlow[cashFlow.length - 1];
  const periodIncomeCad = latestPoint?.incomeCad ?? 1;
  const scale = PERIOD_SCALE[period];

  const { slices, totalExpensesCad } = useMemo(() => {
    const scoped = budgets
      .filter((b) => b.scope === viewMode)
      .map((b) => ({
        category: b.category,
        amountCad: Math.round(b.spentCad * scale),
      }))
      .sort((a, b) => b.amountCad - a.amountCad);

    const total = scoped.reduce((sum, item) => sum + item.amountCad, 0) || 1;
    const maxPrimaryCategories = 4;
    const primary = scoped.slice(0, maxPrimaryCategories);
    const rest = scoped.slice(maxPrimaryCategories);

    const built: PieSlice[] = primary.map((item, idx) => ({
      name: item.category,
      valueCad: item.amountCad,
      pctOfExpenses: Math.round((item.amountCad / total) * 100),
      pctOfIncome: Math.round((item.amountCad / periodIncomeCad) * 100),
      color: CATEGORY_COLORS[idx % CATEGORY_COLORS.length],
    }));

    if (rest.length > 0) {
      const othersAmount = rest.reduce((sum, item) => sum + item.amountCad, 0);
      built.push({
        name: 'Others',
        valueCad: othersAmount,
        pctOfExpenses: Math.round((othersAmount / total) * 100),
        pctOfIncome: Math.round((othersAmount / periodIncomeCad) * 100),
        color: OTHERS_COLOR,
        groupedNames: rest.map((r) => r.category),
      });
    }

    return { slices: built, totalExpensesCad: total };
  }, [budgets, viewMode, scale, periodIncomeCad]);

  const retainedCad = Math.max(0, periodIncomeCad - totalExpensesCad);
  const retainedPct = Math.max(0, Math.round((retainedCad / periodIncomeCad) * 100));
  const periodNoun = period === 'weekly' ? 'Weekly' : period === 'monthly' ? 'Monthly' : 'Yearly';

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
          <h1 style={{ fontSize: 24, fontWeight: 700, letterSpacing: '-0.025em' }}>Reports</h1>
          <p style={{ fontSize: 13.5, color: '#56655E', marginTop: 4 }}>
            Where {viewMode === 'household' ? 'household' : 'your personal'} income is being spent
            across categories.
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
                {p === 'weekly' ? 'Weekly' : p === 'monthly' ? 'Monthly' : 'Yearly'}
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
          >
            {(['household', 'personal'] as ViewMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => onChangeViewMode(mode)}
                style={{
                  padding: '6px 13px',
                  borderRadius: 7.5,
                  fontSize: 12.5,
                  fontWeight: viewMode === mode ? 600 : 500,
                  background: viewMode === mode ? '#FFFFFF' : 'transparent',
                  color: viewMode === mode ? '#1A2922' : '#56655E',
                }}
              >
                {mode === 'household' ? 'Household' : 'Personal'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Unified calm summary strip */}
      <section
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
          background: '#FFFFFF',
          border: '1px solid #E7E5DE',
          borderRadius: 14,
          boxShadow: '0 1px 2px rgba(26, 41, 34, 0.035)',
          overflow: 'hidden',
        }}
      >
        <div style={{ padding: '16px 20px', borderRight: '1px solid #EFEDE7' }}>
          <div style={{ fontSize: 12.5, color: '#56655E', fontWeight: 500 }}>
            {periodNoun} income
          </div>
          <div className="tabular-nums" style={{ fontSize: 22, fontWeight: 700, marginTop: 4 }}>
            {formatAmount(periodIncomeCad, currency)}
          </div>
          <div style={{ fontSize: 12, color: '#7D8B84', marginTop: 2 }}>
            {latestPoint?.periodTitle ?? 'Current period'}
          </div>
        </div>

        <div style={{ padding: '16px 20px', borderRight: '1px solid #EFEDE7' }}>
          <div style={{ fontSize: 12.5, color: '#56655E', fontWeight: 500 }}>
            Total category spending
          </div>
          <div
            className="tabular-nums"
            style={{ fontSize: 22, fontWeight: 700, color: '#A75848', marginTop: 4 }}
          >
            {formatAmount(totalExpensesCad, currency)}
          </div>
          <div className="tabular-nums" style={{ fontSize: 12, color: '#7D8B84', marginTop: 2 }}>
            {Math.round((totalExpensesCad / periodIncomeCad) * 100)}% of {periodNoun.toLowerCase()} income
          </div>
        </div>

        <div style={{ padding: '16px 20px' }}>
          <div style={{ fontSize: 12.5, color: '#56655E', fontWeight: 500 }}>
            Saved or unallocated
          </div>
          <div
            className="tabular-nums"
            style={{ fontSize: 22, fontWeight: 700, color: '#1F5744', marginTop: 4 }}
          >
            {formatAmount(retainedCad, currency)}
          </div>
          <div className="tabular-nums" style={{ fontSize: 12, color: '#1F5744', marginTop: 2 }}>
            {retainedPct}% retained
          </div>
        </div>
      </section>

      {/* Single focused report card: Pie Chart + Breakdown OR Cash-flow Trend */}
      <section className={shared.card}>
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: 12,
            flexWrap: 'wrap',
            marginBottom: 18,
          }}
        >
          <div>
            <h2 className={shared.cardTitle}>
              {reportTab === 'spending' ? 'Expense distribution' : 'Cash-flow trend'}
            </h2>
            <p className={shared.cardSubtitle}>
              {reportTab === 'spending'
                ? 'Top spending categories with remaining smaller categories grouped into Others'
                : `${periodNoun} ${trendMeasure === 'income' ? 'income' : 'expenses'} over time`}
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            {reportTab === 'trend' && (
              <div
                style={{
                  display: 'inline-flex',
                  background: '#EFEDE6',
                  border: '1px solid #E7E5DE',
                  borderRadius: 8.5,
                  padding: 2.5,
                }}
              >
                {(['income', 'expenses'] as CashFlowMeasure[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setTrendMeasure(m)}
                    style={{
                      padding: '5px 10px',
                      borderRadius: 6,
                      fontSize: 12,
                      fontWeight: trendMeasure === m ? 600 : 500,
                      background: trendMeasure === m ? '#FFFFFF' : 'transparent',
                      color: trendMeasure === m ? '#1A2922' : '#56655E',
                    }}
                  >
                    {m === 'income' ? 'Income' : 'Expenses'}
                  </button>
                ))}
              </div>
            )}

            <div
              style={{
                display: 'inline-flex',
                background: '#EFEDE6',
                border: '1px solid #E7E5DE',
                borderRadius: 8.5,
                padding: 2.5,
              }}
            >
              <button
                type="button"
                onClick={() => setReportTab('spending')}
                style={{
                  padding: '5px 11px',
                  borderRadius: 6,
                  fontSize: 12,
                  fontWeight: reportTab === 'spending' ? 600 : 500,
                  background: reportTab === 'spending' ? '#FFFFFF' : 'transparent',
                  color: reportTab === 'spending' ? '#1A2922' : '#56655E',
                }}
              >
                Category pie
              </button>
              <button
                type="button"
                onClick={() => setReportTab('trend')}
                style={{
                  padding: '5px 11px',
                  borderRadius: 6,
                  fontSize: 12,
                  fontWeight: reportTab === 'trend' ? 600 : 500,
                  background: reportTab === 'trend' ? '#FFFFFF' : 'transparent',
                  color: reportTab === 'trend' ? '#1A2922' : '#56655E',
                }}
              >
                Cash-flow trend
              </button>
            </div>
          </div>
        </div>

        {reportTab === 'spending' ? (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
              gap: 24,
              alignItems: 'center',
            }}
          >
            {/* Pie / Donut Chart */}
            <div style={{ position: 'relative', width: '100%', height: 280 }}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={slices}
                    dataKey="valueCad"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={72}
                    outerRadius={112}
                    paddingAngle={2.5}
                    stroke="#FFFFFF"
                    strokeWidth={2}
                  >
                    {slices.map((slice) => (
                      <Cell key={slice.name} fill={slice.color} />
                    ))}
                  </Pie>
                  <Tooltip content={<CategoryPieTooltip currency={currency} />} />
                </PieChart>
              </ResponsiveContainer>

              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  pointerEvents: 'none',
                }}
              >
                <span style={{ fontSize: 11.5, color: '#7D8B84', fontWeight: 500 }}>
                  Total spent
                </span>
                <span
                  className="tabular-nums"
                  style={{ fontSize: 18, fontWeight: 700, color: '#1A2922', marginTop: 2 }}
                >
                  {formatAmount(totalExpensesCad, currency)}
                </span>
              </div>
            </div>

            {/* Clean Category List */}
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              {slices.map((slice, index) => (
                <div
                  key={slice.name}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    padding: '12px 0',
                    borderBottom: index < slices.length - 1 ? '1px solid #EFEDE7' : 'none',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, minWidth: 0 }}>
                    <span
                      style={{
                        width: 10,
                        height: 10,
                        borderRadius: '50%',
                        backgroundColor: slice.color,
                        marginTop: 5,
                        flexShrink: 0,
                      }}
                    />
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 13.5, fontWeight: 600, color: '#1A2922' }}>
                        {slice.name}
                      </div>
                      <div style={{ fontSize: 12, color: '#7D8B84', marginTop: 1 }}>
                        {slice.groupedNames && slice.groupedNames.length > 0
                          ? `Includes ${slice.groupedNames.join(', ')}`
                          : `${slice.pctOfIncome}% of ${periodNoun.toLowerCase()} income`}
                      </div>
                    </div>
                  </div>

                  <div className="tabular-nums" style={{ textAlign: 'right', flexShrink: 0 }}>
                    <div style={{ fontSize: 13.5, fontWeight: 600, color: '#1A2922' }}>
                      {formatAmount(slice.valueCad, currency)}
                    </div>
                    <div style={{ fontSize: 11.5, color: '#56655E' }}>
                      {slice.pctOfExpenses}% of spending
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <CashFlowChart
            data={cashFlow}
            currency={currency}
            measure={trendMeasure}
            height={270}
          />
        )}
      </section>
    </div>
  );
}
