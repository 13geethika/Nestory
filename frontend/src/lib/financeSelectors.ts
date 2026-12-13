import { resolveCategoryVisual, adaptColorForTheme } from './categoryRegistry';
import type {
  BudgetCategory,
  BudgetPlan,
  BudgetTone,
  CountryCode,
  ExpenseGroup,
  Household,
  LanguageCode,
  MonthKey,
  PeriodSelection,
  SavingsGoal,
  SpaceKind,
  SplitAllocation,
  SplitMethod,
  Transaction,
  UserCategory,
} from '../types/finance';
import {
  addDaysIso,
  formatDayHeader,
  formatShortDate,
  formatShortMonthYear,
  getMonthBounds,
  getPeriodBounds,
  getPreviousMonths,
  isIsoDateInRange,
  parseIsoDate,
} from './periodUtils';

export interface DerivedMetrics {
  income: number;
  incomeContributorCount: number;
  spent: number;
  savingsThisPeriod: number;
  availableToPlan: number;
  totalBudgetLimit: number;
  budgetRemaining: number;
  savingsRecordedThisScope: number;
  savingsTargetTotal: number;
  savingsProgressPct: number;
  categoryBudgets: BudgetCategory[];
}

export interface DaySummaryGroup {
  key: string;
  label: string;
  fullLabel: string;
  spent: number;
  income: number;
  net: number;
  txCount: number;
  transactions: Transaction[];
}

function getToneForUsage(spent: number, limit: number): BudgetTone {
  if (limit <= 0) return 'forest';
  const ratio = spent / limit;
  if (ratio >= 1) return 'terracotta';
  if (ratio >= 0.8) return 'ochre';
  return 'forest';
}

export function getScopedTransactions(params: {
  transactions: Transaction[];
  space: SpaceKind;
  householdId?: string;
  currentUserId: string;
}): Transaction[] {
  const { transactions, space, householdId, currentUserId } = params;
  return transactions.filter((tx) => {
    if (space === 'personal') {
      return tx.payerId === currentUserId;
    }
    return tx.visibility === 'shared' && tx.householdId === householdId;
  });
}

export function getTransactionsForPeriodSelection(params: {
  transactions: Transaction[];
  space: SpaceKind;
  householdId?: string;
  periodSelection: PeriodSelection;
  currentUserId: string;
}): Transaction[] {
  const { transactions, space, householdId, periodSelection, currentUserId } = params;
  const { startIso, endIso } = getPeriodBounds(periodSelection);

  return getScopedTransactions({ transactions, space, householdId, currentUserId })
    .filter((tx) => isIsoDateInRange(tx.occurredOn, startIso, endIso))
    .sort((a, b) => b.occurredOn.localeCompare(a.occurredOn));
}

export function groupTransactionsByDayOrRange(params: {
  transactions: Transaction[];
  periodSelection: PeriodSelection;
  language: LanguageCode;
  country: CountryCode;
}): DaySummaryGroup[] {
  const { transactions, periodSelection, language, country } = params;
  const isYearly = periodSelection.granularity === 'yearly';

  const grouped = new Map<string, Transaction[]>();
  for (const tx of transactions) {
    const key = isYearly ? tx.occurredOn.slice(0, 7) : tx.occurredOn;
    const list = grouped.get(key) ?? [];
    list.push(tx);
    grouped.set(key, list);
  }

  return Array.from(grouped.entries())
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([key, txs]) => {
      const sortedTxs = [...txs].sort((a, b) => b.occurredOn.localeCompare(a.occurredOn));
      const spent = sortedTxs
        .filter((t) => t.kind === 'expense')
        .reduce((sum, t) => sum + t.amount, 0);
      const income = sortedTxs
        .filter((t) => t.kind === 'income')
        .reduce((sum, t) => sum + t.amount, 0);

      const label = isYearly
        ? formatShortMonthYear(key)
        : formatDayHeader(key, language, country);
      const fullLabel = isYearly
        ? formatShortMonthYear(key)
        : formatShortDate(key, { includeYear: true });

      return {
        key,
        label,
        fullLabel,
        spent,
        income,
        net: income - spent,
        txCount: sortedTxs.length,
        transactions: sortedTxs,
      };
    });
}

const REPORT_MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const GOAL_TREND_PALETTE = [
  '#1F5744',
  '#6E4C7A',
  '#2B8073',
  '#356E8E',
  '#B85D49',
  '#9E6E1E',
  '#9C4962',
  '#8F6235',
];

export interface GoalTrendSeriesMeta {
  id: string;
  label: string;
  color: string;
  targetAmount: number;
}

export type GoalTrendPoint = {
  monthKey: string;
  label: string;
  periodTitle: string;
  savedByGoalId: Record<string, number>;
  rawPctByGoalId: Record<string, number>;
} & Record<string, number | string | Record<string, number>>;

