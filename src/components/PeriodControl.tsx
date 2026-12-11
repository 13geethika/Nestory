import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import { getTodayLocalIso } from '../lib/currency';
import {
  addDaysIso,
  formatConciseRange,
  formatShortDate,
  formatShortMonthYear,
  getMonthOptions,
  getWeekOptions,
  getYearOptions,
} from '../lib/periodUtils';
import type { PeriodGranularity, PeriodSelection } from '../types/finance';
import styles from './PeriodControl.module.css';

interface PeriodControlProps {
  value: PeriodSelection;
  onChange: (next: PeriodSelection) => void;
  availableYears?: string[];
  allowDaily?: boolean;
  variant?: 'tabs' | 'dropdown';
}

const ALL_MODES: { id: PeriodGranularity; label: string }[] = [
  { id: 'daily', label: 'Daily' },
  { id: 'weekly', label: 'Weekly' },
  { id: 'monthly', label: 'Monthly' },
  { id: 'yearly', label: 'Yearly' },
  { id: 'custom', label: 'Custom' },
];

export function PeriodControl({
  value,
  onChange,
  availableYears = [],
  allowDaily = true,
  variant = 'tabs',
}: PeriodControlProps) {
  const modes = allowDaily ? ALL_MODES : ALL_MODES.filter((m) => m.id !== 'daily');
  const todayIso = getTodayLocalIso();
  const monthOptions = getMonthOptions(todayIso.slice(0, 7), 15);
  const weekOptions = getWeekOptions(todayIso, 10);
  const yearOptions = getYearOptions();

  const years = Array.from(new Set([...yearOptions.map((y) => y.key), ...availableYears])).sort(
    (a, b) => b.localeCompare(a)
  );

  const handleModeChange = (granularity: PeriodGranularity) => {
    if (granularity === 'daily') {
      onChange({
        ...value,
        granularity: 'daily',
        dateIso: todayIso,
      });
      return;
    }
    onChange({
      ...value,
      granularity,
    });
  };

  return (
    <div className={styles.wrap} role="region" aria-label="Period selector">
      {variant === 'dropdown' ? (
        <div className={styles.pickerBox}>
          <select
            aria-label="Period type"
            className={styles.select}
            value={value.granularity}
            onChange={(e) => handleModeChange(e.target.value as PeriodGranularity)}
          >
            {modes.map((mode) => (
              <option key={mode.id} value={mode.id}>
                {mode.label}
              </option>
            ))}
          </select>
        </div>
      ) : (
        <div className={styles.modeGroup} role="tablist" aria-label="Period type">
          {modes.map((mode) => {
            const active = value.granularity === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                role="tab"
                aria-selected={active}
                className={`${styles.modeBtn} ${active ? styles.modeBtnActive : ''}`}
                onClick={() => handleModeChange(mode.id)}
              >
                {mode.label}
              </button>
            );
          })}
        </div>
      )}

      {/* Single matching picker for the chosen period */}
      {value.granularity === 'daily' && (
        <div className={styles.pickerBox}>
          <button
            type="button"
            className={styles.dayNavBtn}
            aria-label="Previous day"
            onClick={() =>
              onChange({
                ...value,
                dateIso: addDaysIso(value.dateIso, -1),
              })
            }
          >
            <ChevronLeft size={15} />
          </button>
          <span className={styles.dayLabel}>
            {value.dateIso === todayIso
              ? `Today · ${formatShortDate(value.dateIso, { includeYear: true })}`
              : formatShortDate(value.dateIso, { includeYear: true, includeWeekday: true })}
          </span>
          <button
            type="button"
            className={styles.dayNavBtn}
            aria-label="Next day"
            onClick={() =>
              onChange({
                ...value,
                dateIso: addDaysIso(value.dateIso, 1),
              })
            }
          >
            <ChevronRight size={15} />
          </button>
          {value.dateIso !== todayIso && (
            <button
              type="button"
              className={styles.todayResetBtn}
              onClick={() => onChange({ ...value, dateIso: todayIso })}
            >
              Today
            </button>
          )}
        </div>
      )}

      {value.granularity === 'weekly' && (
        <div className={styles.pickerBox}>
          <Calendar size={13} color="var(--accent-forest)" />
          <select
            aria-label="Select week"
            className={styles.select}
            value={value.weekStartIso}
            onChange={(e) =>
              onChange({
                ...value,
                weekStartIso: e.target.value,
              })
            }
          >
            {weekOptions.map((w) => (
              <option key={w.key} value={w.startIso}>
                {formatConciseRange(w.startIso, w.endIso)}
              </option>
            ))}
          </select>
        </div>
      )}

      {value.granularity === 'monthly' && (
        <div className={styles.pickerBox}>
          <Calendar size={13} color="var(--accent-forest)" />
          <select
            aria-label="Select month"
            className={styles.select}
            value={value.monthKey}
            onChange={(e) =>
              onChange({
                ...value,
                monthKey: e.target.value,
              })
            }
          >
            {monthOptions.map((m) => (
              <option key={m.key} value={m.key}>
                {formatShortMonthYear(m.key)}
              </option>
            ))}
          </select>
        </div>
      )}

      {value.granularity === 'yearly' && (
        <div className={styles.pickerBox}>
          <Calendar size={13} color="var(--accent-forest)" />
          <select
            aria-label="Select year"
            className={styles.select}
            value={value.yearKey}
            onChange={(e) =>
              onChange({
                ...value,
                yearKey: e.target.value,
              })
            }
          >
            {years.map((yr) => (
              <option key={yr} value={yr}>
                {yr}
              </option>
            ))}
          </select>
        </div>
      )}

      {value.granularity === 'custom' && (
        <div className={styles.pickerBox}>
          <input
            type="date"
            aria-label="Start date"
            className={styles.customDateInput}
            value={value.customStart}
            onChange={(e) => {
              const nextStart = e.target.value;
              if (!nextStart) return;
              onChange({
                ...value,
                customStart: nextStart,
                customEnd: nextStart > value.customEnd ? nextStart : value.customEnd,
              });
            }}
          />
          <span className={styles.customSep}>to</span>
          <input
            type="date"
            aria-label="End date"
            className={styles.customDateInput}
            value={value.customEnd}
            onChange={(e) => {
              const nextEnd = e.target.value;
              if (!nextEnd) return;
              onChange({
                ...value,
                customStart: nextEnd < value.customStart ? nextEnd : value.customStart,
                customEnd: nextEnd,
              });
            }}
          />
        </div>
      )}
    </div>
  );
}
