import type {
  BudgetCategory,
  CurrencyCode,
  ExpenseGroup,
  SavingsGoal,
  SpaceKind,
  Transaction,
  TransactionKind,
  UserCategory,
  YearKey,
} from '../types/finance';
import { adaptColorForTheme, resolveCategoryVisual } from './categoryRegistry';

export interface PieSlice {
  name: string;
  legendTitle?: string;
  value: number;
  pctOfExpenses: number;
  pctOfIncome: number;
  color: string;
  isGoalSlice?: boolean;
  groupedNames?: string[];
}

export type YearOption = YearKey;

// Distinct, high-contrast colors aligned with Nestwise's editorial tone
const CATEGORY_COLOR_MAP: Record<string, string> = {
  'Home & bills': '#1F5744',              // Deep forest green
  Groceries: '#C7983E',                   // Warm ochre gold
  Transport: '#356E8E',                   // Steel slate blue
  'Personal & gear': '#B85D49',           // Warm terracotta
  'Subscriptions & utilities': '#6E4C7A', // Plum aubergine
  'Household & wellness': '#2B8073',      // Deep teal
  'Eating out': '#8F6235',                // Warm bronze
  Salary: '#1F5744',
  Consulting: '#356E8E',
  Freelance: '#C7983E',
  Gift: '#6E4C7A',
};

const DISTINCT_PALETTE = [
  '#1F5744', // Deep forest green
  '#C7983E', // Warm ochre gold
  '#356E8E', // Steel slate blue
  '#B85D49', // Terracotta
  '#6E4C7A', // Plum aubergine
  '#2B8073', // Deep teal
  '#8F6235', // Warm bronze
  '#567A39', // Olive sage
  '#9C4962', // Muted berry
];

const OTHER_COLOR = '#6E7570'; // Distinct neutral slate for grouped "Other"

function pickDistinctColor(
  categoryName: string,
  usedColors: Set<string>,
  customCategories: UserCategory[] = [],
  isDark = false
): string {
  if (categoryName === 'Other') {
    return adaptColorForTheme(OTHER_COLOR, isDark);
  }
  const custom = customCategories.find(
    (c) => c.name.toLowerCase() === categoryName.toLowerCase()
  );
  if (custom) {
    const adaptedCustom = adaptColorForTheme(custom.color, isDark);
    if (!usedColors.has(adaptedCustom)) {
      usedColors.add(adaptedCustom);
      return adaptedCustom;
    }
  }
  const rawPreferred =
    CATEGORY_COLOR_MAP[categoryName] ?? resolveCategoryVisual(categoryName, customCategories).color;
  const preferred = rawPreferred ? adaptColorForTheme(rawPreferred, isDark) : '';
  if (preferred && !usedColors.has(preferred)) {
    usedColors.add(preferred);
    return preferred;
  }
  for (const candidate of DISTINCT_PALETTE) {
    const adapted = adaptColorForTheme(candidate, isDark);
    if (!usedColors.has(adapted)) {
      usedColors.add(adapted);
      return adapted;
    }
  }
  const idx = usedColors.size % DISTINCT_PALETTE.length;
  return adaptColorForTheme(DISTINCT_PALETTE[idx], isDark);
}

export function sliceFromSorted(
  sorted: { category: string; amount: number }[],
  periodIncome: number,
  maxPrimary: number,
  customCategories: UserCategory[] = [],
  isDark = false
): { slices: PieSlice[]; totalExpenses: number } {
  const total = sorted.reduce((sum, item) => sum + item.amount, 0);
  const safeTotal = total || 1;
  const safeIncome = periodIncome || 1;

  // Separate explicit 'Other' entries and small entries (< 5% share when 4+ categories exist)
  const explicitOther = sorted.filter((item) => item.category === 'Other');
  const named = sorted.filter((item) => item.category !== 'Other');

  const primary: { category: string; amount: number }[] = [];
  const groupedIntoOther: { category: string; amount: number }[] = [...explicitOther];

  for (const item of named) {
    const sharePct = (item.amount / safeTotal) * 100;
    const isSmallTail = named.length >= 6 && sharePct < 3 && primary.length >= 4;
    if (primary.length < maxPrimary && !isSmallTail) {
      primary.push(item);
    } else {
      groupedIntoOther.push(item);
    }
  }

  const usedColors = new Set<string>();

  const slices: PieSlice[] = primary.map((item) => ({
    name: item.category,
    value: item.amount,
    pctOfExpenses: Math.round((item.amount / safeTotal) * 100),
    pctOfIncome: Math.round((item.amount / safeIncome) * 100),
    color: pickDistinctColor(item.category, usedColors, customCategories, isDark),
  }));

  if (groupedIntoOther.length > 0) {
    const otherAmount = groupedIntoOther.reduce((sum, item) => sum + item.amount, 0);
    const otherNames = groupedIntoOther
      .map((r) => r.category)
      .filter((name) => name !== 'Other');

    slices.push({
      name: 'Other',
      value: otherAmount,
      pctOfExpenses: Math.round((otherAmount / safeTotal) * 100),
      pctOfIncome: Math.round((otherAmount / safeIncome) * 100),
      color: adaptColorForTheme(OTHER_COLOR, isDark),
      groupedNames: otherNames.length > 0 ? otherNames : undefined,
    });
  }

  return { slices, totalExpenses: total };
}

