import { useMemo, useState } from 'react';
import { buildCategoryPieSlices, buildTransactionPieSlices } from '../lib/categoryPie';
import { formatMoney } from '../lib/currency';
import type { DerivedMetrics } from '../lib/financeSelectors';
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
import { CashFlowChart } from './CashFlowChart';
import { CategorySpendingPie } from './CategorySpendingPie';
import shared from './SharedStyles.module.css';

interface ReportsPageProps {
  space: SpaceKind;
  householdName?: string;
  period: PeriodGranularity;
  onChangePeriod: (period: PeriodGranularity) => void;
  currency: CurrencyCode;
  language: LanguageCode;
  metrics: DerivedMetrics;
  cashFlow: CashFlowPoint[];
  visibleTransactions: Transaction[];
}

const PERIOD_SCALE: Record<PeriodGranularity, number> = {
  weekly: 0.24,
  monthly: 1,
  yearly: 11.7,
};

export function ReportsPage({
  space,
  householdName,
  period,
  onChangePeriod,
  currency,
  language,
  metrics,
  cashFlow,
  visibleTransactions,
}: ReportsPageProps) {
  const [reportTab, setReportTab] = useState<'pie' | 'trend'>('pie');
  const [measure, setMeasure] = useState<CashFlowMeasure>('expenses');

  const t = getTranslations(language);
  const latestPoint = cashFlow[cashFlow.length - 1];
  const periodIncome = latestPoint?.income ?? (metrics.income || 1);
  const scale = PERIOD_SCALE[period];

  const { slices: expenseSlices, totalExpenses } = useMemo(
    () =>
      buildCategoryPieSlices(metrics.categoryBudgets, space, periodIncome, {
        scale,
        maxPrimary: 4,
      }),
    [metrics.categoryBudgets, space, periodIncome, scale]
  );

  const { slices: incomeSlices, totalExpenses: totalIncomePie } = useMemo(
    () =>
      buildTransactionPieSlices(visibleTransactions, 'income', periodIncome, {
        scale,
        maxPrimary: 4,
      }),
    [visibleTransactions, periodIncome, scale]
  );

  const activeSlices = measure === 'income' ? incomeSlices : expenseSlices;
  const activePieTotal = measure === 'income' ? totalIncomePie : totalExpenses;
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
            {space === 'personal'
              ? `Your personal income and spending breakdown (${currency}).`
              : `Shared spending breakdown for ${householdName ?? 'this household'} (${currency}).`}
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
            <button
              type="button"
              onClick={() => setReportTab('pie')}
              style={{
                padding: '6px 12px',
                borderRadius: 7.5,
                fontSize: 12.5,
                fontWeight: reportTab === 'pie' ? 600 : 500,
                background: reportTab === 'pie' ? '#FFFFFF' : 'transparent',
                color: reportTab === 'pie' ? '#1A2922' : '#56655E',
              }}
            >
              Category pie
            </button>
            <button
              type="button"
              onClick={() => setReportTab('trend')}
              style={{
                padding: '6px 12px',
                borderRadius: 7.5,
                fontSize: 12.5,
                fontWeight: reportTab === 'trend' ? 600 : 500,
                background: reportTab === 'trend' ? '#FFFFFF' : 'transparent',
                color: reportTab === 'trend' ? '#1A2922' : '#56655E',
              }}
            >
              Trend
            </button>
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

      <section className={shared.card} style={{ padding: 0, overflow: 'hidden' }}>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            borderBottom: '1px solid #E7E5DE',
            background: '#FAFAF7',
          }}
          role="tablist"
          aria-label="Income or Expense distribution"
        >
          <button
            type="button"
            role="tab"
            aria-selected={measure === 'income'}
            onClick={() => setMeasure('income')}
            style={{
              padding: '14px 18px',
              textAlign: 'center',
              fontSize: 14,
              fontWeight: measure === 'income' ? 700 : 500,
              color: measure === 'income' ? '#1F5744' : '#7D8B84',
              borderBottom: measure === 'income' ? '2.5px solid #1F5744' : '2.5px solid transparent',
              background: measure === 'income' ? '#FFFFFF' : 'transparent',
            }}
          >
            <span className="tabular-nums">
              {t.income} {formatMoney(periodIncome, currency)}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={measure === 'expenses'}
            onClick={() => setMeasure('expenses')}
            style={{
              padding: '14px 18px',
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
              {t.expenses} {formatMoney(totalExpenses, currency)}
            </span>
          </button>
        </div>

        <div style={{ padding: '22px 24px' }}>
          {reportTab === 'pie' ? (
            <CategorySpendingPie
              slices={activeSlices}
              totalExpenses={activePieTotal}
              currency={currency}
              centerLabel={measure === 'income' ? `Total ${t.income}` : `Total ${t.expenses}`}
              measureLabel={measure === 'income' ? 'income' : 'expenses'}
              periodLabel={periodNoun.toLowerCase()}
            />
          ) : (
            <div>
              <div style={{ marginBottom: 12, fontSize: 13, color: '#56655E' }}>
                {periodNoun} {measure === 'income' ? t.income : t.expenses} trend
              </div>
              <CashFlowChart
                data={cashFlow}
                currency={currency}
                measure={measure}
                height={270}
              />
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
