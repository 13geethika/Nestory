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
        backgroundColor: 'var(--bg-surface)',
        border: '1px solid var(--border-strong)',
        borderRadius: '10px',
        padding: '10px 12px',
        boxShadow: 'var(--shadow-popover)',
        fontSize: '12.5px',
        maxWidth: 230,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontWeight: 600, color: 'var(--text-primary)' }}>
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
      <div className="tabular-nums" style={{ fontWeight: 700, fontSize: '13.5px', marginTop: 4, color: 'var(--text-primary)' }}>
        {formatMoney(slice.value, currency)}
      </div>
      <div className="tabular-nums" style={{ color: 'var(--text-secondary)', fontSize: '12px', marginTop: 2 }}>
        {slice.pctOfExpenses}% of {measureLabel}
      </div>
      {slice.groupedNames && slice.groupedNames.length > 0 && (
        <div style={{ color: 'var(--text-secondary)', fontSize: '11px', marginTop: 4, lineHeight: 1.35 }}>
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

function renderLeaderLine(props: CustomLabelProps, totalSlices: number) {
  const { cx = 0, cy = 0, midAngle = 0, outerRadius = 66, percent = 0, payload } = props;
  if (totalSlices > 5 && percent < 0.05) return <g />;
  const cos = Math.cos(-midAngle * RADIAN);
  const sin = Math.sin(-midAngle * RADIAN);

  const sx = cx + outerRadius * cos;
  const sy = cy + outerRadius * sin;
  const mx = cx + (outerRadius + 11) * cos;
  const my = cy + (outerRadius + 11) * sin;
  const ex = mx + (cos >= 0 ? 8 : -8);
  const ey = my;

  return (
    <path
      d={`M${sx},${sy}L${mx},${my}L${ex},${ey}`}
      stroke={payload?.color ?? 'var(--text-muted)'}
      strokeWidth={1.35}
      fill="none"
    />
  );
}

function renderOutsideLabel(props: CustomLabelProps, totalSlices: number) {
  const { cx = 0, cy = 0, midAngle = 0, outerRadius = 66, percent = 0, name = '', payload } = props;
  if (totalSlices > 5 && percent < 0.05) return null;
  const cos = Math.cos(-midAngle * RADIAN);
  const sin = Math.sin(-midAngle * RADIAN);

  const mx = cx + (outerRadius + 11) * cos;
  const my = cy + (outerRadius + 11) * sin;
  const ex = mx + (cos >= 0 ? 8 : -8);
  const tx = ex + (cos >= 0 ? 4 : -4);
  const textAnchor = cos >= 0 ? 'start' : 'end';

  const pct = payload?.pctOfExpenses ?? Math.round(percent * 100);
  const shortName = name.length > 13 ? `${name.slice(0, 12).trimEnd()}…` : name;

  return (
    <text
      x={tx}
      y={my}
      textAnchor={textAnchor}
      dominantBaseline="central"
      style={{ pointerEvents: 'none' }}
    >
      <tspan x={tx} dy="-0.35em" fontSize={11} fontWeight={600} fill="var(--text-primary)">
        {shortName}
      </tspan>
      <tspan x={tx} dy="1.2em" fontSize={10.5} fontWeight={600} fill="var(--text-secondary)">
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
  isDark?: boolean;
  selectedSliceName?: string | null;
  onSelectSlice?: (slice: PieSlice) => void;
}

export function CategorySpendingPie({
  slices,
  totalExpenses,
  currency,
  measureLabel = 'expenses',
  compact = false,
  legendPageSize = 5,
  customCategories = [],
  isDark = false,
  selectedSliceName = null,
  onSelectSlice,
}: CategorySpendingPieProps) {
  const [legendPage, setLegendPage] = useState(1);
  const chartHeight = compact ? 236 : 284;
  const outerRadius = compact ? 58 : 66;
  const interactive = Boolean(onSelectSlice);
  const pageSize = legendPageSize > 0 ? legendPageSize : 5;
  const totalLegendPages = Math.max(1, Math.ceil(slices.length / pageSize));
  const safeLegendPage = Math.min(legendPage, totalLegendPages);
  const visibleLegendSlices = slices.slice(
    (safeLegendPage - 1) * pageSize,
    safeLegendPage * pageSize
  );

  if (slices.length === 0) {
    return (
      <div style={{ padding: '24px 0', fontSize: 13, color: 'var(--text-secondary)', textAlign: 'center' }}>
        No {measureLabel} recorded for this period.
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div className={compact ? styles.layoutCompact : styles.layoutFeatured}>
        {/* Solid filled pie chart with outside leader lines, category titles, and percentages */}
        <div style={{ width: '100%', height: chartHeight, minWidth: 0, overflow: 'hidden' }}>
          <ResponsiveContainer width="100%" height="100%">
            <PieChart margin={{ top: 14, right: 18, bottom: 14, left: 18 }}>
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
                stroke="var(--bg-surface)"
                strokeWidth={1.75}
                isAnimationActive={false}
                labelLine={(props) => renderLeaderLine(props, slices.length)}
                label={(props) => renderOutsideLabel(props, slices.length)}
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
        <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0, overflow: 'hidden' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'baseline',
              justifyContent: 'space-between',
              paddingBottom: 6,
              marginBottom: 2,
              borderBottom: '1px solid var(--border-subtle)',
              fontSize: 12,
              color: 'var(--text-secondary)',
            }}
          >
            <span>Total {measureLabel}</span>
            <span className="tabular-nums" style={{ fontWeight: 700, fontSize: 13.5, color: 'var(--text-primary)' }}>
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
              const visual = resolveCategoryVisual(slice.name, customCategories, isDark);
              const SliceIcon = getIconComponent(visual.icon);

              return (
                <li
                  key={slice.name}
                  style={{
                    borderBottom:
                      index < visibleLegendSlices.length - 1
                        ? '1px solid var(--border-divider)'
                        : 'none',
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
                      background: isSelected ? 'var(--accent-forest-soft)' : 'transparent',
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
                          border: '1px solid var(--border-strong)',
                          flexShrink: 0,
                        }}
                      />
                      <SliceIcon size={13.5} color={slice.color} style={{ flexShrink: 0 }} />
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div
                          title={slice.legendTitle ?? slice.name}
                          style={{
                            fontSize: compact ? 12.5 : 13,
                            fontWeight: 600,
                            color: isSelected ? 'var(--accent-forest)' : 'var(--text-primary)',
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
                              color: 'var(--text-secondary)',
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
                          color: 'var(--text-primary)',
                        }}
                      >
                        {formatMoney(slice.value, currency)}
                      </span>
                      <span
                        style={{
                          minWidth: 36,
                          padding: '2px 5px',
                          borderRadius: 6,
                          backgroundColor: isSelected ? 'var(--bg-surface)' : 'var(--bg-inset)',
                          border: '1px solid var(--border-subtle)',
                          color: 'var(--text-primary)',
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
                borderTop: '1px solid var(--border-divider)',
              }}
            >
              <button
                type="button"
                onClick={() => setLegendPage(Math.max(1, safeLegendPage - 1))}
                disabled={safeLegendPage <= 1}
                aria-label="Previous categories"
                title="Previous categories"
                style={{
                  width: 26,
                  height: 26,
                  borderRadius: 7,
                  border: '1px solid var(--border-subtle)',
                  background: 'var(--bg-surface)',
                  display: 'grid',
                  placeItems: 'center',
                  color: safeLegendPage <= 1 ? 'var(--text-disabled)' : 'var(--text-secondary)',
                  cursor: safeLegendPage <= 1 ? 'not-allowed' : 'pointer',
                  opacity: safeLegendPage <= 1 ? 0.55 : 1,
                }}
              >
                <ChevronLeft size={14} />
              </button>
              <button
                type="button"
                onClick={() => setLegendPage(Math.min(totalLegendPages, safeLegendPage + 1))}
                disabled={safeLegendPage >= totalLegendPages}
                aria-label="Next categories"
                title="Next categories"
                style={{
                  width: 26,
                  height: 26,
                  borderRadius: 7,
                  border: '1px solid var(--border-subtle)',
                  background: 'var(--bg-surface)',
                  display: 'grid',
                  placeItems: 'center',
                  color:
                    safeLegendPage >= totalLegendPages
                      ? 'var(--text-disabled)'
                      : 'var(--text-secondary)',
                  cursor: safeLegendPage >= totalLegendPages ? 'not-allowed' : 'pointer',
                  opacity: safeLegendPage >= totalLegendPages ? 0.55 : 1,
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