export function buildCategoryPieSlices(
  budgets: BudgetCategory[],
  space: SpaceKind,
  periodIncome: number,
  options?: { scale?: number; maxPrimary?: number; customCategories?: UserCategory[] }
): { slices: PieSlice[]; totalExpenses: number } {
  const scale = options?.scale ?? 1;
  const maxPrimary = options?.maxPrimary ?? 4;

  const scoped = budgets
    .filter((b) => b.scope === space && b.spentCad > 0)
    .map((b) => ({
      category: b.category,
      amount: Math.round(b.spentCad * scale),
    }))
    .sort((a, b) => b.amount - a.amount);

  return sliceFromSorted(scoped, periodIncome, maxPrimary, options?.customCategories);
}

// Realistic yearly category totals for 2026 & 2025
const YEARLY_CATEGORY_BASELINE: Record<
  SpaceKind,
  Record<string, { income: number; categories: { category: string; amount: number }[] }>
> = {
  personal: {
    '2026': {
      income: 58400,
      categories: [
        { category: 'Home & bills', amount: 18600 },
        { category: 'Groceries', amount: 4480 },
        { category: 'Transport', amount: 3560 },
        { category: 'Personal & gear', amount: 1620 },
        { category: 'Eating out', amount: 720 },
      ],
    },
    '2025': {
      income: 61400,
      categories: [
        { category: 'Home & bills', amount: 19200 },
        { category: 'Groceries', amount: 4620 },
        { category: 'Transport', amount: 3420 },
        { category: 'Personal & gear', amount: 1580 },
        { category: 'Eating out', amount: 780 },
      ],
    },
  },
  household: {
    '2026': {
      income: 91450,
      categories: [
        { category: 'Home & bills', amount: 21400 },
        { category: 'Household & wellness', amount: 9420 },
        { category: 'Groceries', amount: 8840 },
        { category: 'Subscriptions & utilities', amount: 7020 },
        { category: 'Transport', amount: 4680 },
        { category: 'Eating out', amount: 3560 },
      ],
    },
    '2025': {
      income: 93800,
      categories: [
        { category: 'Home & bills', amount: 22800 },
        { category: 'Household & wellness', amount: 10200 },
        { category: 'Groceries', amount: 9600 },
        { category: 'Subscriptions & utilities', amount: 7900 },
        { category: 'Transport', amount: 5800 },
        { category: 'Eating out', amount: 4800 },
      ],
    },
  },
};

export function buildYearlyCategoryPieSlices(params: {
  space: SpaceKind;
  year: YearKey;
  currencyMultiplier?: number;
  maxPrimary?: number;
  transactions?: Transaction[];
}): { slices: PieSlice[]; totalExpenses: number; totalIncome: number } {
  const { space, year, currencyMultiplier = 1, maxPrimary = 4, transactions = [] } = params;
  const baseline = YEARLY_CATEGORY_BASELINE[space][year];

  if (!baseline) {
    // Fallback strictly from recorded transactions for arbitrary years
    const inc = transactions
      .filter((t) => t.kind === 'income')
      .reduce((s, t) => s + t.amount, 0);
    const pie = buildTransactionPieSlices(transactions, 'expense', inc, { maxPrimary });
    return {
      slices: pie.slices,
      totalExpenses: pie.totalExpenses,
      totalIncome: inc,
    };
  }

  const sorted = baseline.categories
    .map((c) => ({
      category: c.category,
      amount: Math.round(c.amount * currencyMultiplier),
    }))
    .sort((a, b) => b.amount - a.amount);

  const totalIncome = Math.round(baseline.income * currencyMultiplier);
  const { slices, totalExpenses } = sliceFromSorted(sorted, totalIncome, maxPrimary);
  return { slices, totalExpenses, totalIncome };
}

