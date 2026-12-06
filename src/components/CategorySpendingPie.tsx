import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import type { PieSlice } from '../lib/categoryPie';
import { formatMoney } from '../lib/currency';
import type { CurrencyCode } from '../types/finance';

interface PieTooltipProps {
  active?: boolean;
  payload?: Array<{ payload?: PieSlice }>;
  currency: CurrencyCode;
  measureLabel: string;
}

function CategoryPieTooltip({ active, payload, currency, measureLabel }: PieTooltipProps) {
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
        {formatMoney(slice.value, currency)}
      </div>
      <div className="tabular-nums" style={{ color: '#56655E', fontSize: '11.5px', marginTop: 2 }}>
        {slice.pctOfExpenses}% of {measureLabel}
      </div>
      {slice.groupedNames && slice.groupedNames.length > 0 && (
        <div style={{ color: '#7D8B84', fontSize: '11px', marginTop: 4, lineHeight: 1.35 }}>
          Includes: {slice.groupedNames.join(', ')}
        </div>
      )}
    </div>
  );
}

interface CategorySpendingPieProps {
  slices: PieSlice[];
  totalExpenses: number;
  currency: CurrencyCode;
  centerLabel?: string;
  measureLabel?: string;
  periodLabel?: string;
  compact?: boolean;
}

export function CategorySpendingPie({
  slices,
  totalExpenses,
  currency,
  centerLabel = 'Total Exp.',
  measureLabel = 'expenses',
  periodLabel = 'monthly',
  compact = false,
}: CategorySpendingPieProps) {
  const chartSize = compact ? 168 : 270;
  const innerRadius = compact ? 46 : 72;
  const outerRadius = compact ? 72 : 112;

  if (slices.length === 0) {
    return (
      <div style={{ padding: '24px 0', fontSize: 13, color: '#7D8B84', textAlign: 'center' }}>
        No entries recorded in this view for the selected month.
      </div>
    );
  }

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: compact
          ? 'repeat(auto-fit, minmax(155px, 1fr))'
          : 'repeat(auto-fit, minmax(270px, 1fr))',
        gap: compact ? 14 : 24,
        alignItems: 'center',
      }}
    >
      <div style={{ position: 'relative', width: '100%', height: chartSize }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={slices}
              dataKey="value"
              nameKey="name"
              cx="50%"
              cy="50%"
              innerRadius={innerRadius}
              outerRadius={outerRadius}
              paddingAngle={2.5}
              stroke="#FFFFFF"
              strokeWidth={2}
            >
              {slices.map((slice) => (
                <Cell key={slice.name} fill={slice.color} />
              ))}
            </Pie>
            <Tooltip
              content={<CategoryPieTooltip currency={currency} measureLabel={measureLabel} />}
            />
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
          <span style={{ fontSize: compact ? 10.5 : 11.5, color: '#7D8B84', fontWeight: 500 }}>
            {centerLabel}
          </span>
          <span
            className="tabular-nums"
            style={{
              fontSize: compact ? 14.5 : 18,
              fontWeight: 700,
              color: '#1A2922',
              marginTop: 1,
            }}
          >
            {formatMoney(totalExpenses, currency)}
          </span>
        </div>
      </div>

      {/* Mobile-inspired percentage pill rows using Nestwise colors */}
      <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
        {slices.map((slice, index) => (
          <div
            key={slice.name}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              padding: compact ? '8px 0' : '11px 0',
              borderBottom: index < slices.length - 1 ? '1px solid #EFEDE7' : 'none',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0 }}>
              <span
                className="tabular-nums"
                style={{
                  minWidth: compact ? 36 : 42,
                  padding: compact ? '2px 5px' : '3px 7px',
                  borderRadius: 6,
                  backgroundColor: slice.color,
                  color: '#FFFFFF',
                  fontSize: compact ? 11 : 11.5,
                  fontWeight: 700,
                  textAlign: 'center',
                  flexShrink: 0,
                }}
              >
                {slice.pctOfExpenses}%
              </span>
              <div style={{ minWidth: 0 }}>
                <div
                  style={{
                    fontSize: compact ? 12.5 : 13.5,
                    fontWeight: 600,
                    color: '#1A2922',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {slice.name}
                </div>
                {!compact && (
                  <div style={{ fontSize: 12, color: '#7D8B84', marginTop: 1 }}>
                    {slice.groupedNames && slice.groupedNames.length > 0
                      ? `Includes ${slice.groupedNames.join(', ')}`
                      : `${slice.pctOfIncome}% of ${periodLabel} income`}
                  </div>
                )}
              </div>
            </div>

            <div className="tabular-nums" style={{ textAlign: 'right', flexShrink: 0 }}>
              <div
                style={{
                  fontSize: compact ? 12.5 : 13.5,
                  fontWeight: 600,
                  color: '#1A2922',
                }}
              >
                {formatMoney(slice.value, currency)}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
