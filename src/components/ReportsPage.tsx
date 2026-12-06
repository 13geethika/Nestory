import { useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { convertFromCad, formatAmount } from '../lib/currency';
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

export function ReportsPage({
  viewMode,
  onChangeViewMode,
  period,
  onChangePeriod,
  currency,
  cashFlow,
  budgets,
}: ReportsPageProps) {
  const [measure, setMeasure] = useState<CashFlowMeasure>('income');

  const scopedBudgets = budgets.filter((b) => b.scope === viewMode);
  const chartData = scopedBudgets.map((b) => ({
    name: b.category.split(' ')[0],
    spent: convertFromCad(b.spentCad, currency),
    limit: convertFromCad(b.limitCad, currency),
  }));

  const avgIncomeCad = Math.round(
    cashFlow.reduce((acc, p) => acc + p.incomeCad, 0) / cashFlow.length
  );
  const avgExpensesCad = Math.round(
    cashFlow.reduce((acc, p) => acc + p.expensesCad, 0) / cashFlow.length
  );
  const savingsRate = Math.round(((avgIncomeCad - avgExpensesCad) / avgIncomeCad) * 100);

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
            {periodNoun} trends and category allocation for your {viewMode} finances.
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
                  borderRadius: 8,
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
                  borderRadius: 8,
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

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
          gap: 14,
        }}
      >
        <div className={shared.card} style={{ padding: '16px 18px' }}>
          <div style={{ fontSize: 12.5, color: '#56655E' }}>
            {periodNoun} avg. income
          </div>
          <div className="tabular-nums" style={{ fontSize: 22, fontWeight: 700, marginTop: 4 }}>
            {formatAmount(avgIncomeCad, currency)}
          </div>
        </div>
        <div className={shared.card} style={{ padding: '16px 18px' }}>
          <div style={{ fontSize: 12.5, color: '#56655E' }}>
            {periodNoun} avg. expenses
          </div>
          <div
            className="tabular-nums"
            style={{ fontSize: 22, fontWeight: 700, color: '#A75848', marginTop: 4 }}
          >
            {formatAmount(avgExpensesCad, currency)}
          </div>
        </div>
        <div className={shared.card} style={{ padding: '16px 18px' }}>
          <div style={{ fontSize: 12.5, color: '#56655E' }}>Average savings rate</div>
          <div
            className="tabular-nums"
            style={{ fontSize: 22, fontWeight: 700, color: '#1F5744', marginTop: 4 }}
          >
            {savingsRate}%
          </div>
        </div>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))',
          gap: 16,
        }}
      >
        <section className={shared.card}>
          <div className={shared.cardHeader}>
            <div>
              <h2 className={shared.cardTitle}>Cash-flow trend</h2>
              <p className={shared.cardSubtitle}>
                {periodNoun} {measure === 'income' ? 'income' : 'expenses'}
              </p>
            </div>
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
                  onClick={() => setMeasure(m)}
                  style={{
                    padding: '5px 10px',
                    borderRadius: 6,
                    fontSize: 12,
                    fontWeight: measure === m ? 600 : 500,
                    background: measure === m ? '#FFFFFF' : 'transparent',
                    color: measure === m ? '#1A2922' : '#56655E',
                  }}
                >
                  {m === 'income' ? 'Income' : 'Expenses'}
                </button>
              ))}
            </div>
          </div>
          <CashFlowChart data={cashFlow} currency={currency} measure={measure} height={240} />
        </section>

        <section className={shared.card}>
          <div className={shared.cardHeader}>
            <div>
              <h2 className={shared.cardTitle}>Spent vs. planned by category</h2>
              <p className={shared.cardSubtitle}>Current month comparison</p>
            </div>
          </div>
          <div style={{ width: '100%', height: 240 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 8, left: 0, bottom: 4 }}>
                <CartesianGrid vertical={false} stroke="#EEECE6" strokeDasharray="3 3" />
                <XAxis
                  dataKey="name"
                  axisLine={{ stroke: '#EAE7E0' }}
                  tickLine={false}
                  tick={{ fill: '#7D8B84', fontSize: 11.5 }}
                />
                <YAxis hide />
                <Tooltip />
                <Bar dataKey="limit" name="Planned" fill="#E7E5DE" radius={[6, 6, 0, 0]} />
                <Bar dataKey="spent" name="Spent" fill="#1F5744" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>
    </div>
  );
}