export function buildTransactionPieSlices(
  transactions: Transaction[],
  kind: TransactionKind,
  periodIncome: number,
  options?: { scale?: number; maxPrimary?: number; customCategories?: UserCategory[] }
): { slices: PieSlice[]; totalExpenses: number } {
  const scale = options?.scale ?? 1;
  const maxPrimary = options?.maxPrimary ?? 4;

  const grouped = new Map<string, number>();
  for (const tx of transactions) {
    if (tx.kind !== kind) continue;
    const label = kind === 'income' ? tx.payerName : tx.category;
    grouped.set(label, (grouped.get(label) ?? 0) + Math.round(tx.amount * scale));
  }

  const sorted = Array.from(grouped.entries())
    .map(([category, amount]) => ({ category, amount }))
    .sort((a, b) => b.amount - a.amount);

  return sliceFromSorted(sorted, periodIncome, maxPrimary, options?.customCategories);
}

export function buildMoneyOutAndSetAsidePieSlices(
  transactions: Transaction[],
  goals: SavingsGoal[],
  periodIncome: number,
  options?: { maxPrimary?: number; customCategories?: UserCategory[]; isDark?: boolean }
): {
  slices: PieSlice[];
  totalOutAndSetAside: number;
  totalExpenses: number;
  totalSetAside: number;
} {
  const maxPrimary = options?.maxPrimary ?? 4;
  const isDark = options?.isDark ?? false;
  const expenseGrouped = new Map<string, number>();
  const goalGrouped = new Map<string, number>();

  for (const tx of transactions) {
    if (tx.kind === 'expense') {
      expenseGrouped.set(tx.category, (expenseGrouped.get(tx.category) ?? 0) + tx.amount);
    } else if (tx.kind === 'goal_contribution') {
      const linkedGoal = tx.linkedGoalId ? goals.find((g) => g.id === tx.linkedGoalId) : undefined;
      const goalName = linkedGoal?.title ?? (tx.title || 'Goal');
      goalGrouped.set(goalName, (goalGrouped.get(goalName) ?? 0) + tx.amount);
    }
  }

  const sortedExpenses = Array.from(expenseGrouped.entries())
    .map(([category, amount]) => ({ category, amount }))
    .sort((a, b) => b.amount - a.amount);

  const expenseResult = sliceFromSorted(
    sortedExpenses,
    periodIncome,
    maxPrimary,
    options?.customCategories,
    isDark
  );

  const totalExpenses = expenseResult.totalExpenses;
  const sortedGoals = Array.from(goalGrouped.entries())
    .map(([name, amount]) => ({ name, amount }))
    .sort((a, b) => b.amount - a.amount);
  const totalSetAside = sortedGoals.reduce((s, g) => s + g.amount, 0);
  const totalOutAndSetAside = totalExpenses + totalSetAside;
  const safeCombined = totalOutAndSetAside || 1;
  const safeIncome = periodIncome || 1;

  const slices: PieSlice[] = expenseResult.slices.map((s) => ({
    ...s,
    pctOfExpenses: Math.round((s.value / safeCombined) * 100),
    pctOfIncome: Math.round((s.value / safeIncome) * 100),
  }));

  if (totalSetAside > 0) {
    const goalNames = sortedGoals.map((g) => g.name);
    const legendTitle =
      goalNames.length === 1 ? `Goals · ${goalNames[0]}` : 'Goals';
    slices.push({
      name: 'Goals',
      legendTitle,
      value: totalSetAside,
      pctOfExpenses: Math.round((totalSetAside / safeCombined) * 100),
      pctOfIncome: Math.round((totalSetAside / safeIncome) * 100),
      color: adaptColorForTheme('#2B8073', isDark),
      isGoalSlice: true,
      groupedNames: goalNames.length > 1 ? goalNames : undefined,
    });
  }

  slices.sort((a, b) => b.value - a.value);

  return { slices, totalOutAndSetAside, totalExpenses, totalSetAside };
}

export function buildSplitExpensePieSlices(
  groups: ExpenseGroup[],
  householdCurrency: CurrencyCode,
  maxPrimary = 4
): { slices: PieSlice[]; totalExpenses: number } {
  const matchingGroups = groups.filter((g) => g.currency === householdCurrency);
  const rows: { category: string; amount: number }[] = [];

  for (const grp of matchingGroups) {
    for (const exp of grp.expenses) {
      rows.push({
        category: `${exp.title}`,
        amount: exp.totalAmount,
      });
    }
  }

  const sorted = rows.sort((a, b) => b.amount - a.amount);
  const total = sorted.reduce((s, r) => s + r.amount, 0);
  return sliceFromSorted(sorted, total || 1, maxPrimary);
}