export function buildGoalTrends12Months(params: {
  goals: SavingsGoal[];
  households: Household[];
  endMonthKey: string;
  isDark: boolean;
}): {
  series: GoalTrendSeriesMeta[];
  points: GoalTrendPoint[];
} {
  const { goals, households, endMonthKey, isDark } = params;
  const months = getPreviousMonths(endMonthKey, 12);
  const sameYear = months.length === 12 && months[0].slice(0, 4) === months[11].slice(0, 4);

  const titleCounts = new Map<string, number>();
  for (const g of goals) {
    const key = g.title.trim().toLowerCase();
    titleCounts.set(key, (titleCounts.get(key) ?? 0) + 1);
  }

  const householdNameById = new Map(households.map((h) => [h.id, h.name]));

  const series: GoalTrendSeriesMeta[] = goals.map((g, idx) => {
    const isDuplicateTitle = (titleCounts.get(g.title.trim().toLowerCase()) ?? 0) > 1;
    const scopeName =
      g.scope === 'personal'
        ? 'Personal'
        : householdNameById.get(g.householdId ?? '') ?? 'Shared';
    const label = isDuplicateTitle ? `${g.title} (${scopeName})` : g.title;
    const baseHex = GOAL_TREND_PALETTE[idx % GOAL_TREND_PALETTE.length];
    return {
      id: g.id,
      label,
      color: adaptColorForTheme(baseHex, isDark),
      targetAmount: g.targetAmount,
    };
  });

  const points: GoalTrendPoint[] = months.map((mKey) => {
    const monthNum = Number(mKey.slice(5, 7)) || 1;
    const shortMonth = REPORT_MONTH_SHORT[monthNum - 1] ?? mKey.slice(5, 7);
    const label =
      sameYear || (monthNum !== 1 && mKey !== months[0])
        ? shortMonth
        : `${shortMonth} '${mKey.slice(2, 4)}`;

    const savedByGoalId: Record<string, number> = {};
    const rawPctByGoalId: Record<string, number> = {};
    const point: GoalTrendPoint = {
      monthKey: mKey,
      label,
      periodTitle: formatShortMonthYear(mKey),
      savedByGoalId,
      rawPctByGoalId,
    };

    for (const g of goals) {
      let cumulative = 0;
      for (const c of g.contributions) {
        if (c.dateIso.slice(0, 7) <= mKey) {
          cumulative += c.amount;
        }
      }
      const rawPct = g.targetAmount > 0 ? Math.round((cumulative / g.targetAmount) * 100) : 0;
      const clampedPct = Math.max(0, Math.min(100, rawPct));
      savedByGoalId[g.id] = cumulative;
      rawPctByGoalId[g.id] = rawPct;
      point[g.id] = clampedPct;
    }

    return point;
  });

  return { series, points };
}

export function buildGoalTrendsDaily(params: {
  goals: SavingsGoal[];
  households: Household[];
  startIso: string;
  endIso: string;
  isDark: boolean;
}): {
  series: GoalTrendSeriesMeta[];
  points: GoalTrendPoint[];
} {
  const { goals, households, startIso, endIso, isDark } = params;
  const safeStart = startIso <= endIso ? startIso : endIso;
  const safeEnd = startIso <= endIso ? endIso : startIso;

  const titleCounts = new Map<string, number>();
  for (const g of goals) {
    const key = g.title.trim().toLowerCase();
    titleCounts.set(key, (titleCounts.get(key) ?? 0) + 1);
  }
  const householdNameById = new Map(households.map((h) => [h.id, h.name]));

  const series: GoalTrendSeriesMeta[] = goals.map((g, idx) => {
    const isDuplicateTitle = (titleCounts.get(g.title.trim().toLowerCase()) ?? 0) > 1;
    const scopeName =
      g.scope === 'personal'
        ? 'Personal'
        : householdNameById.get(g.householdId ?? '') ?? 'Shared';
    const label = isDuplicateTitle ? `${g.title} (${scopeName})` : g.title;
    const baseHex = GOAL_TREND_PALETTE[idx % GOAL_TREND_PALETTE.length];
    return {
      id: g.id,
      label,
      color: adaptColorForTheme(baseHex, isDark),
      targetAmount: g.targetAmount,
    };
  });

  const days: string[] = [];
  let cursor = safeStart;
  let guard = 0;
  while (cursor <= safeEnd && guard < 370) {
    days.push(cursor);
    cursor = addDaysIso(cursor, 1);
    guard += 1;
  }

  const sameMonth = safeStart.slice(0, 7) === safeEnd.slice(0, 7);

  const points: GoalTrendPoint[] = days.map((dIso) => {
    const label = sameMonth
      ? String(Number(dIso.slice(8, 10)))
      : formatShortDate(dIso);

    const savedByGoalId: Record<string, number> = {};
    const rawPctByGoalId: Record<string, number> = {};
    const point: GoalTrendPoint = {
      monthKey: dIso,
      label,
      periodTitle: formatShortDate(dIso, { includeYear: true }),
      savedByGoalId,
      rawPctByGoalId,
    };

    for (const g of goals) {
      let cumulative = 0;
      for (const c of g.contributions) {
        if (c.dateIso <= dIso) {
          cumulative += c.amount;
        }
      }
      const rawPct = g.targetAmount > 0 ? Math.round((cumulative / g.targetAmount) * 100) : 0;
      const clampedPct = Math.max(0, Math.min(100, rawPct));
      savedByGoalId[g.id] = cumulative;
      rawPctByGoalId[g.id] = rawPct;
      point[g.id] = clampedPct;
    }

    return point;
  });

  return { series, points };
}

export interface SavingsRateSummary {
  asOfIso: string;
  asOfLabel: string;
  currentIncome: number;
  currentExpenses: number;
  currentSavings: number;
  currentRate: number | null;
  prevMonthKey: string;
  prevMonthLabel: string;
  prevIncome: number;
  prevRate: number | null;
  diffPoints: number | null;
}

