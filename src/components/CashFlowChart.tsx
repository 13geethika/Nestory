import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatMoney } from '../lib/currency';
import type { CashFlowMeasure, CashFlowPoint, CurrencyCode } from '../types/finance';

interface CashFlowChartProps {
  data: CashFlowPoint[];
  currency: CurrencyCode;
  measure: CashFlowMeasure;
  height?: number;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{
    value?: number;
    payload?: CashFlowPoint;
  }>;
  currency: CurrencyCode;
  measure: CashFlowMeasure;
}

function CashFlowTooltip({ active, payload, currency, measure }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;

  const point = payload[0]?.payload;
  const value = payload[0]?.value ?? 0;
  const accentColor = measure === 'income' ? 'var(--accent-forest)' : 'var(--accent-ochre)';
  const measureLabel = measure === 'income' ? 'Income' : 'Expenses';

  return (
    <div
      style={{
        backgroundColor: 'var(--bg-surface)',
        border: '1px solid var(--border-subtle)',
        borderRadius: '10px',
        padding: '9px 12px',
        boxShadow: 'var(--shadow-popover)',
        fontSize: '12.5px',
      }}
    >
      <div style={{ fontWeight: 600, color: 'var(--text-primary)', marginBottom: 4 }}>
        {point?.periodTitle ?? point?.label}
      </div>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 14,
        }}
      >
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            color: 'var(--text-secondary)',
          }}
        >
          <span
            style={{
              width: 8,
              height: 8,
              borderRadius: '50%',
              backgroundColor: accentColor,
            }}
          />
          {measureLabel}
        </span>
        <span className="tabular-nums" style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
          {formatMoney(value, currency)}
        </span>
      </div>
    </div>
  );
}

export function CashFlowChart({
  data,
  currency,
  measure,
  height = 220,
}: CashFlowChartProps) {
  const strokeColor = measure === 'income' ? 'var(--accent-forest)' : 'var(--accent-ochre)';
  const dataKey = measure === 'income' ? 'income' : 'expenses';
  const seriesLabel = measure === 'income' ? 'Income' : 'Expenses';

  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 12, right: 12, left: 6, bottom: 4 }}>
          <CartesianGrid vertical={false} stroke="var(--border-divider)" strokeDasharray="3 3" />
          <XAxis
            dataKey="label"
            axisLine={{ stroke: 'var(--border-subtle)' }}
            tickLine={false}
            tick={{ fill: 'var(--text-muted)', fontSize: 11.5 }}
            dy={8}
          />
          <YAxis hide domain={['dataMin - 400', 'dataMax + 400']} />
          <Tooltip
            content={<CashFlowTooltip currency={currency} measure={measure} />}
            cursor={{ stroke: 'var(--border-strong)', strokeDasharray: '3 3' }}
          />
          <Line
            type="monotone"
            dataKey={dataKey}
            name={seriesLabel}
            stroke={strokeColor}
            strokeWidth={2.4}
            dot={(props) => {
              const isLast = props.index === data.length - 1;
              if (!isLast) return <g key={props.key} />;
              return (
                <circle
                  key={props.key}
                  cx={props.cx}
                  cy={props.cy}
                  r={4.2}
                  fill={strokeColor}
                  stroke="var(--bg-surface)"
                  strokeWidth={1.6}
                />
              );
            }}
            activeDot={{ r: 5, fill: strokeColor, stroke: 'var(--bg-surface)', strokeWidth: 2 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
