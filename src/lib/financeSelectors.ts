import { BASE_CASH_FLOW } from '../data/sampleData';
import type {
  BudgetCategory,
  BudgetPlan,
  BudgetTone,
  CashFlowPoint,
  CountryCode,
  ExpenseGroup,
  LanguageCode,
  MonthKey,
  PeriodSelection,
  SavingsGoal,
  SpaceKind,
  SplitAllocation,
  SplitMethod,
  Transaction,
} from '../types/finance';
import {
  addDaysIso,
  formatConciseRange,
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

export function buildPeriodTrendSeries(params: {
  scopedTransactions: Transaction[];
  periodSelection: PeriodSelection;
  space: SpaceKind;
  currencyMultiplier?: number;
}): CashFlowPoint[] {
  const { scopedTransactions, periodSelection, space, currencyMultiplier = 1 } = params;
  const { granularity } = periodSelection;

  const sumRange = (startIso: string, endIso: string) => {
    let income = 0;
    let expenses = 0;
    let savings = 0;
    for (const tx of scopedTransactions) {
      if (tx.occurredOn >= startIso && tx.occurredOn <= endIso) {
        if (tx.kind === 'income') income += tx.amount;
        else if (tx.kind === 'expense') expenses += tx.amount;
        else if (tx.kind === 'goal_contribution') savings += tx.amount;
      }
    }
    return { income, expenses, savings };
  };

  if (granularity === 'daily') {
    const points: CashFlowPoint[] = [];
    for (let offset = -6; offset <= 0; offset += 1) {
      const dayIso = addDaysIso(periodSelection.dateIso, offset);
      const totals = sumRange(dayIso, dayIso);
      points.push({
        label: formatShortDate(dayIso),
        periodTitle: formatShortDate(dayIso, { includeYear: true, includeWeekday: true }),
        income: totals.income,
        expenses: totals.expenses,
        savings: totals.savings,
      });
    }
    return points;
  }

  if (granularity === 'weekly') {
    const { startIso } = getPeriodBounds(periodSelection);
    const points: CashFlowPoint[] = [];
    for (let i = 0; i < 7; i += 1) {
      const dayIso = addDaysIso(startIso, i);
      const totals = sumRange(dayIso, dayIso);
      points.push({
        label: formatShortDate(dayIso),
        periodTitle: formatShortDate(dayIso, { includeYear: true, includeWeekday: true }),
        income: totals.income,
        expenses: totals.expenses,
        savings: totals.savings,
      });
    }
    return points;
  }

  if (granularity === 'monthly') {
    const { startIso, endIso } = getMonthBounds(periodSelection.monthKey);
    const lastDayNum = Number(endIso.slice(8, 10)) || 30;
    const ranges: Array<[number, number]> = [
      [1, 7],
      [8, 14],
      [15, 21],
      [22, lastDayNum],
    ];
    return ranges.map(([d1, d2]) => {
      const prefix = startIso.slice(0, 8);
      const rStart = `${prefix}${String(d1).padStart(2, '0')}`;
      const rEnd = `${prefix}${String(d2).padStart(2, '0')}`;
      const totals = sumRange(rStart, rEnd);
      return {
        label: `${formatShortDate(rStart).split(' ')[0]} ${d1}–${d2}`,
        periodTitle: formatConciseRange(rStart, rEnd),
        income: totals.income,
        expenses: totals.expenses,
        savings: totals.savings,
      };
    });
  }

  if (granularity === 'yearly') {
    const year = periodSelection.yearKey;
    const months = [
      '01', '02', '03', '04', '05', '06',
      '07', '08', '09', '10', '11', '12',
    ];
    const shortNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    // Use historical monthly baseline for 2026 Jun-Aug if no detailed transactions exist, and real transactions whenever present
    const baseline2026 = BASE_CASH_FLOW[space].monthly;
    const baselineMap = new Map<string, { income: number; expenses: number }>([
      ['2026-06', { income: baseline2026[0]?.income ?? 0, expenses: baseline2026[0]?.expenses ?? 0 }],
      ['2026-07', { income: baseline2026[1]?.income ?? 0, expenses: baseline2026[1]?.expenses ?? 0 }],
      ['2026-08', { income: baseline2026[2]?.income ?? 0, expenses: baseline2026[2]?.expenses ?? 0 }],
    ]);

    return months.map((mm, idx) => {
      const mKey = `${year}-${mm}`;
      const { startIso, endIso } = getMonthBounds(mKey);
      const txTotals = sumRange(startIso, endIso);
      const hasTx = txTotals.income > 0 || txTotals.expenses > 0;
      const fallback = baselineMap.get(mKey);

      const income = hasTx
        ? txTotals.income
        : fallback
          ? Math.round(fallback.income * currencyMultiplier)
          : year === '2025'
            ? Math.round((space === 'personal' ? 5100 : 7800) * currencyMultiplier)
            : 0;
      const expenses = hasTx
        ? txTotals.expenses
        : fallback
          ? Math.round(fallback.expenses * currencyMultiplier)
          : year === '2025'
            ? Math.round((space === 'personal' ? 2450 : 5050) * currencyMultiplier)
            : 0;

      return {
        label: shortNames[idx],
        periodTitle: formatShortMonthYear(mKey),
        income,
        expenses,
        savings: txTotals.savings,
      };
    });
  }

  // Custom period
  const { startIso, endIso } = getPeriodBounds(periodSelection);
  const startDate = parseIsoDate(startIso);
  const endDate = parseIsoDate(endIso);
  const totalDays = Math.max(
    1,
    Math.round((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24)) + 1
  );

  if (totalDays <= 14) {
    const points: CashFlowPoint[] = [];
    for (let i = 0; i < totalDays; i += 1) {
      const dayIso = addDaysIso(startIso, i);
      const totals = sumRange(dayIso, dayIso);
      points.push({
        label: formatShortDate(dayIso),
        periodTitle: formatShortDate(dayIso, { includeYear: true, includeWeekday: true }),
        income: totals.income,
        expenses: totals.expenses,
        savings: totals.savings,
      });
    }
    return points;
  }

  // Split longer custom ranges into up to 6 even buckets
  const bucketCount = Math.min(6, Math.max(3, Math.ceil(totalDays / 7)));
  const bucketSize = Math.ceil(totalDays / bucketCount);
  const points: CashFlowPoint[] = [];
  for (let i = 0; i < totalDays; i += bucketSize) {
    const bStart = addDaysIso(startIso, i);
    const bEndOffset = Math.min(totalDays - 1, i + bucketSize - 1);
    const bEnd = addDaysIso(startIso, bEndOffset);
    const totals = sumRange(bStart, bEnd);
    points.push({
      label: formatShortDate(bStart),
      periodTitle: formatConciseRange(bStart, bEnd),
      income: totals.income,
      expenses: totals.expenses,
      savings: totals.savings,
    });
  }
  return points;
}

export function buildPeriodComparisonPoints(params: {
  scopedTransactions: Transaction[];
  periodSelection: PeriodSelection;
  space: SpaceKind;
  currencyMultiplier?: number;
}): CashFlowPoint[] {
  const { scopedTransactions, periodSelection, space, currencyMultiplier = 1 } = params;
  const { granularity } = periodSelection;

  const sumRange = (startIso: string, endIso: string) => {
    let income = 0;
    let expenses = 0;
    let savings = 0;
    for (const tx of scopedTransactions) {
      if (tx.occurredOn >= startIso && tx.occurredOn <= endIso) {
        if (tx.kind === 'income') income += tx.amount;
        else if (tx.kind === 'expense') expenses += tx.amount;
        else if (tx.kind === 'goal_contribution') savings += tx.amount;
      }
    }
    return { income, expenses, savings };
  };

  if (granularity === 'daily') {
    const points: CashFlowPoint[] = [];
    for (let offset = -3; offset <= 0; offset += 1) {
      const dayIso = addDaysIso(periodSelection.dateIso, offset);
      const totals = sumRange(dayIso, dayIso);
      points.push({
        label: formatShortDate(dayIso),
        periodTitle: formatShortDate(dayIso, { includeYear: true }),
        income: totals.income,
        expenses: totals.expenses,
        savings: totals.savings,
      });
    }
    return points;
  }

  if (granularity === 'weekly') {
    const points: CashFlowPoint[] = [];
    for (let w = -3; w <= 0; w += 1) {
      const wStart = addDaysIso(periodSelection.weekStartIso, w * 7);
      const wEnd = addDaysIso(wStart, 6);
      const totals = sumRange(wStart, wEnd);
      points.push({
        label: formatShortDate(wStart),
        periodTitle: formatConciseRange(wStart, wEnd),
        income: totals.income,
        expenses: totals.expenses,
        savings: totals.savings,
      });
    }
    return points;
  }

  if (granularity === 'monthly') {
    const months = getPreviousMonths(periodSelection.monthKey, 4);
    const baseMonthly = BASE_CASH_FLOW[space].monthly;
    const baseMap = new Map<string, { income: number; expenses: number }>([
      ['2026-06', baseMonthly[0]],
      ['2026-07', baseMonthly[1]],
      ['2026-08', baseMonthly[2]],
    ]);

    return months.map((mKey) => {
      const { startIso, endIso } = getMonthBounds(mKey);
      const totals = sumRange(startIso, endIso);
      const hasTx = totals.income > 0 || totals.expenses > 0;
      const fallback = baseMap.get(mKey);
      return {
        label: formatShortMonthYear(mKey),
        periodTitle: formatShortMonthYear(mKey),
        income: hasTx ? totals.income : fallback ? Math.round(fallback.income * currencyMultiplier) : 0,
        expenses: hasTx ? totals.expenses : fallback ? Math.round(fallback.expenses * currencyMultiplier) : 0,
        savings: totals.savings,
      };
    });
  }

  if (granularity === 'yearly') {
    const targetYear = Number(periodSelection.yearKey) || 2026;
    const baseYears = new Map(BASE_CASH_FLOW[space].yearly.map((y) => [y.label, y]));
    const years = [targetYear - 3, targetYear - 2, targetYear - 1, targetYear].map(String);

    return years.map((yr) => {
      const totals = sumRange(`${yr}-01-01`, `${yr}-12-31`);
      const baseline = baseYears.get(yr);
      return {
        label: yr,
        periodTitle: yr,
        income: baseline
          ? Math.round(baseline.income * currencyMultiplier)
          : totals.income,
        expenses: baseline
          ? Math.round(baseline.expenses * currencyMultiplier)
          : totals.expenses,
        savings: totals.savings,
      };
    });
  }

  // Custom period: compare prior equal-length period vs selected range
  const { startIso, endIso } = getPeriodBounds(periodSelection);
  const s = parseIsoDate(startIso);
  const e = parseIsoDate(endIso);
  const spanDays = Math.max(1, Math.round((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24)) + 1);
  const prevEnd = addDaysIso(startIso, -1);
  const prevStart = addDaysIso(startIso, -spanDays);

  const prevTotals = sumRange(prevStart, prevEnd);
  const currTotals = sumRange(startIso, endIso);

  return [
    {
      label: formatConciseRange(prevStart, prevEnd),
      periodTitle: `Previous ${spanDays}d (${formatConciseRange(prevStart, prevEnd)})`,
      income: prevTotals.income,
      expenses: prevTotals.expenses,
      savings: prevTotals.savings,
    },
    {
      label: formatConciseRange(startIso, endIso),
      periodTitle: `Selected (${formatConciseRange(startIso, endIso)})`,
      income: currTotals.income,
      expenses: currTotals.expenses,
      savings: currTotals.savings,
    },
  ];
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