export function computeSavingsRateSummary(params: {
  scopedTransactions: Transaction[];
  periodSelection: PeriodSelection;
  todayIso: string;
}): SavingsRateSummary {
  const { scopedTransactions, periodSelection, todayIso } = params;
  const { startIso, endIso } = getPeriodBounds(periodSelection);
  const asOfIso = endIso <= todayIso ? endIso : todayIso >= startIso ? todayIso : endIso;

  let currentIncome = 0;
  let currentExpenses = 0;
  for (const tx of scopedTransactions) {
    if (!isIsoDateInRange(tx.occurredOn, startIso, endIso)) continue;
    if (tx.kind === 'income') currentIncome += tx.amount;
    else if (tx.kind === 'expense') currentExpenses += tx.amount;
  }

  const currentSavings = currentIncome - currentExpenses;
  const currentRate = currentIncome > 0 ? (currentSavings / currentIncome) * 100 : null;

  const anchorMonth =
    periodSelection.granularity === 'monthly'
      ? periodSelection.monthKey
      : endIso.slice(0, 7);
  const prevMonthKey = getPreviousMonths(anchorMonth, 2)[0] ?? anchorMonth;
  const prevBounds = getMonthBounds(prevMonthKey);

  let prevIncome = 0;
  let prevExpenses = 0;
  for (const tx of scopedTransactions) {
    if (!isIsoDateInRange(tx.occurredOn, prevBounds.startIso, prevBounds.endIso)) continue;
    if (tx.kind === 'income') prevIncome += tx.amount;
    else if (tx.kind === 'expense') prevExpenses += tx.amount;
  }

  const prevRate = prevIncome > 0 ? ((prevIncome - prevExpenses) / prevIncome) * 100 : null;
  const diffPoints =
    currentRate !== null && prevRate !== null ? currentRate - prevRate : null;

  return {
    asOfIso,
    asOfLabel: formatShortDate(asOfIso, { includeYear: true }),
    currentIncome,
    currentExpenses,
    currentSavings,
    currentRate,
    prevMonthKey,
    prevMonthLabel: formatShortMonthYear(prevMonthKey),
    prevIncome,
    prevRate,
    diffPoints,
  };
}

export interface SavingsSparklineResult {
  points: number[];
  prevTotal: number;
  curTotal: number;
  curIncome: number;
  curExpenses: number;
  curSavingsRate: number | null;
  prevIncome: number;
  prevExpenses: number;
  prevSavingsRate: number | null;
  rateDiffPoints: number | null;
  comparisonPeriodWord: string;
  trend: 'up' | 'down' | 'flat';
}

function getMatchingSparklineIntervals(selection: PeriodSelection): {
  intervals: Array<{ startIso: string; endIso: string }>;
  comparisonPeriodWord: string;
} {
  switch (selection.granularity) {
    case 'daily': {
      const intervals: Array<{ startIso: string; endIso: string }> = [];
      for (let k = 5; k >= 0; k -= 1) {
        const iso = addDaysIso(selection.dateIso, -k);
        intervals.push({ startIso: iso, endIso: iso });
      }
      return { intervals, comparisonPeriodWord: 'day' };
    }
    case 'weekly': {
      const intervals: Array<{ startIso: string; endIso: string }> = [];
      for (let k = 5; k >= 0; k -= 1) {
        const startIso = addDaysIso(selection.weekStartIso, -k * 7);
        const endIso = addDaysIso(startIso, 6);
        intervals.push({ startIso, endIso });
      }
      return { intervals, comparisonPeriodWord: 'week' };
    }
    case 'monthly': {
      const months = getPreviousMonths(selection.monthKey, 6);
      return {
        intervals: months.map((m) => getMonthBounds(m)),
        comparisonPeriodWord: 'month',
      };
    }
    case 'yearly': {
      const curYear = Number(selection.yearKey) || 2026;
      const intervals: Array<{ startIso: string; endIso: string }> = [];
      for (let k = 4; k >= 0; k -= 1) {
        const yr = String(curYear - k);
        intervals.push({ startIso: `${yr}-01-01`, endIso: `${yr}-12-31` });
      }
      return { intervals, comparisonPeriodWord: 'year' };
    }
    case 'custom': {
      const { startIso, endIso } = getPeriodBounds(selection);
      const daySpan = Math.max(
        1,
        Math.round(
          (parseIsoDate(endIso).getTime() - parseIsoDate(startIso).getTime()) /
            (1000 * 60 * 60 * 24)
        ) + 1
      );
      const intervals: Array<{ startIso: string; endIso: string }> = [];
      for (let k = 5; k >= 0; k -= 1) {
        intervals.push({
          startIso: addDaysIso(startIso, -k * daySpan),
          endIso: addDaysIso(endIso, -k * daySpan),
        });
      }
      return { intervals, comparisonPeriodWord: 'period' };
    }
  }
}

