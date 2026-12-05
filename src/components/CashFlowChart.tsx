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
import type { CashFlowPoint, CurrencyCode } from '../types/finance';

interface CashFlowChartProps {
  data: CashFlowPoint[];
  currency: CurrencyCode;
  height?: number;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{
    name?: string;
    value?: number;
    color?: string;
    dataKey?: string;
  }>;
  label?: string;
  currency: CurrencyCode;
}

function CashFlowTooltip({ active, payload, label, currency }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div
      style={{
        backgroundColor: '#FFFFFF',
        border: '1px solid #E7E5DE',
        borderRadius: '10px',
        padding: '10px 12px',
        boxShadow: '0 8px 20px rgba(26, 41, 34, 0.08)',
        fontSize: '12.5px',
      }}
    >
      <div style={{ fontWeight: 600, color: '#1A2922', marginBottom: 6 }}>{label} 2026</div>
      {payload.map((entry) => (
        <div
          key={entry.dataKey}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 16,
            marginTop: 3,
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: '#56655E' }}>
            <span
              style={{
                width: 8,
                height: 8,
                borderRadius: '50%',
                backgroundColor: entry.color,
              }}
            />
            {entry.name}
          </span>
          <span className="tabular-nums" style={{ fontWeight: 600, color: '#1A2922' }}>
            {formatAmount(entry.value ?? 0, currency)}
          </span>
        </div>
      ))}
    </div>
  );
}

export function CashFlowChart({ data, currency, height = 210 }: CashFlowChartProps) {
  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 10, right: 10, left: 4, bottom: 4 }}>
          <CartesianGrid vertical={false} stroke="#EEECE6" strokeDasharray="3 3" />
          <XAxis
            dataKey="month"
            axisLine={{ stroke: '#EAE7E0' }}
            tickLine={false}
            tick={{ fill: '#7D8B84', fontSize: 11.5 }}
            dy={8}
          />
          <YAxis hide domain={['dataMin - 900', 'dataMax + 700']} />
          <Tooltip
            content={<CashFlowTooltip currency={currency} />}
            cursor={{ stroke: '#D5D2C8', strokeDasharray: '3 3' }}
          />
          <Line
            type="monotone"
            dataKey="incomeCad"
            name="Income"
            stroke="#1F5744"
            strokeWidth={2.4}
            dot={(props) => {
              const isLast = props.index === data.length - 1;
              if (!isLast) return <g key={props.key} />;
              return (
                <circle
                  key={props.key}
                  cx={props.cx}
                  cy={props.cy}
                  r={4}
                  fill="#1F5744"
                  stroke="#FFFFFF"
                  strokeWidth={1.5}
                />
              );
            }}
            activeDot={{ r: 5, fill: '#1F5744', stroke: '#FFFFFF', strokeWidth: 2 }}
          />
          <Line
            type="monotone"
            dataKey="spendingCad"
            name="Spending"
            stroke="#C7983E"
            strokeWidth={2.2}
            dot={(props) => {
              const isLast = props.index === data.length - 1;
              if (!isLast) return <g key={props.key} />;
              return (
                <circle
                  key={props.key}
                  cx={props.cx}
                  cy={props.cy}
                  r={4}
                  fill="#C7983E"
                  stroke="#FFFFFF"
                  strokeWidth={1.5}
                />
              );
            }}
            activeDot={{ r: 5, fill: '#C7983E', stroke: '#FFFFFF', strokeWidth: 2 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
