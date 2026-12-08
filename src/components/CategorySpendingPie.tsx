import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import type { PieSlice } from '../lib/categoryPie';
import { getIconComponent, resolveCategoryVisual } from '../lib/categoryRegistry';
import { formatMoney } from '../lib/currency';
import type { CurrencyCode, UserCategory } from '../types/finance';
import styles from './CategorySpendingPie.module.css';

const RADIAN = Math.PI / 180;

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
        border: '1px solid #D5D2C8',
        borderRadius: '10px',
        padding: '10px 12px',
        boxShadow: '0 8px 20px rgba(26, 41, 34, 0.1)',
        fontSize: '12.5px',
        maxWidth: 230,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontWeight: 600, color: '#1A2922' }}>
        <span
          style={{
            width: 10,
            height: 10,
            borderRadius: 3,
            backgroundColor: slice.color,
            flexShrink: 0,
          }}
        />
        <span>{slice.legendTitle ?? slice.name}</span>
      </div>
      <div className="tabular-nums" style={{ fontWeight: 700, fontSize: '13.5px', marginTop: 4, color: '#1A2922' }}>
        {formatMoney(slice.value, currency)}
      </div>
      <div className="tabular-nums" style={{ color: '#56655E', fontSize: '12px', marginTop: 2 }}>
        {slice.pctOfExpenses}% of {measureLabel}
      </div>
      {slice.groupedNames && slice.groupedNames.length > 0 && (
        <div style={{ color: '#56655E', fontSize: '11px', marginTop: 4, lineHeight: 1.35 }}>
          Includes: {slice.groupedNames.join(', ')}
        </div>
      )}
    </div>
  );
}

interface CustomLabelProps {
  cx?: number;
  cy?: number;
  midAngle?: number;
  outerRadius?: number;
  percent?: number;
  name?: string;
  payload?: PieSlice;
}

function renderLeaderLine(props: CustomLabelProps) {
  const { cx = 0, cy = 0, midAngle = 0, outerRadius = 74, payload } = props;
  const cos = Math.cos(-midAngle * RADIAN);
  const sin = Math.sin(-midAngle * RADIAN);

  const sx = cx + outerRadius * cos;
  const sy = cy + outerRadius * sin;
  const mx = cx + (outerRadius + 15) * cos;
  const my = cy + (outerRadius + 15) * sin;
  const ex = mx + (cos >= 0 ? 11 : -11);
  const ey = my;

  return (
    <path
      d={`M${sx},${sy}L${mx},${my}L${ex},${ey}`}
      stroke={payload?.color ?? '#7D8B84'}
      strokeWidth={1.4}
      fill="none"
    />
  );
}

function renderOutsideLabel(props: CustomLabelProps) {
  const { cx = 0, cy = 0, midAngle = 0, outerRadius = 74, percent = 0, name = '', payload } = props;
  const cos = Math.cos(-midAngle * RADIAN);
  const sin = Math.sin(-midAngle * RADIAN);

  const mx = cx + (outerRadius + 15) * cos;
  const my = cy + (outerRadius + 15) * sin;
  const ex = mx + (cos >= 0 ? 11 : -11);
  const tx = ex + (cos >= 0 ? 4 : -4);
  const textAnchor = cos >= 0 ? 'start' : 'end';

  const pct = payload?.pctOfExpenses ?? Math.round(percent * 100);
  const shortName = name.length > 14 ? `${name.slice(0, 13).trimEnd()}…` : name;

  return (
    <text
      x={tx}
      y={my}
      textAnchor={textAnchor}
      dominantBaseline="central"
      style={{ pointerEvents: 'none' }}
    >
      <tspan x={tx} dy="-0.35em" fontSize={11.5} fontWeight={600} fill="#1A2922">
        {shortName}
      </tspan>
      <tspan x={tx} dy="1.2em" fontSize={11} fontWeight={600} fill="#56655E">
        {pct}%
      </tspan>
    </text>
  );
}