export function computeSavingsSparklineData(params: {
  scopedTransactions: Transaction[];
  periodSelection: PeriodSelection;
}): SavingsSparklineResult {
  const { scopedTransactions, periodSelection } = params;
  const { intervals, comparisonPeriodWord } = getMatchingSparklineIntervals(periodSelection);

  const totals = intervals.map(({ startIso, endIso }) => {
    let income = 0;
    let expenses = 0;
    for (const tx of scopedTransactions) {
      if (tx.kind !== 'income' && tx.kind !== 'expense') continue;
      if (!isIsoDateInRange(tx.occurredOn, startIso, endIso)) continue;
      if (tx.kind === 'income') income += tx.amount;
      else expenses += tx.amount;
    }
    return {
      income,
      expenses,
      savings: income - expenses,
    };
  });

  const points = totals.map((t) => t.savings);
  const curSummary = totals[totals.length - 1] ?? { income: 0, expenses: 0, savings: 0 };
  const prevSummary = totals[totals.length - 2] ?? { income: 0, expenses: 0, savings: 0 };

  const curTotal = curSummary.savings;
  const prevTotal = prevSummary.savings;

  const curSavingsRate =
    curSummary.income > 0 ? (curTotal / curSummary.income) * 100 : null;
  const prevSavingsRate =
    prevSummary.income > 0 ? (prevTotal / prevSummary.income) * 100 : null;

  // Never compute a comparison when previous-period savings is zero or either income is missing/zero
  const rateDiffPoints =
    curSavingsRate !== null &&
    prevSavingsRate !== null &&
    Math.abs(prevTotal) >= 0.005
      ? curSavingsRate - prevSavingsRate
      : null;

  const trend: 'up' | 'down' | 'flat' =
    curTotal > prevTotal + 0.005 ? 'up' : curTotal < prevTotal - 0.005 ? 'down' : 'flat';

  return {
    points,
    prevTotal,
    curTotal,
    curIncome: curSummary.income,
    curExpenses: curSummary.expenses,
    curSavingsRate,
    prevIncome: prevSummary.income,
    prevExpenses: prevSummary.expenses,
    prevSavingsRate,
    rateDiffPoints,
    comparisonPeriodWord,
    trend,
  };
}

export interface BudgetTrackingCategoryMeta {
  category: string;
  limitAmount: number;
  color: string;
}

export interface BudgetTrackingYearlyRow {
  monthKey: string;
  label: string;
  periodTitle: string;
  budgetLimit: number;
  actualSpent: number | null;
  variance: number;
  isOverBudget: boolean;
  isFuture: boolean;
  isCurrentMonth: boolean;
}

export interface BudgetTrackingMonthlyRow {
  category: string;
  budgetLimit: number;
  actualSpent: number;
  variance: number;
  isOverBudget: boolean;
  color: string;
}

export function buildBudgetTrackingData(params: {
  budgetPlans: BudgetPlan[];
  scopedTransactions: Transaction[];
  space: SpaceKind;
  householdId?: string;
  currentUserId: string;
  periodSelection: PeriodSelection;
  customCategories: UserCategory[];
  todayMonthKey: string;
  isDark: boolean;
}): {
  categories: BudgetTrackingCategoryMeta[];
  yearlyRows: BudgetTrackingYearlyRow[];
  monthlyRows: BudgetTrackingMonthlyRow[];
  totalAllocated: number;
  totalPeriodLimit: number;
  totalPeriodSpent: number;
  budgetedToDate: number;
  spentToDate: number;
  remainingToDate: number;
  overBudgetMonthCount: number;
  hasFutureMonths: boolean;
} {
  const {
    budgetPlans,
    scopedTransactions,
    space,
    householdId,
    currentUserId,
    periodSelection,
    customCategories,
    todayMonthKey,
    isDark,
  } = params;

  const scopedPlans = budgetPlans
    .filter((bp) => {
      if (bp.scope !== space) return false;
      if (space === 'personal') return bp.ownerId === currentUserId;
      return bp.householdId === householdId;
    })
    .slice()
    .sort((a, b) => a.category.localeCompare(b.category));

  const categories: BudgetTrackingCategoryMeta[] = scopedPlans.map((bp) => ({
    category: bp.category,
    limitAmount: bp.limitAmount,
    color: resolveCategoryVisual(bp.category, customCategories, isDark).color,
  }));

  const totalAllocated = categories.reduce((sum, c) => sum + c.limitAmount, 0);

  const spentByMonth = new Map<string, number>();
  for (const tx of scopedTransactions) {
    if (tx.kind === 'expense') {
      const mKey = tx.occurredOn.slice(0, 7);
      spentByMonth.set(mKey, (spentByMonth.get(mKey) ?? 0) + tx.amount);
    }
  }

  const selectedYear = periodSelection.yearKey;
  const yearlyRows: BudgetTrackingYearlyRow[] = REPORT_MONTH_SHORT.map((shortMonth, idx) => {
    const mm = String(idx + 1).padStart(2, '0');
    const mKey = `${selectedYear}-${mm}`;
    const isFuture = mKey > todayMonthKey;
    const isCurrentMonth = mKey === todayMonthKey;
    const spentVal = isFuture ? null : spentByMonth.get(mKey) ?? 0;
    const variance = isFuture ? 0 : totalAllocated - (spentVal ?? 0);

    return {
      monthKey: mKey,
      label: shortMonth,
      periodTitle: formatShortMonthYear(mKey),
      budgetLimit: totalAllocated,
      actualSpent: spentVal,
      variance,
      isOverBudget: !isFuture && totalAllocated > 0 && (spentVal ?? 0) > totalAllocated,
      isFuture,
      isCurrentMonth,
    };
  });

  const elapsedRows = yearlyRows.filter((r) => !r.isFuture);
  const budgetedToDate = elapsedRows.reduce((sum, r) => sum + r.budgetLimit, 0);
  const spentToDate = elapsedRows.reduce((sum, r) => sum + (r.actualSpent ?? 0), 0);
  const remainingToDate = budgetedToDate - spentToDate;
  const overBudgetMonthCount = elapsedRows.filter((r) => r.isOverBudget).length;
  const hasFutureMonths = yearlyRows.some((r) => r.isFuture);

  let periodScale = 1;
  if (periodSelection.granularity === 'weekly') {
    periodScale = 7 / 30;
  } else if (periodSelection.granularity === 'daily') {
    periodScale = 1 / 30;
  } else if (periodSelection.granularity === 'custom') {
    const { startIso, endIso } = getPeriodBounds(periodSelection);
    const days = Math.max(
      1,
      Math.round((parseIsoDate(endIso).getTime() - parseIsoDate(startIso).getTime()) / (1000 * 60 * 60 * 24)) + 1
    );
    periodScale = days / 30;
  }

  const { startIso: pStart, endIso: pEnd } = getPeriodBounds(periodSelection);
  const periodSpentByCat = new Map<string, number>();
  for (const tx of scopedTransactions) {
    if (tx.kind === 'expense' && isIsoDateInRange(tx.occurredOn, pStart, pEnd)) {
      periodSpentByCat.set(tx.category, (periodSpentByCat.get(tx.category) ?? 0) + tx.amount);
    }
  }

  const monthlyRows: BudgetTrackingMonthlyRow[] = categories.map((cat) => {
    const budgetLimit = Math.round((cat.limitAmount * periodScale + Number.EPSILON) * 100) / 100;
    const actualSpent = Math.round(((periodSpentByCat.get(cat.category) ?? 0) + Number.EPSILON) * 100) / 100;
    return {
      category: cat.category,
      budgetLimit,
      actualSpent,
      variance: budgetLimit - actualSpent,
      isOverBudget: budgetLimit > 0 && actualSpent > budgetLimit,
      color: cat.color,
    };
  });

  const totalPeriodLimit = monthlyRows.reduce((sum, r) => sum + r.budgetLimit, 0);
  const totalPeriodSpent = monthlyRows.reduce((sum, r) => sum + r.actualSpent, 0);

  return {
    categories,
    yearlyRows,
    monthlyRows,
    totalAllocated,
    totalPeriodLimit,
    totalPeriodSpent,
    budgetedToDate,
    spentToDate,
    remainingToDate,
    overBudgetMonthCount,
    hasFutureMonths,
  };
}

