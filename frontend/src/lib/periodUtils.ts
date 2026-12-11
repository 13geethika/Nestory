import type { CountryCode, LanguageCode, MonthKey, PeriodSelection } from '../types/finance';

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function parseIsoDate(isoDate: string): Date {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(y || 2026, (m || 1) - 1, d || 1);
}

export function toIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysIso(isoDate: string, days: number): string {
  const d = parseIsoDate(isoDate);
  d.setDate(d.getDate() + days);
  return toIsoDate(d);
}

export function getMondayOfIso(isoDate: string): string {
  const d = parseIsoDate(isoDate);
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return toIsoDate(d);
}

export function getWeekBoundsFromStart(weekStartIso: string): { startIso: string; endIso: string } {
  return {
    startIso: weekStartIso,
    endIso: addDaysIso(weekStartIso, 6),
  };
}

export function getMonthBounds(monthKey: MonthKey): { startIso: string; endIso: string } {
  const [yStr, mStr] = monthKey.split('-');
  const year = Number(yStr) || 2026;
  const month = Number(mStr) || 11;
  const lastDay = new Date(year, month, 0).getDate();
  return {
    startIso: `${year}-${String(month).padStart(2, '0')}-01`,
    endIso: `${year}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`,
  };
}

export function getPeriodBounds(selection: PeriodSelection): { startIso: string; endIso: string } {
  switch (selection.granularity) {
    case 'daily':
      return { startIso: selection.dateIso, endIso: selection.dateIso };
    case 'weekly':
      return getWeekBoundsFromStart(selection.weekStartIso);
    case 'monthly':
      return getMonthBounds(selection.monthKey);
    case 'yearly':
      return {
        startIso: `${selection.yearKey}-01-01`,
        endIso: `${selection.yearKey}-12-31`,
      };
    case 'custom': {
      const start = selection.customStart <= selection.customEnd ? selection.customStart : selection.customEnd;
      const end = selection.customStart <= selection.customEnd ? selection.customEnd : selection.customStart;
      return { startIso: start, endIso: end };
    }
  }
}

export function isIsoDateInRange(isoDate: string, startIso: string, endIso: string): boolean {
  return isoDate >= startIso && isoDate <= endIso;
}

export function formatShortMonthYear(monthKey: string): string {
  const [yStr, mStr] = monthKey.split('-');
  const monthIdx = (Number(mStr) || 1) - 1;
  const monthName = SHORT_MONTHS[monthIdx] ?? mStr;
  return `${monthName} ${yStr}`;
}

export function formatShortDate(
  isoDate: string,
  options?: { includeYear?: boolean; includeWeekday?: boolean }
): string {
  const d = parseIsoDate(isoDate);
  if (Number.isNaN(d.getTime())) return isoDate;
  return new Intl.DateTimeFormat('en-CA', {
    ...(options?.includeWeekday ? { weekday: 'short' } : {}),
    month: 'short',
    day: 'numeric',
    ...(options?.includeYear ? { year: 'numeric' } : {}),
  }).format(d);
}

export function formatConciseRange(startIso: string, endIso: string): string {
  const s = parseIsoDate(startIso);
  const e = parseIsoDate(endIso);
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())) {
    return `${startIso} – ${endIso}`;
  }

  const sYear = s.getFullYear();
  const eYear = e.getFullYear();
  const sMonth = s.getMonth();
  const eMonth = e.getMonth();

  if (startIso === endIso) {
    return formatShortDate(startIso, { includeYear: true });
  }
  if (sYear === eYear && sMonth === eMonth) {
    return `${SHORT_MONTHS[sMonth]} ${s.getDate()} – ${e.getDate()}, ${eYear}`;
  }
  if (sYear === eYear) {
    return `${SHORT_MONTHS[sMonth]} ${s.getDate()} – ${SHORT_MONTHS[eMonth]} ${e.getDate()}, ${eYear}`;
  }
  return `${formatShortDate(startIso, { includeYear: true })} – ${formatShortDate(endIso, {
    includeYear: true,
  })}`;
}

export function formatConcisePeriodLabel(selection: PeriodSelection): string {
  switch (selection.granularity) {
    case 'daily':
      return formatShortDate(selection.dateIso, { includeYear: true });
    case 'weekly': {
      const { startIso, endIso } = getWeekBoundsFromStart(selection.weekStartIso);
      return formatConciseRange(startIso, endIso);
    }
    case 'monthly':
      return formatShortMonthYear(selection.monthKey);
    case 'yearly':
      return selection.yearKey;
    case 'custom': {
      const { startIso, endIso } = getPeriodBounds(selection);
      return formatConciseRange(startIso, endIso);
    }
  }
}

export function formatDayHeader(
  isoDate: string,
  language: LanguageCode,
  country: CountryCode
): string {
  const parsed = parseIsoDate(isoDate);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  const locale = language === 'fr' ? 'fr-CA' : country === 'IN' ? 'en-IN' : 'en-CA';
  return new Intl.DateTimeFormat(locale, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  }).format(parsed);
}

export function getPreviousMonths(monthKey: string, count: number): string[] {
  const [yStr, mStr] = monthKey.split('-');
  let year = Number(yStr) || 2026;
  let month = Number(mStr) || 11;
  const result: string[] = [];
  for (let i = 0; i < count; i += 1) {
    result.unshift(`${year}-${String(month).padStart(2, '0')}`);
    month -= 1;
    if (month === 0) {
      month = 12;
      year -= 1;
    }
  }
  return result;
}

export function getMonthOptions(anchorMonthKey?: string, pastMonths = 12): { key: MonthKey; label: string }[] {
  const now = new Date();
  const baseKey =
    anchorMonthKey ||
    `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  return getPreviousMonths(baseKey, pastMonths)
    .reverse()
    .map((key) => ({
      key,
      label: formatShortMonthYear(key),
    }));
}

export function getWeekOptions(anchorDateIso?: string, weekCount = 8): {
  key: string;
  label: string;
  startIso: string;
  endIso: string;
}[] {
  const now = new Date();
  const todayIso =
    anchorDateIso ||
    `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const currentMonday = getMondayOfIso(todayIso);
  const options = [];
  for (let i = 0; i < weekCount; i += 1) {
    const startIso = addDaysIso(currentMonday, -i * 7);
    const endIso = addDaysIso(startIso, 6);
    options.push({
      key: startIso,
      startIso,
      endIso,
      label: formatConciseRange(startIso, endIso),
    });
  }
  return options;
}

export function getYearOptions(): { key: string; label: string }[] {
  const curYear = new Date().getFullYear();
  return [curYear, curYear - 1, curYear - 2].map((yr) => ({
    key: String(yr),
    label: String(yr),
  }));
}
