import { WEEK_OPTIONS } from '../data/sampleData';
import type {
  BudgetCategory,
  BudgetPlan,
  BudgetTone,
  CashFlowPoint,
  ExpenseGroup,
  MonthKey,
  PeriodGranularity,
  SavingsGoal,
  SpaceKind,
  SplitAllocation,
  SplitMethod,
  Transaction,
  WeekKey,
  YearKey,
} from '../types/finance';

export interface DerivedMetrics {
  income: number;
  incomeContributorCount: number;
  spent: number;
  availableToPlan: number;
  totalBudgetLimit: number;
  budgetRemaining: number;
  savingsRecordedThisScope: number;
  savingsTargetTotal: number;
  savingsProgressPct: number;
  categoryBudgets: BudgetCategory[];
}

function getToneForUsage(spent: number, limit: number): BudgetTone {
  if (limit <= 0) return 'forest';
  const ratio = spent / limit;
  if (ratio >= 1) return 'terracotta';
  if (ratio >= 0.8) return 'ochre';
  return 'forest';
}

export function getTransactionsForPeriod(params: {
  transactions: Transaction[];
  space: SpaceKind;
  householdId?: string;
  period: PeriodGranularity;
  weekKey: WeekKey;
  monthKey: MonthKey;
  yearKey: YearKey;
  currentUserId: string;
}): Transaction[] {
  const { transactions, space, householdId, period, weekKey, monthKey, yearKey, currentUserId } =
    params;

  const weekRange = WEEK_OPTIONS.find((w) => w.key === weekKey) ?? WEEK_OPTIONS[1];

  return transactions
    .filter((tx) => {
      if (space === 'personal') {
        return tx.payerId === currentUserId;
      }
      return tx.visibility === 'shared' && tx.householdId === householdId;
    })
    .filter((tx) => {
      if (period === 'weekly') {
        return tx.occurredOn >= weekRange.startIso && tx.occurredOn <= weekRange.endIso;
      }
      if (period === 'yearly') {
        return tx.occurredOn.startsWith(yearKey);
      }
      return tx.monthKey === monthKey;
    })
    .sort((a, b) => b.occurredOn.localeCompare(a.occurredOn));
}

export function getVisibleTransactions(params: {
  transactions: Transaction[];
  space: SpaceKind;
  householdId?: string;
  monthKey: MonthKey;
  currentUserId: string;
}): Transaction[] {
  const { transactions, space, householdId, monthKey, currentUserId } = params;

  return transactions
    .filter((tx) => tx.monthKey === monthKey)
    .filter((tx) => {
      if (space === 'personal') {
        // Personal space shows ONLY the signed-in user's own entries (Personal + their Shared items)
        return tx.payerId === currentUserId;
      }
      // Household space shows ONLY entries explicitly shared with that household
      return tx.visibility === 'shared' && tx.householdId === householdId;
    })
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

  const income = incomeTx.reduce((sum, t) => sum + t.amount, 0);
  const spent = expenseTx.reduce((sum, t) => sum + t.amount, 0);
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
    availableToPlan: Math.max(0, income - spent),
    totalBudgetLimit,
    budgetRemaining,
    savingsRecordedThisScope,
    savingsTargetTotal,
    savingsProgressPct,
    categoryBudgets,
  };
}

export function buildReactiveCashFlow(params: {
  baseSeries: Record<PeriodGranularity, CashFlowPoint[]>;
  period: PeriodGranularity;
  currentMonthIncome: number;
  currentMonthExpenses: number;
}): CashFlowPoint[] {
  const series = params.baseSeries[params.period];
  if (params.period === 'monthly' && series.length > 0) {
    return series.map((pt, idx) =>
      idx === series.length - 1
        ? {
            ...pt,
            income: params.currentMonthIncome,
            expenses: params.currentMonthExpenses,
          }
        : pt
    );
  }
  return series;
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
