import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { convertFromCad, formatAmount } from '../lib/currency';
import type { BudgetCategory, CashFlowPoint, CurrencyCode, ViewMode } from '../types/finance';
import { CashFlowChart } from './CashFlowChart';
import shared from './SharedStyles.module.css';

interface ReportsPageProps {
  viewMode: ViewMode;
  onChangeViewMode: (mode: ViewMode) => void;
  currency: CurrencyCode;
  cashFlow: CashFlowPoint[];
  budgets: BudgetCategory[];
}

export function ReportsPage({
  viewMode,
  onChangeViewMode,
  currency,
  cashFlow,
  budgets,
}: ReportsPageProps) {
  const scopedBudgets = budgets.filter((b) => b.scope === viewMode);
  const chartData = scopedBudgets.map((b) => ({
    name: b.category.split(' ')[0],
    spent: convertFromCad(b.spentCad, currency),
    limit: convertFromCad(b.limitCad, currency),
  }));

  const avgIncomeCad = Math.round(
    cashFlow.reduce((acc, p) => acc + p.incomeCad, 0) / cashFlow.length
  );
  const avgSpendingCad = Math.round(
    cashFlow.reduce((acc, p) => acc + p.spendingCad, 0) / cashFlow.length
  );
  const savingsRate = Math.round(((avgIncomeCad - avgSpendingCad) / avgIncomeCad) * 100);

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
            Six-month trends and category allocation for your {viewMode} finances.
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

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
          gap: 14,
        }}
      >
        <div className={shared.card} style={{ padding: '16px 18px' }}>
          <div style={{ fontSize: 12.5, color: '#56655E' }}>6-month avg. income</div>
          <div className="tabular-nums" style={{ fontSize: 22, fontWeight: 700, marginTop: 4 }}>
            {formatAmount(avgIncomeCad, currency)}
          </div>
        </div>
        <div className={shared.card} style={{ padding: '16px 18px' }}>
          <div style={{ fontSize: 12.5, color: '#56655E' }}>6-month avg. spending</div>
          <div
            className="tabular-nums"
            style={{ fontSize: 22, fontWeight: 700, color: '#A75848', marginTop: 4 }}
          >
            {formatAmount(avgSpendingCad, currency)}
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
              <p className={shared.cardSubtitle}>Monthly income vs. tracked spending</p>
            </div>
          </div>
          <CashFlowChart data={cashFlow} currency={currency} height={240} />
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