interface CategorySpendingPieProps {
  slices: PieSlice[];
  totalExpenses: number;
  currency: CurrencyCode;
  measureLabel?: string;
  compact?: boolean;
  legendPageSize?: number;
  customCategories?: UserCategory[];
  selectedSliceName?: string | null;
  onSelectSlice?: (slice: PieSlice) => void;
}

export function CategorySpendingPie({
  slices,
  totalExpenses,
  currency,
  measureLabel = 'expenses',
  compact = false,
  legendPageSize,
  customCategories = [],
  selectedSliceName = null,
  onSelectSlice,
}: CategorySpendingPieProps) {
  const [legendPage, setLegendPage] = useState(1);
  const chartHeight = compact ? 236 : 292;
  const outerRadius = compact ? 60 : 82;
  const interactive = Boolean(onSelectSlice);
  const pageSize = legendPageSize && legendPageSize > 0 ? legendPageSize : slices.length || 1;
  const totalLegendPages = Math.max(1, Math.ceil(slices.length / pageSize));
  const safeLegendPage = Math.min(legendPage, totalLegendPages);
  const visibleLegendSlices = slices.slice(
    (safeLegendPage - 1) * pageSize,
    safeLegendPage * pageSize
  );

  if (slices.length === 0) {
    return (
      <div style={{ padding: '24px 0', fontSize: 13, color: '#56655E', textAlign: 'center' }}>
        No {measureLabel} recorded for this period.
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div className={compact ? styles.layoutCompact : styles.layoutFeatured}>
        {/* Solid filled pie chart with outside leader lines, category titles, and percentages */}
        <div style={{ width: '100%', height: chartHeight }}>
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={slices}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                innerRadius={0}
                outerRadius={outerRadius}
                startAngle={90}
                endAngle={-270}
                stroke="#FFFFFF"
                strokeWidth={1.75}
                isAnimationActive={false}
                labelLine={renderLeaderLine}
                label={renderOutsideLabel}
                onClick={(_, idx) => {
                  const target = slices[idx];
                  if (target && onSelectSlice) {
                    onSelectSlice(target);
                  }
                }}
              >
                {slices.map((slice) => {
                  const isDimmed =
                    selectedSliceName !== null && selectedSliceName !== slice.name;
                  return (
                    <Cell
                      key={slice.name}
                      fill={slice.color}
                      fillOpacity={isDimmed ? 0.38 : 1}
                      style={{ cursor: interactive ? 'pointer' : 'default' }}
                    />
                  );
                })}
              </Pie>
              <Tooltip
                content={<CategoryPieTooltip currency={currency} measureLabel={measureLabel} />}
              />
            </PieChart>
          </ResponsiveContainer>
        </div>

        {/* High-contrast legend: matched color swatch beside category title + amount + percentage */}
        <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'baseline',
              justifyContent: 'space-between',
              paddingBottom: 6,
              marginBottom: 2,
              borderBottom: '1px solid #E7E5DE',
              fontSize: 12,
              color: '#56655E',
            }}
          >
            <span>Total {measureLabel}</span>
            <span className="tabular-nums" style={{ fontWeight: 700, fontSize: 13.5, color: '#1A2922' }}>
              {formatMoney(totalExpenses, currency)}
            </span>
          </div>

          <ul
            style={{
              listStyle: 'none',
              margin: 0,
              padding: 0,
              display: 'flex',
              flexDirection: 'column',
              minWidth: 0,
            }}
            aria-label="Category breakdown legend"
          >
            {visibleLegendSlices.map((slice, index) => {
              const isSelected = selectedSliceName === slice.name;
              const isDimmed = selectedSliceName !== null && !isSelected;
              const visual = resolveCategoryVisual(slice.name, customCategories);
              const SliceIcon = getIconComponent(visual.icon);

              return (
                <li
                  key={slice.name}
                  style={{
                    borderBottom: index < visibleLegendSlices.length - 1 ? '1px solid #EFEDE7' : 'none',
                  }}
                >
                  <button
                    type="button"
                    disabled={!interactive}
                    onClick={() => onSelectSlice?.(slice)}
                    aria-pressed={interactive ? isSelected : undefined}
                    style={{
                      width: '100%',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                      padding: compact ? '7.5px 6px' : '9px 6px',
                      borderRadius: 7,
                      background: isSelected ? '#E8F1EC' : 'transparent',
                      opacity: isDimmed ? 0.65 : 1,
                      cursor: interactive ? 'pointer' : 'default',
                      textAlign: 'left',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                      <span
                        aria-hidden="true"
                        style={{
                          width: 10,
                          height: 10,
                          borderRadius: 3,
                          backgroundColor: slice.color,
                          border: '1px solid rgba(26, 41, 34, 0.14)',
                          flexShrink: 0,
                        }}
                      />
                      <SliceIcon size={13.5} color={slice.color} style={{ flexShrink: 0 }} />
                      <div style={{ minWidth: 0 }}>
                        <div
                          style={{
                            fontSize: compact ? 12.5 : 13,
                            fontWeight: 600,
                            color: isSelected ? '#1F5744' : '#1A2922',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {slice.legendTitle ?? slice.name}
                        </div>
                        {slice.groupedNames && slice.groupedNames.length > 0 && (
                          <div
                            style={{
                              fontSize: 11,
                              color: '#56655E',
                              marginTop: 1,
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                            }}
                            title={slice.groupedNames.join(', ')}
                          >
                            Includes {slice.groupedNames.join(', ')}
                          </div>
                        )}
                      </div>
                    </div>

                    <div
                      className="tabular-nums"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                        flexShrink: 0,
                      }}
                    >
                      <span
                        style={{
                          fontSize: compact ? 12.5 : 13,
                          fontWeight: 600,
                          color: '#1A2922',
                        }}
                      >
                        {formatMoney(slice.value, currency)}
                      </span>
                      <span
                        style={{
                          minWidth: 36,
                          padding: '2px 5px',
                          borderRadius: 6,
                          backgroundColor: isSelected ? '#FFFFFF' : '#F4F3EE',
                          border: '1px solid #E7E5DE',
                          color: '#1A2922',
                          fontSize: 11,
                          fontWeight: 600,
                          textAlign: 'center',
                        }}
                      >
                        {slice.pctOfExpenses}%
                      </span>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>

          {totalLegendPages > 1 && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'flex-end',
                gap: 6,
                marginTop: 8,
                paddingTop: 6,
                borderTop: '1px solid #EFEDE7',
              }}
            >
              <button
                type="button"
                onClick={() => setLegendPage((p) => Math.max(1, Math.min(p, totalLegendPages) - 1))}
                disabled={safeLegendPage <= 1}
                aria-label="Previous categories"
                style={{
                  width: 26,
                  height: 26,
                  borderRadius: 7,
                  border: '1px solid #E7E5DE',
                  background: '#FFFFFF',
                  display: 'grid',
                  placeItems: 'center',
                  color: safeLegendPage <= 1 ? '#C7C4BA' : '#56655E',
                  cursor: safeLegendPage <= 1 ? 'default' : 'pointer',
                }}
              >
                <ChevronLeft size={14} />
              </button>
              <button
                type="button"
                onClick={() =>
                  setLegendPage((p) => Math.min(totalLegendPages, Math.min(p, totalLegendPages) + 1))
                }
                disabled={safeLegendPage >= totalLegendPages}
                aria-label="Next categories"
                style={{
                  width: 26,
                  height: 26,
                  borderRadius: 7,
                  border: '1px solid #E7E5DE',
                  background: '#FFFFFF',
                  display: 'grid',
                  placeItems: 'center',
                  color: safeLegendPage >= totalLegendPages ? '#C7C4BA' : '#56655E',
                  cursor: safeLegendPage >= totalLegendPages ? 'default' : 'pointer',
                }}
              >
                <ChevronRight size={14} />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
