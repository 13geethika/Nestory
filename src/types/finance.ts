export type CurrencyCode = 'CAD' | 'INR';

export type ViewMode = 'household' | 'personal';

export type NavPage = 'overview' | 'transactions' | 'budgets' | 'splits' | 'reports';

export type PeriodGranularity = 'weekly' | 'monthly' | 'yearly';

export type CashFlowMeasure = 'income' | 'expenses';

export type Visibility = 'shared' | 'personal';

export type TransactionKind = 'income' | 'expense';

export type BudgetTone = 'forest' | 'ochre' | 'terracotta';

export type MonthKey = '2026-11' | '2026-10' | '2026-09';

export interface Member {
  id: string;
  name: string;
  firstName: string;
  initials: string;
  role: 'owner' | 'member';
  email: string;
  accountLabel: string;
}

export interface Household {
  id: string;
  name: string;
  spaceLabel: string;
  defaultCurrency: CurrencyCode;
  members: Member[];
}

export interface Transaction {
  id: string;
  householdId: string;
  monthKey: MonthKey;
  dateLabel: string;
  occurredOn: string;
  title: string;
  category: string;
  kind: TransactionKind;
  visibility: Visibility;
  payerId: string;
  payerName: string;
  amountCad: number;
  note?: string;
}

export interface BudgetCategory {
  id: string;
  category: string;
  spentCad: number;
  limitCad: number;
  tone: BudgetTone;
  scope: ViewMode;
  featuredOnOverview?: boolean;
}

export interface SavingsGoal {
  id: string;
  title: string;
  targetCad: number;
  currentCad: number;
  dueLabel: string;
  scope: ViewMode;
  monthlyContributionCad: number;
}

export interface SplitBalance {
  id: string;
  counterpartyName: string;
  counterpartyInitials: string;
  title: string;
  groupLabel: string;
  dateLabel: string;
  direction: 'you_owe' | 'you_are_owed';
  amountCad: number;
  settled: boolean;
}

export interface CashFlowPoint {
  label: string;
  periodTitle: string;
  incomeCad: number;
  expensesCad: number;
}

export interface MonthSummary {
  label: string;
  household: {
    incomeCad: number;
    incomeMeta: string;
    spentCad: number;
    spentDeltaLabel: string;
    spentDeltaPositive: boolean;
    savingsProgressCad: number;
    savingsMeta: string;
    totalBudgetPlannedCad: number;
  };
  personal: {
    incomeCad: number;
    incomeMeta: string;
    spentCad: number;
    spentDeltaLabel: string;
    spentDeltaPositive: boolean;
    savingsProgressCad: number;
    savingsMeta: string;
    totalBudgetPlannedCad: number;
  };
}

export interface NotificationItem {
  id: string;
  title: string;
  detail: string;
  timeLabel: string;
  unread: boolean;
}

export interface Invitation {
  id: string;
  email: string;
  role: 'member' | 'owner';
  status: 'pending' | 'accepted';
  sentAtLabel: string;
}
