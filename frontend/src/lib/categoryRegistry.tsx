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
  { hex: '#1B5E4A', label: 'Forest emerald' },
  { hex: '#D99B26', label: 'Warm amber' },
  { hex: '#2E6F95', label: 'Slate blue' },
  { hex: '#C9644A', label: 'Terracotta' },
  { hex: '#685B8E', label: 'Indigo plum' },
  { hex: '#268F82', label: 'Seafoam teal' },
  { hex: '#A66B38', label: 'Warm bronze' },
  { hex: '#9E4D6B', label: 'Muted berry' },
];

export const BUILTIN_EXPENSE_CATEGORIES: Array<{
  name: string;
  icon: CategoryIconId;
  color: string;
}> = [
  { name: 'Home & bills', icon: 'home', color: '#1B5E4A' },
  { name: 'Groceries', icon: 'shopping', color: '#D99B26' },
  { name: 'Transport', icon: 'train', color: '#2E6F95' },
  { name: 'Personal & gear', icon: 'shirt', color: '#C9644A' },
  { name: 'Subscriptions & utilities', icon: 'zap', color: '#9E4D6B' },
  { name: 'Household & wellness', icon: 'heart', color: '#268F82' },
  { name: 'Eating out', icon: 'utensils', color: '#A66B38' },
  { name: 'Other', icon: 'wallet', color: '#74807B' },
];

export const BUILTIN_INCOME_CATEGORIES: Array<{
  name: string;
  icon: CategoryIconId;
  color: string;
}> = [
  { name: 'Salary', icon: 'briefcase', color: '#1B5E4A' },
  { name: 'Consulting', icon: 'briefcase', color: '#2E6F95' },
  { name: 'Freelance', icon: 'coffee', color: '#D99B26' },
  { name: 'Gift', icon: 'gift', color: '#685B8E' },
  { name: 'Other', icon: 'wallet', color: '#74807B' },
];

export const GOAL_CONTRIBUTION_CATEGORY_NAME = 'Goal contribution';
export const TRANSFER_CATEGORY_NAME = 'Transfer';

const DARK_COLOR_MAP: Record<string, string> = {
  '#1B5E4A': '#38A883',
  '#1F5744': '#38A883',
  '#D99B26': '#E8B64F',
  '#C7983E': '#E8B64F',
  '#9E6E1E': '#E8B64F',
  '#2E6F95': '#5AA2CC',
  '#356E8E': '#5AA2CC',
  '#C9644A': '#E3846C',
  '#B85D49': '#E3846C',
  '#685B8E': '#9D8ED1',
  '#6E4C7A': '#9D8ED1',
  '#268F82': '#4CC4B6',
  '#2B8073': '#4CC4B6',
  '#A66B38': '#CF8E55',
  '#8F6235': '#CF8E55',
  '#9E4D6B': '#D27798',
  '#9C4962': '#D27798',
  '#74807B': '#9AA7A1',
  '#6E7570': '#9AA7A1',
  '#56655E': '#9AA7A1',
  '#567A39': '#7CB359',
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
    return { icon: 'piggy', color: adaptColorForTheme('#685B8E', isDark) };
  }
  if (categoryName === TRANSFER_CATEGORY_NAME) {
    return { icon: 'transfer', color: adaptColorForTheme('#356E8E', isDark) };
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
