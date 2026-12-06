import type { BudgetCategory, ViewMode } from '../types/finance';

export interface PieSlice {
  name: string;
  valueCad: number;
  pctOfExpenses: number;
  pctOfIncome: number;
  color: string;
  groupedNames?: string[];
}

// Harmonious Nestwise palette: forest green, sage, warm ochre, muted terracotta, warm stone
const CATEGORY_COLORS = ['#1F5744', '#4B826D', '#C7983E', '#B86B58'];
const OTHERS_COLOR = '#A9A497';

export function buildCategoryPieSlices(
  budgets: BudgetCategory[],
  viewMode: ViewMode,
  periodIncomeCad: number,
  options?: { scale?: number; maxPrimary?: number }
): { slices: PieSlice[]; totalExpensesCad: number } {
  const scale = options?.scale ?? 1;
  const maxPrimary = options?.maxPrimary ?? 4;

  const scoped = budgets
    .filter((b) => b.scope === viewMode)
    .map((b) => ({
      category: b.category,
      amountCad: Math.round(b.spentCad * scale),
    }))
    .sort((a, b) => b.amountCad - a.amountCad);

  const total = scoped.reduce((sum, item) => sum + item.amountCad, 0) || 1;
  const safeIncome = periodIncomeCad || 1;
  const primary = scoped.slice(0, maxPrimary);
  const rest = scoped.slice(maxPrimary);

  const slices: PieSlice[] = primary.map((item, idx) => ({
    name: item.category,
    valueCad: item.amountCad,
    pctOfExpenses: Math.round((item.amountCad / total) * 100),
    pctOfIncome: Math.round((item.amountCad / safeIncome) * 100),
    color: CATEGORY_COLORS[idx % CATEGORY_COLORS.length],
  }));

  if (rest.length > 0) {
    const othersAmount = rest.reduce((sum, item) => sum + item.amountCad, 0);
    slices.push({
      name: 'Others',
      valueCad: othersAmount,
      pctOfExpenses: Math.round((othersAmount / total) * 100),
      pctOfIncome: Math.round((othersAmount / safeIncome) * 100),
      color: OTHERS_COLOR,
      groupedNames: rest.map((r) => r.category),
    });
  }

  return { slices, totalExpensesCad: total };
}