export interface PeriodComparisonTotals {
  periodKey: string;
  label: string;
  income: number;
  expenses: number;
  net: number;
}

export interface ComparisonCategoryMeta {
  name: string;
  color: string;
}

export type ComparisonCategoryBarRow = {
  periodKey: string;
  label: string;
  totalAmount: number;
  amountByCat: Record<string, number>;
  displayPctByCat: Record<string, number>;
} & Record<string, number | string | Record<string, number>>;

export function buildPeriodComparisonByCategory(params: {
  scopedTransactions: Transaction[];
  mode: 'month' | 'year';
  periodA: string;
  periodB: string;
  customCategories: UserCategory[];
  isDark: boolean;
}): {
  periodALabel: string;
  periodBLabel: string;
  totals: [PeriodComparisonTotals, PeriodComparisonTotals];
  incomeCategories: ComparisonCategoryMeta[];
  incomeRows: [ComparisonCategoryBarRow, ComparisonCategoryBarRow];
  expenseCategories: ComparisonCategoryMeta[];
  expenseRows: [ComparisonCategoryBarRow, ComparisonCategoryBarRow];
} {
  const { scopedTransactions, mode, periodA, periodB, customCategories, isDark } = params;

  const formatKeyLabel = (key: string) => (mode === 'month' ? formatShortMonthYear(key) : key);
  const matchesKey = (tx: Transaction, key: string) =>
    mode === 'month' ? tx.occurredOn.slice(0, 7) === key : tx.occurredOn.slice(0, 4) === key;

  const txA = scopedTransactions.filter((t) => matchesKey(t, periodA));
  const txB = scopedTransactions.filter((t) => matchesKey(t, periodB));

  const sumTotals = (txs: Transaction[], periodKey: string): PeriodComparisonTotals => {
    let income = 0;
    let expenses = 0;
    for (const t of txs) {
      if (t.kind === 'income') income += t.amount;
      else if (t.kind === 'expense') expenses += t.amount;
    }
    return {
      periodKey,
      label: formatKeyLabel(periodKey),
      income,
      expenses,
      net: income - expenses,
    };
  };

  const buildBreakdown = (kind: 'income' | 'expense') => {
    const mapA = new Map<string, number>();
    const mapB = new Map<string, number>();
    const categorySet = new Set<string>();

    for (const t of txA) {
      if (t.kind === kind && t.amount > 0) {
        categorySet.add(t.category);
        mapA.set(t.category, (mapA.get(t.category) ?? 0) + t.amount);
      }
    }
    for (const t of txB) {
      if (t.kind === kind && t.amount > 0) {
        categorySet.add(t.category);
        mapB.set(t.category, (mapB.get(t.category) ?? 0) + t.amount);
      }
    }

    const categoryNames = Array.from(categorySet).sort((a, b) => a.localeCompare(b));
    const categories: ComparisonCategoryMeta[] = categoryNames.map((name) => ({
      name,
      color: resolveCategoryVisual(name, customCategories, isDark).color,
    }));

    const buildRow = (periodKey: string, map: Map<string, number>): ComparisonCategoryBarRow => {
      let total = 0;
      for (const amt of map.values()) total += amt;

      const amountByCat: Record<string, number> = {};
      const displayPctByCat: Record<string, number> = {};
      const row: ComparisonCategoryBarRow = {
        periodKey,
        label: formatKeyLabel(periodKey),
        totalAmount: total,
        amountByCat,
        displayPctByCat,
      };

      for (const cat of categoryNames) {
        const amt = map.get(cat) ?? 0;
        const rawPct = total > 0 ? (amt / total) * 100 : 0;
        amountByCat[cat] = amt;
        displayPctByCat[cat] = total > 0 ? Math.round(rawPct) : 0;
        row[cat] = rawPct;
      }

      return row;
    };

    return {
      categories,
      rows: [buildRow(periodA, mapA), buildRow(periodB, mapB)] as [
        ComparisonCategoryBarRow,
        ComparisonCategoryBarRow,
      ],
    };
  };

  const incomeData = buildBreakdown('income');
  const expenseData = buildBreakdown('expense');

  return {
    periodALabel: formatKeyLabel(periodA),
    periodBLabel: formatKeyLabel(periodB),
    totals: [sumTotals(txA, periodA), sumTotals(txB, periodB)],
    incomeCategories: incomeData.categories,
    incomeRows: incomeData.rows,
    expenseCategories: expenseData.categories,
    expenseRows: expenseData.rows,
  };
}

