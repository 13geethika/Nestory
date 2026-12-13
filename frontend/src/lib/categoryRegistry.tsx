import {
  ArrowLeftRight,
  BookOpen,
  Briefcase,
  Coffee,
  Gift,
  HeartPulse,
  Home,
  PiggyBank,
  Plane,
  Shirt,
  ShoppingBag,
  Train,
  Utensils,
  Wallet,
  Zap,
} from 'lucide-react';
import type { CategoryIconId, UserCategory } from '../types/finance';

export const CATEGORY_ICON_OPTIONS: {
  id: CategoryIconId;
  label: string;
  Icon: typeof Wallet;
}[] = [
  { id: 'shopping', label: 'Groceries', Icon: ShoppingBag },
  { id: 'home', label: 'Home', Icon: Home },
  { id: 'utensils', label: 'Dining', Icon: Utensils },
  { id: 'coffee', label: 'Coffee', Icon: Coffee },
  { id: 'train', label: 'Transit', Icon: Train },
  { id: 'zap', label: 'Utilities', Icon: Zap },
  { id: 'heart', label: 'Wellness', Icon: HeartPulse },
  { id: 'shirt', label: 'Gear', Icon: Shirt },
  { id: 'book', label: 'Learning', Icon: BookOpen },
  { id: 'plane', label: 'Travel', Icon: Plane },
  { id: 'briefcase', label: 'Work', Icon: Briefcase },
  { id: 'gift', label: 'Gift', Icon: Gift },
  { id: 'piggy', label: 'Savings', Icon: PiggyBank },
  { id: 'transfer', label: 'Transfer', Icon: ArrowLeftRight },
  { id: 'wallet', label: 'General', Icon: Wallet },
];

export const CATEGORY_COLOR_SWATCHES: { hex: string; label: string }[] = [
  { hex: '#0E4D34', label: 'Deep pine green' },
  { hex: '#14633F', label: 'Hunter green' },
  { hex: '#1B7A4A', label: 'Forest emerald' },
  { hex: '#289E5E', label: 'Shamrock green' },
  { hex: '#3A8E4C', label: 'Leaf green' },
  { hex: '#45BD75', label: 'Meadow green' },
  { hex: '#6FD694', label: 'Mint green' },
  { hex: '#92DFAC', label: 'Light sage green' },
];

export const BUILTIN_EXPENSE_CATEGORIES: Array<{
  name: string;
  icon: CategoryIconId;
  color: string;
}> = [
  { name: 'Home & bills', icon: 'home', color: '#0E4D34' },
  { name: 'Groceries', icon: 'shopping', color: '#1B7A4A' },
  { name: 'Transport', icon: 'train', color: '#289E5E' },
  { name: 'Personal & gear', icon: 'shirt', color: '#45BD75' },
  { name: 'Subscriptions & utilities', icon: 'zap', color: '#14633F' },
  { name: 'Household & wellness', icon: 'heart', color: '#6FD694' },
  { name: 'Eating out', icon: 'utensils', color: '#3A8E4C' },
  { name: 'Other', icon: 'wallet', color: '#92DFAC' },
];

export const BUILTIN_INCOME_CATEGORIES: Array<{
  name: string;
  icon: CategoryIconId;
  color: string;
}> = [
  { name: 'Salary', icon: 'briefcase', color: '#0E4D34' },
  { name: 'Consulting', icon: 'briefcase', color: '#1B7A4A' },
  { name: 'Freelance', icon: 'coffee', color: '#289E5E' },
  { name: 'Gift', icon: 'gift', color: '#45BD75' },
  { name: 'Other', icon: 'wallet', color: '#92DFAC' },
];

export const GOAL_CONTRIBUTION_CATEGORY_NAME = 'Goal contribution';
export const TRANSFER_CATEGORY_NAME = 'Transfer';

const DARK_COLOR_MAP: Record<string, string> = {
  '#0E4D34': '#1E8759',
  '#14633F': '#289C66',
  '#14533D': '#28996E',
  '#1B5E4A': '#2CA878',
  '#1F5744': '#38A883',
  '#1B7A4A': '#33B371',
  '#1F9D55': '#3DC47A',
  '#289E5E': '#4AD186',
  '#3A8E4C': '#59C470',
  '#45BD75': '#68DE96',
  '#6FD694': '#8AE8AC',
  '#92DFAC': '#A8F0C2',
  '#56655E': '#8AE8AC',
};

export function adaptColorForTheme(hex: string, isDark: boolean): string {
  if (!isDark) return hex;
  return DARK_COLOR_MAP[hex.toUpperCase()] ?? hex;
}

export function getIconComponent(iconId: CategoryIconId) {
  return CATEGORY_ICON_OPTIONS.find((item) => item.id === iconId)?.Icon ?? Wallet;
}

export function resolveCategoryVisual(
  categoryName: string,
  customCategories: UserCategory[] = [],
  isDark = false
): { icon: CategoryIconId; color: string } {
  if (
    categoryName === GOAL_CONTRIBUTION_CATEGORY_NAME ||
    categoryName === 'Goals' ||
    categoryName === 'Goals / Savings'
  ) {
    return { icon: 'piggy', color: adaptColorForTheme('#1F9D55', isDark) };
  }
  if (categoryName === TRANSFER_CATEGORY_NAME) {
    return { icon: 'transfer', color: adaptColorForTheme('#289E5E', isDark) };
  }

  const customMatch = customCategories.find(
    (c) => c.name.toLowerCase() === categoryName.toLowerCase()
  );
  if (customMatch) {
    return { icon: customMatch.icon, color: adaptColorForTheme(customMatch.color, isDark) };
  }

  const builtinExp = BUILTIN_EXPENSE_CATEGORIES.find(
    (c) => c.name.toLowerCase() === categoryName.toLowerCase()
  );
  if (builtinExp) {
    return { icon: builtinExp.icon, color: adaptColorForTheme(builtinExp.color, isDark) };
  }

  const builtinInc = BUILTIN_INCOME_CATEGORIES.find(
    (c) => c.name.toLowerCase() === categoryName.toLowerCase()
  );
  if (builtinInc) {
    return { icon: builtinInc.icon, color: adaptColorForTheme(builtinInc.color, isDark) };
  }

  return { icon: 'wallet', color: adaptColorForTheme('#56655E', isDark) };
}
