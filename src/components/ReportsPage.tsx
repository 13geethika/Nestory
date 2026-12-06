import { useMemo, useState } from 'react';
import { buildCategoryPieSlices } from '../lib/categoryPie';
import { formatMoney } from '../lib/currency';
import type { DerivedMetrics } from '../lib/financeSelectors';
import { getTranslations } from '../lib/i18n';
import type {
  CashFlowMeasure,
  CashFlowPoint,
  CurrencyCode,
  LanguageCode,
  PeriodGranularity,
  ViewMode,
} from '../types/finance';
import { CashFlowChart } from './CashFlowChart';
import { CategorySpendingPie } from './CategorySpendingPie';
import shared from './SharedStyles.module.css';

interface ReportsPageProps {
  viewMode: ViewMode;
  onChangeViewMode: (mode: ViewMode) => void;
  period: PeriodGranularity;
  onChangePeriod: (period: PeriodGranularity) => void;
  currency: CurrencyCode;
  language: LanguageCode;
  metrics: DerivedMetrics;
  cashFlow: CashFlowPoint[];
}

const PERIOD_SCALE: Record<PeriodGranularity, number> = {
  weekly: 0.24,
  monthly: 1,
  yearly: 11.7,
};

export function ReportsPage({
  viewMode,
  onChangeViewMode,
  period,
  onChangePeriod,
  currency,
  language,
  metrics,
  cashFlow,
}: ReportsPageProps) {
  const [reportTab, setReportTab] = useState<'spending' | 'trend'>('spending');
  const [trendMeasure, setTrendMeasure] = useState<CashFlowMeasure>('expenses');

  const t = getTranslations(language);
  const latestPoint = cashFlow[cashFlow.length - 1];
  const periodIncome = latestPoint?.income ?? (metrics.income || 1);

  const { slices, totalExpenses } = useMemo(
    () =>
      buildCategoryPieSlices(metrics.categoryBudgets, viewMode, periodIncome, {
        scale: PERIOD_SCALE[period],
        maxPrimary: 4,
      }),
    [metrics.categoryBudgets, viewMode, periodIncome, period]
  );

  const retained = Math.max(0, periodIncome - totalExpenses);
  const retainedPct = periodIncome > 0 ? Math.max(0, Math.round((retained / periodIncome) * 100)) : 0;
  const periodNoun = period === 'weekly' ? t.weekly : period === 'monthly' ? t.monthly : t.yearly;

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
            Where {viewMode === 'household' ? 'household' : 'your personal'} income is being spent
            across categories ({currency}).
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
                {p === 'weekly' ? t.weekly : p === 'monthly' ? t.monthly : t.yearly}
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
                {mode === 'household' ? t.householdView : t.personalView}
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
            {periodNoun} {t.income.toLowerCase()}
          </div>
          <div className="tabular-nums" style={{ fontSize: 22, fontWeight: 700, marginTop: 4 }}>
            {formatMoney(periodIncome, currency)}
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
            {formatMoney(totalExpenses, currency)}
          </div>
          <div className="tabular-nums" style={{ fontSize: 12, color: '#7D8B84', marginTop: 2 }}>
            {periodIncome > 0 ? Math.round((totalExpenses / periodIncome) * 100) : 0}% of{' '}
            {periodNoun.toLowerCase()} income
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
            {formatMoney(retained, currency)}
          </div>
          <div className="tabular-nums" style={{ fontSize: 12, color: '#1F5744', marginTop: 2 }}>
            {retainedPct}% retained
          </div>
        </div>
      </section>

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
                : `${periodNoun} ${trendMeasure === 'income' ? t.income : t.expenses} over time`}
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
                    {m === 'income' ? t.income : t.expenses}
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
          <CategorySpendingPie
            slices={slices}
            totalExpenses={totalExpenses}
            currency={currency}
            periodLabel={periodNoun.toLowerCase()}
          />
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
