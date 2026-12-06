import type {
  BudgetCategory,
  CurrencyCode,
  ExpenseGroup,
  SpaceKind,
  Transaction,
  TransactionKind,
  YearKey,
} from '../types/finance';

export interface PieSlice {
  name: string;
  value: number;
  pctOfExpenses: number;
  pctOfIncome: number;
  color: string;
  groupedNames?: string[];
}

export type YearOption = YearKey;

// Harmonious Nestwise palette: forest green, sage, warm ochre, muted terracotta, warm stone
const CATEGORY_COLORS = ['#1F5744', '#4B826D', '#C7983E', '#B86B58'];
const OTHER_COLOR = '#A9A497';

export function sliceFromSorted(
  sorted: { category: string; amount: number }[],
  periodIncome: number,
  maxPrimary: number
): { slices: PieSlice[]; totalExpenses: number } {
  const total = sorted.reduce((sum, item) => sum + item.amount, 0);
  const safeTotal = total || 1;
  const safeIncome = periodIncome || 1;
  const primary = sorted.slice(0, maxPrimary);
  const rest = sorted.slice(maxPrimary);

  const slices: PieSlice[] = primary.map((item, idx) => ({
    name: item.category,
    value: item.amount,
    pctOfExpenses: Math.round((item.amount / safeTotal) * 100),
    pctOfIncome: Math.round((item.amount / safeIncome) * 100),
    color: CATEGORY_COLORS[idx % CATEGORY_COLORS.length],
  }));

  if (rest.length > 0) {
    const otherAmount = rest.reduce((sum, item) => sum + item.amount, 0);
    slices.push({
      name: 'Other',
      value: otherAmount,
      pctOfExpenses: Math.round((otherAmount / safeTotal) * 100),
      pctOfIncome: Math.round((otherAmount / safeIncome) * 100),
      color: OTHER_COLOR,
      groupedNames: rest.map((r) => r.category),
    });
  }

  return { slices, totalExpenses: total };
}

export function buildCategoryPieSlices(
  budgets: BudgetCategory[],
  space: SpaceKind,
  periodIncome: number,
  options?: { scale?: number; maxPrimary?: number }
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

  return sliceFromSorted(scoped, periodIncome, maxPrimary);
}

// Realistic yearly category totals for 2026 & 2025
const YEARLY_CATEGORY_BASELINE: Record<
  SpaceKind,
  Record<YearKey, { income: number; categories: { category: string; amount: number }[] }>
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
}): { slices: PieSlice[]; totalExpenses: number; totalIncome: number } {
  const { space, year, currencyMultiplier = 1, maxPrimary = 3 } = params;
  const baseline = YEARLY_CATEGORY_BASELINE[space][year];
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
  options?: { scale?: number; maxPrimary?: number }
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

  return sliceFromSorted(sorted, periodIncome, maxPrimary);
}

export function buildSplitExpensePieSlices(
  groups: ExpenseGroup[],
  householdCurrency: CurrencyCode,
  maxPrimary = 3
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
