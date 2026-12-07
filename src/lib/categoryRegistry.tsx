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
  { hex: '#1F5744', label: 'Forest green' },
  { hex: '#356E8E', label: 'Slate blue' },
  { hex: '#B85D49', label: 'Terracotta' },
  { hex: '#6E4C7A', label: 'Plum' },
  { hex: '#2B8073', label: 'Deep teal' },
  { hex: '#8F6235', label: 'Warm bronze' },
  { hex: '#9E6E1E', label: 'Deep ochre' },
  { hex: '#9C4962', label: 'Berry' },
];

export const BUILTIN_EXPENSE_CATEGORIES: Array<{
  name: string;
  icon: CategoryIconId;
  color: string;
}> = [
  { name: 'Home & bills', icon: 'home', color: '#1F5744' },
  { name: 'Groceries', icon: 'shopping', color: '#9E6E1E' },
  { name: 'Subscriptions & utilities', icon: 'zap', color: '#6E4C7A' },
  { name: 'Transport', icon: 'train', color: '#356E8E' },
  { name: 'Eating out', icon: 'utensils', color: '#8F6235' },
  { name: 'Household & wellness', icon: 'heart', color: '#2B8073' },
  { name: 'Personal & gear', icon: 'shirt', color: '#B85D49' },
  { name: 'Other', icon: 'wallet', color: '#6E7570' },
];

export const BUILTIN_INCOME_CATEGORIES: Array<{
  name: string;
  icon: CategoryIconId;
  color: string;
}> = [
  { name: 'Salary', icon: 'briefcase', color: '#1F5744' },
  { name: 'Consulting', icon: 'briefcase', color: '#356E8E' },
  { name: 'Freelance', icon: 'coffee', color: '#9E6E1E' },
  { name: 'Gift', icon: 'gift', color: '#6E4C7A' },
  { name: 'Other', icon: 'wallet', color: '#6E7570' },
];

export const GOAL_CONTRIBUTION_CATEGORY_NAME = 'Goal contribution';
export const TRANSFER_CATEGORY_NAME = 'Transfer';

export function getIconComponent(iconId: CategoryIconId) {
  return CATEGORY_ICON_OPTIONS.find((item) => item.id === iconId)?.Icon ?? Wallet;
}

export function resolveCategoryVisual(
  categoryName: string,
  customCategories: UserCategory[] = []
): { icon: CategoryIconId; color: string } {
  if (
    categoryName === GOAL_CONTRIBUTION_CATEGORY_NAME ||
    categoryName === 'Goals' ||
    categoryName === 'Goals / Savings'
  ) {
    return { icon: 'piggy', color: '#2B8073' };
  }
  if (categoryName === TRANSFER_CATEGORY_NAME) {
    return { icon: 'transfer', color: '#356E8E' };
  }

  const customMatch = customCategories.find(
    (c) => c.name.toLowerCase() === categoryName.toLowerCase()
  );
  if (customMatch) {
    return { icon: customMatch.icon, color: customMatch.color };
  }

  const builtinExp = BUILTIN_EXPENSE_CATEGORIES.find(
    (c) => c.name.toLowerCase() === categoryName.toLowerCase()
  );
  if (builtinExp) {
    return { icon: builtinExp.icon, color: builtinExp.color };
  }

  const builtinInc = BUILTIN_INCOME_CATEGORIES.find(
    (c) => c.name.toLowerCase() === categoryName.toLowerCase()
  );
  if (builtinInc) {
    return { icon: builtinInc.icon, color: builtinInc.color };
  }

  return { icon: 'wallet', color: '#56655E' };
}
