import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatAmount } from '../lib/currency';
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
  const accentColor = measure === 'income' ? '#1F5744' : '#C7983E';
  const measureLabel = measure === 'income' ? 'Income' : 'Expenses';

  return (
    <div
      style={{
        backgroundColor: '#FFFFFF',
        border: '1px solid #E7E5DE',
        borderRadius: '10px',
        padding: '9px 12px',
        boxShadow: '0 8px 20px rgba(26, 41, 34, 0.08)',
        fontSize: '12.5px',
      }}
    >
      <div style={{ fontWeight: 600, color: '#1A2922', marginBottom: 4 }}>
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
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: '#56655E' }}>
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
        <span className="tabular-nums" style={{ fontWeight: 600, color: '#1A2922' }}>
          {formatAmount(value, currency)}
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
  const strokeColor = measure === 'income' ? '#1F5744' : '#C7983E';
  const dataKey = measure === 'income' ? 'incomeCad' : 'expensesCad';
  const seriesLabel = measure === 'income' ? 'Income' : 'Expenses';

  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 12, right: 12, left: 6, bottom: 4 }}>
          <CartesianGrid vertical={false} stroke="#EEECE6" strokeDasharray="3 3" />
          <XAxis
            dataKey="label"
            axisLine={{ stroke: '#EAE7E0' }}
            tickLine={false}
            tick={{ fill: '#7D8B84', fontSize: 11.5 }}
            dy={8}
          />
          <YAxis hide domain={['dataMin - 400', 'dataMax + 400']} />
          <Tooltip
            content={<CashFlowTooltip currency={currency} measure={measure} />}
            cursor={{ stroke: '#D5D2C8', strokeDasharray: '3 3' }}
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
                  stroke="#FFFFFF"
                  strokeWidth={1.6}
                />
              );
            }}
            activeDot={{ r: 5, fill: strokeColor, stroke: '#FFFFFF', strokeWidth: 2 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