export function getVisibleTransactions(params: {
  transactions: Transaction[];
  space: SpaceKind;
  householdId?: string;
  monthKey: MonthKey;
  currentUserId: string;
}): Transaction[] {
  const { transactions, space, householdId, monthKey, currentUserId } = params;

  return getScopedTransactions({ transactions, space, householdId, currentUserId })
    .filter((tx) => tx.monthKey === monthKey)
    .sort((a, b) => b.occurredOn.localeCompare(a.occurredOn));
}

export function computeScopeMetrics(params: {
  transactions: Transaction[];
  budgetPlans: BudgetPlan[];
  goals: SavingsGoal[];
  space: SpaceKind;
  householdId?: string;
  monthKey: MonthKey;
  currentUserId: string;
}): DerivedMetrics {
  const { transactions, budgetPlans, goals, space, householdId, monthKey, currentUserId } = params;

  const scopedTx = getVisibleTransactions({
    transactions,
    space,
    householdId,
    monthKey,
    currentUserId,
  });

  const incomeTx = scopedTx.filter((t) => t.kind === 'income');
  const expenseTx = scopedTx.filter((t) => t.kind === 'expense');
  const savingsTx = scopedTx.filter((t) => t.kind === 'goal_contribution');

  const income = incomeTx.reduce((sum, t) => sum + t.amount, 0);
  const spent = expenseTx.reduce((sum, t) => sum + t.amount, 0);
  const savingsThisPeriod = savingsTx.reduce((sum, t) => sum + t.amount, 0);
  const incomeContributorCount = new Set(incomeTx.map((t) => t.payerId)).size;

  const scopedPlans = budgetPlans.filter((bp) => {
    if (bp.scope !== space) return false;
    if (space === 'personal') {
      return bp.ownerId === currentUserId;
    }
    return bp.householdId === householdId;
  });

  const spentByCategory = new Map<string, number>();
  for (const tx of expenseTx) {
    spentByCategory.set(tx.category, (spentByCategory.get(tx.category) ?? 0) + tx.amount);
  }

  const categoryBudgets: BudgetCategory[] = scopedPlans.map((bp) => {
    const catSpent = spentByCategory.get(bp.category) ?? 0;
    return {
      id: bp.id,
      category: bp.category,
      spentCad: catSpent,
      limitCad: bp.limitAmount,
      tone: getToneForUsage(catSpent, bp.limitAmount),
      scope: bp.scope,
      featuredOnOverview: true,
      alertThresholds: bp.alertThresholds ?? [80, 90, 100],
    };
  });

  for (const [cat, catSpent] of spentByCategory.entries()) {
    if (!scopedPlans.some((bp) => bp.category === cat)) {
      categoryBudgets.push({
        id: `adhoc-${cat}`,
        category: cat,
        spentCad: catSpent,
        limitCad: catSpent,
        tone: 'ochre',
        scope: space,
        featuredOnOverview: false,
        alertThresholds: [],
      });
    }
  }

  const totalBudgetLimit = scopedPlans.reduce((sum, bp) => sum + bp.limitAmount, 0);
  const budgetRemaining = totalBudgetLimit - spent;

  const scopedGoals = goals.filter((g) => {
    if (g.scope !== space) return false;
    if (space === 'personal') return g.ownerId === currentUserId;
    return g.householdId === householdId;
  });

  const savingsRecordedThisScope = scopedGoals.reduce(
    (sum, g) => sum + g.contributions.reduce((s, c) => s + c.amount, 0),
    0
  );
  const savingsTargetTotal = scopedGoals.reduce((sum, g) => sum + g.targetAmount, 0);
  const savingsProgressPct =
    savingsTargetTotal > 0 ? Math.round((savingsRecordedThisScope / savingsTargetTotal) * 100) : 0;

  return {
    income,
    incomeContributorCount,
    spent,
    savingsThisPeriod,
    availableToPlan: income - spent,
    totalBudgetLimit,
    budgetRemaining,
    savingsRecordedThisScope,
    savingsTargetTotal,
    savingsProgressPct,
    categoryBudgets,
  };
}

export interface MemberNetBalance {
  memberId: string;
  name: string;
  initials: string;
  netBalance: number;
}

