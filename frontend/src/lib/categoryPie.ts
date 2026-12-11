import type {
  BudgetCategory,
  CurrencyCode,
  ExpenseGroup,
  SavingsGoal,
  SpaceKind,
  Transaction,
  TransactionKind,
  UserCategory,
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

// Balanced, contrasting editorial palette: distinct warm/cool hues without harsh neon clashes
const CATEGORY_COLOR_MAP: Record<string, string> = {
  'Home & bills': '#1B5E4A',              // Deep forest emerald
  Groceries: '#D99B26',                   // Warm amber gold
  Transport: '#2E6F95',                   // Slate steel blue
  'Personal & gear': '#C9644A',           // Muted terracotta
  'Subscriptions & utilities': '#9E4D6B', // Muted berry
  'Household & wellness': '#268F82',      // Seafoam teal
  'Eating out': '#A66B38',                // Warm bronze
  Salary: '#1B5E4A',
  Consulting: '#2E6F95',
  Freelance: '#D99B26',
  Gift: '#685B8E',
};

const DISTINCT_PALETTE = [
  '#1B5E4A', // Deep forest emerald
  '#D99B26', // Warm amber gold
  '#685B8E', // Indigo plum
  '#2E6F95', // Slate steel blue
  '#C9644A', // Muted terracotta
  '#268F82', // Seafoam teal
  '#A66B38', // Warm bronze
  '#9E4D6B', // Muted berry
];

const OTHER_COLOR = '#74807B'; // Neutral pewter slate for grouped "Other"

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
      color: adaptColorForTheme('#685B8E', isDark),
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
