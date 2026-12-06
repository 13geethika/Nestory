import type { BudgetCategory, Transaction, TransactionKind, ViewMode } from '../types/finance';

export interface PieSlice {
  name: string;
  value: number;
  pctOfExpenses: number;
  pctOfIncome: number;
  color: string;
  groupedNames?: string[];
}

// Harmonious Nestwise palette: forest green, sage, warm ochre, muted terracotta, warm stone
const CATEGORY_COLORS = ['#1F5744', '#4B826D', '#C7983E', '#B86B58'];
const OTHERS_COLOR = '#A9A497';

function sliceFromSorted(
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
    const othersAmount = rest.reduce((sum, item) => sum + item.amount, 0);
    slices.push({
      name: 'Others',
      value: othersAmount,
      pctOfExpenses: Math.round((othersAmount / safeTotal) * 100),
      pctOfIncome: Math.round((othersAmount / safeIncome) * 100),
      color: OTHERS_COLOR,
      groupedNames: rest.map((r) => r.category),
    });
  }

  return { slices, totalExpenses: total };
}

export function buildCategoryPieSlices(
  budgets: BudgetCategory[],
  viewMode: ViewMode,
  periodIncome: number,
  options?: { scale?: number; maxPrimary?: number }
): { slices: PieSlice[]; totalExpenses: number } {
  const scale = options?.scale ?? 1;
  const maxPrimary = options?.maxPrimary ?? 4;

  const scoped = budgets
    .filter((b) => b.scope === viewMode && b.spentCad > 0)
    .map((b) => ({
      category: b.category,
      amount: Math.round(b.spentCad * scale),
    }))
    .sort((a, b) => b.amount - a.amount);

  return sliceFromSorted(scoped, periodIncome, maxPrimary);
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