export interface SimplifiedDebt {
  fromMemberId: string;
  fromName: string;
  fromInitials: string;
  toMemberId: string;
  toName: string;
  toInitials: string;
  amount: number;
}

export function computeGroupBalances(group: ExpenseGroup): {
  memberBalances: MemberNetBalance[];
  debts: SimplifiedDebt[];
  totalSpent: number;
} {
  const netMap = new Map<string, number>();
  for (const m of group.members) {
    netMap.set(m.id, 0);
  }

  let totalSpent = 0;

  for (const exp of group.expenses) {
    totalSpent += exp.totalAmount;
    netMap.set(exp.paidById, (netMap.get(exp.paidById) ?? 0) + exp.totalAmount);
    for (const alloc of exp.allocations) {
      netMap.set(alloc.memberId, (netMap.get(alloc.memberId) ?? 0) - alloc.shareAmount);
    }
  }

  for (const stl of group.settlements) {
    netMap.set(stl.fromMemberId, (netMap.get(stl.fromMemberId) ?? 0) + stl.amount);
    netMap.set(stl.toMemberId, (netMap.get(stl.toMemberId) ?? 0) - stl.amount);
  }

  const memberBalances: MemberNetBalance[] = group.members.map((m) => ({
    memberId: m.id,
    name: m.name,
    initials: m.initials,
    netBalance: Math.round((netMap.get(m.id) ?? 0) * 100) / 100,
  }));

  const debtors = memberBalances
    .filter((b) => b.netBalance < -0.5)
    .map((b) => ({ ...b, remaining: Math.abs(b.netBalance) }))
    .sort((a, b) => b.remaining - a.remaining);

  const creditors = memberBalances
    .filter((b) => b.netBalance > 0.5)
    .map((b) => ({ ...b, remaining: b.netBalance }))
    .sort((a, b) => b.remaining - a.remaining);

  const debts: SimplifiedDebt[] = [];
  let i = 0;
  let j = 0;

  while (i < debtors.length && j < creditors.length) {
    const d = debtors[i];
    const c = creditors[j];
    const settleAmt = Math.round(Math.min(d.remaining, c.remaining));

    if (settleAmt > 0) {
      debts.push({
        fromMemberId: d.memberId,
        fromName: d.name,
        fromInitials: d.initials,
        toMemberId: c.memberId,
        toName: c.name,
        toInitials: c.initials,
        amount: settleAmt,
      });
    }

    d.remaining -= settleAmt;
    c.remaining -= settleAmt;

    if (d.remaining <= 0.5) i += 1;
    if (c.remaining <= 0.5) j += 1;
  }

  return { memberBalances, debts, totalSpent };
}

export function calculateSplitAllocations(params: {
  totalAmount: number;
  participantIds: string[];
  method: SplitMethod;
  percentages: Record<string, number>;
  customAmounts: Record<string, number>;
}): { allocations: SplitAllocation[]; error: string | null } {
  const { totalAmount, participantIds, method, percentages, customAmounts } = params;

  if (participantIds.length === 0) {
    return { allocations: [], error: 'Select at least one group member to split with.' };
  }
  if (totalAmount <= 0) {
    return { allocations: [], error: 'Enter an amount greater than 0.' };
  }

  if (method === 'equal') {
    const count = participantIds.length;
    const base = Math.floor((totalAmount * 100) / count) / 100;
    let remainder = Math.round((totalAmount - base * count) * 100) / 100;

    const allocations = participantIds.map((id) => {
      const extra = remainder > 0 ? Math.min(0.01, remainder) : 0;
      remainder = Math.round((remainder - extra) * 100) / 100;
      return {
        memberId: id,
        shareAmount: Math.round((base + extra) * 100) / 100,
      };
    });
    return { allocations, error: null };
  }

  if (method === 'percentage') {
    const sumPct = participantIds.reduce((s, id) => s + (percentages[id] ?? 0), 0);
    if (Math.abs(sumPct - 100) > 0.1) {
      return {
        allocations: [],
        error: `Percentages must add up to 100% (currently ${sumPct.toFixed(1)}%).`,
      };
    }
    const allocations = participantIds.map((id) => {
      const pct = percentages[id] ?? 0;
      return {
        memberId: id,
        percentage: pct,
        shareAmount: Math.round(totalAmount * (pct / 100) * 100) / 100,
      };
    });
    return { allocations, error: null };
  }

  const sumCustom = participantIds.reduce((s, id) => s + (customAmounts[id] ?? 0), 0);
  if (Math.abs(sumCustom - totalAmount) > 0.5) {
    return {
      allocations: [],
      error: `Custom shares must equal ${totalAmount} (currently ${sumCustom}).`,
    };
  }
  const allocations = participantIds.map((id) => ({
    memberId: id,
    shareAmount: customAmounts[id] ?? 0,
  }));
  return { allocations, error: null };
}

export type BudgetPerformanceStatus = 'On track' | 'Near limit' | 'Over limit';

export interface BudgetCategoryPerformance {
  id: string;
  category: string;
  spent: number;
  limit: number;
  remaining: number;
  pct: number;
  status: BudgetPerformanceStatus;
  nearThreshold: number;
  alertThresholds: number[];
}

export interface PeriodBudgetPerformance {
  totalBudgetLimit: number;
  totalSpentInBudgeted: number;
  totalRemaining: number;
  overallPct: number;
  overallStatus: BudgetPerformanceStatus;
  scaleNote: string;
  onTrackCount: number;
  nearLimitCount: number;
  overLimitCount: number;
  categories: BudgetCategoryPerformance[];
}

