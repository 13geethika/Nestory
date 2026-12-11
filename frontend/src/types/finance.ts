export type CurrencyCode = 'CAD' | 'INR';

export type CountryCode = 'CA' | 'IN';

export type LanguageCode = 'en' | 'hi' | 'te' | 'fr';

export type ThemePreference = 'system' | 'light' | 'dark';

export type SpaceKind = 'personal' | 'household';

export type NavPage = 'overview' | 'transactions' | 'budgets' | 'goals' | 'reports' | 'splits';

export type OverviewWidgetId =
  | 'summary'
  | 'expense_pie'
  | 'recent_tx'
  | 'budget_preview'
  | 'goal_preview'
  | 'splits_preview';

export interface OverviewWidgetConfig {
  id: OverviewWidgetId;
  enabled: boolean;
}

export type PeriodGranularity = 'daily' | 'weekly' | 'monthly' | 'yearly' | 'custom';

export type CashFlowMeasure = 'income' | 'expenses';

export type Visibility = 'personal' | 'shared';

export type TransactionKind = 'income' | 'expense' | 'transfer' | 'goal_contribution';

export type GoalTimeframe = 'monthly' | 'yearly' | 'target_date';

export type CategoryIconId =
  | 'home'
  | 'shopping'
  | 'zap'
  | 'train'
  | 'utensils'
  | 'heart'
  | 'shirt'
  | 'briefcase'
  | 'gift'
  | 'piggy'
  | 'book'
  | 'coffee'
  | 'plane'
  | 'transfer'
  | 'wallet';

export interface UserCategory {
  id: string;
  ownerId: string;
  name: string;
  kind: 'expense' | 'income';
  icon: CategoryIconId;
  color: string;
  archived?: boolean;
}

export type PaymentMethod =
  | 'Debit or credit card'
  | 'Interac e-Transfer'
  | 'UPI'
  | 'Bank transfer'
  | 'Cash'
  | 'Other';

export type BudgetTone = 'forest' | 'ochre' | 'terracotta';

export type MonthKey = string;

export type WeekKey = string;

export type YearKey = string;

export interface PeriodSelection {
  granularity: PeriodGranularity;
  dateIso: string;
  weekStartIso: string;
  monthKey: MonthKey;
  yearKey: YearKey;
  customStart: string;
  customEnd: string;
}

export type RecurringSchedule = 'none' | 'weekly' | 'monthly' | 'yearly';

export type SplitMethod = 'equal' | 'percentage' | 'custom';

export interface Member {
  id: string;
  name: string;
  firstName: string;
  initials: string;
  role: 'owner' | 'member';
  email: string;
  language: LanguageCode;
}

export interface Household {
  id: string;
  name: string;
  country: CountryCode;
  currency: CurrencyCode;
  members: Member[];
}

export interface Transaction {
  id: string;
  householdId?: string;
  monthKey: MonthKey;
  occurredOn: string;
  title: string;
  category: string;
  kind: TransactionKind;
  visibility: Visibility;
  payerId: string;
  payerName: string;
  amount: number;
  paymentMethod?: PaymentMethod;
  recurring?: RecurringSchedule;
  note?: string;
  linkedGoalId?: string;
  linkedContributionId?: string;
}

export interface BudgetPlan {
  id: string;
  householdId?: string;
  ownerId?: string;
  scope: SpaceKind;
  category: string;
  limitAmount: number;
  alertThresholds?: number[];
}

export interface BudgetCategory {
  id: string;
  category: string;
  spentCad: number;
  limitCad: number;
  tone: BudgetTone;
  scope: SpaceKind;
  featuredOnOverview?: boolean;
  alertThresholds: number[];
}

export interface GoalContribution {
  id: string;
  memberId: string;
  memberName: string;
  amount: number;
  dateIso: string;
  note?: string;
  linkedTransactionId?: string;
}

export interface SavingsGoal {
  id: string;
  householdId?: string;
  ownerId: string;
  scope: SpaceKind;
  title: string;
  targetAmount: number;
  timeframe: GoalTimeframe;
  targetDate?: string;
  contributions: GoalContribution[];
}

export interface GroupMember {
  id: string;
  name: string;
  initials: string;
}

export interface SplitAllocation {
  memberId: string;
  shareAmount: number;
  percentage?: number;
}

export interface GroupExpense {
  id: string;
  groupId: string;
  title: string;
  paidById: string;
  dateIso: string;
  totalAmount: number;
  splitMethod: SplitMethod;
  allocations: SplitAllocation[];
  paymentMethod?: PaymentMethod;
  note?: string;
}

export interface GroupSettlement {
  id: string;
  groupId: string;
  fromMemberId: string;
  toMemberId: string;
  amount: number;
  dateIso: string;
  note?: string;
}

export interface ExpenseGroup {
  id: string;
  householdId: string;
  name: string;
  description: string;
  currency: CurrencyCode;
  members: GroupMember[];
  expenses: GroupExpense[];
  settlements: GroupSettlement[];
}

export interface CashFlowPoint {
  label: string;
  periodTitle: string;
  income: number;
  expenses: number;
  savings?: number;
}

export interface NotificationItem {
  id: string;
  scope: SpaceKind;
  householdId?: string;
  title: string;
  detail: string;
  timeLabel: string;
  unread: boolean;
}

export interface Invitation {
  id: string;
  householdId: string;
  householdName?: string;
  email: string;
  role: 'member' | 'owner';
  status: 'pending' | 'accepted' | 'declined';
  sentAtLabel: string;
}