export function getNearLimitThreshold(alertThresholds?: number[]): number {
  const below100 = (alertThresholds ?? []).filter((t) => t > 0 && t < 100);
  if (below100.length > 0) {
    return Math.min(...below100);
  }
  return 80;
}

export function computeBudgetPerformanceForPeriod(params: {
  budgetPlans: BudgetPlan[];
  periodTransactions: Transaction[];
  periodSelection: PeriodSelection;
  space: SpaceKind;
  householdId?: string;
  currentUserId: string;
}): PeriodBudgetPerformance {
  const {
    budgetPlans,
    periodTransactions,
    periodSelection,
    space,
    householdId,
    currentUserId,
  } = params;

  const scopedPlans = budgetPlans.filter((bp) => {
    if (bp.scope !== space) return false;
    if (space === 'personal') return bp.ownerId === currentUserId;
    return bp.householdId === householdId;
  });

  let periodScale = 1;
  let scaleNote = 'Monthly limits';
  if (periodSelection.granularity === 'weekly') {
    periodScale = 7 / 30;
    scaleNote = 'Prorated weekly from monthly limits';
  } else if (periodSelection.granularity === 'yearly') {
    periodScale = 12;
    scaleNote = 'Annualized (12× monthly limits)';
  } else if (periodSelection.granularity === 'daily') {
    periodScale = 1 / 30;
    scaleNote = 'Daily share of monthly limits';
  } else if (periodSelection.granularity === 'custom') {
    const { startIso, endIso } = getPeriodBounds(periodSelection);
    const s = parseIsoDate(startIso);
    const e = parseIsoDate(endIso);
    const days = Math.max(
      1,
      Math.round((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24)) + 1
    );
    periodScale = days / 30;
    scaleNote = `Prorated (${days} days) from monthly limits`;
  }

  const spentByCategory = new Map<string, number>();
  for (const tx of periodTransactions) {
    if (tx.kind === 'expense') {
      spentByCategory.set(tx.category, (spentByCategory.get(tx.category) ?? 0) + tx.amount);
    }
  }

  const categories: BudgetCategoryPerformance[] = scopedPlans.map((bp) => {
    const limit = Math.max(1, Math.round(bp.limitAmount * periodScale));
    const spent = spentByCategory.get(bp.category) ?? 0;
    const remaining = limit - spent;
    const pct = Math.round((spent / limit) * 100);
    const thresholds = bp.alertThresholds && bp.alertThresholds.length > 0 ? bp.alertThresholds : [80, 90, 100];
    const nearThreshold = getNearLimitThreshold(thresholds);
    const status: BudgetPerformanceStatus =
      spent > limit ? 'Over limit' : pct >= nearThreshold ? 'Near limit' : 'On track';

    return {
      id: bp.id,
      category: bp.category,
      spent,
      limit,
      remaining,
      pct,
      status,
      nearThreshold,
      alertThresholds: thresholds,
    };
  });

  const totalBudgetLimit = categories.reduce((sum, c) => sum + c.limit, 0);
  const totalSpentInBudgeted = categories.reduce((sum, c) => sum + c.spent, 0);
  const totalRemaining = totalBudgetLimit - totalSpentInBudgeted;
  const overallPct =
    totalBudgetLimit > 0 ? Math.round((totalSpentInBudgeted / totalBudgetLimit) * 100) : 0;
  const overallNear =
    categories.length > 0
      ? Math.min(...categories.map((c) => c.nearThreshold))
      : 80;
  const overallStatus: BudgetPerformanceStatus =
    totalBudgetLimit > 0 && totalSpentInBudgeted > totalBudgetLimit
      ? 'Over limit'
      : totalBudgetLimit > 0 && overallPct >= overallNear
        ? 'Near limit'
        : 'On track';

  return {
    totalBudgetLimit,
    totalSpentInBudgeted,
    totalRemaining,
    overallPct,
    overallStatus,
    scaleNote,
    onTrackCount: categories.filter((c) => c.status === 'On track').length,
    nearLimitCount: categories.filter((c) => c.status === 'Near limit').length,
    overLimitCount: categories.filter((c) => c.status === 'Over limit').length,
    categories,
  };
}

export interface GoalPeriodProgress {
  periodKey: string;
  periodLabel: string;
  savedInPeriod: number;
  lifetimeSaved: number;
  targetAmount: number;
  remaining: number;
  pct: number;
  isReached: boolean;
}

export function computeGoalProgressForPeriod(
  goal: SavingsGoal,
  _todayIso: string
): GoalPeriodProgress {
  const lifetimeSaved = goal.contributions.reduce((s, c) => s + c.amount, 0);
  const savedInPeriod = lifetimeSaved;
  const remaining = Math.max(0, goal.targetAmount - savedInPeriod);
  const pct =
    goal.targetAmount > 0 ? Math.min(100, Math.round((savedInPeriod / goal.targetAmount) * 100)) : 0;

  return {
    periodKey: 'cumulative',
    periodLabel: goal.targetDate ? 'Target date' : 'Savings goal',
    savedInPeriod,
    lifetimeSaved,
    targetAmount: goal.targetAmount,
    remaining,
    pct,
    isReached: goal.targetAmount > 0 && savedInPeriod >= goal.targetAmount,
  };
}
