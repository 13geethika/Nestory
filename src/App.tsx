import { useMemo, useState } from 'react';
import {
  INITIAL_BUDGET_PLANS,
  INITIAL_EXPENSE_GROUPS,
  INITIAL_HOUSEHOLDS,
  INITIAL_INVITATIONS,
  INITIAL_NOTIFICATIONS,
  INITIAL_SAVINGS_GOALS,
  INITIAL_TRANSACTIONS,
  PERSONAL_USERS,
} from './data/sampleData';
import { getTodayLocalIso } from './lib/currency';
import {
  BUILTIN_EXPENSE_CATEGORIES,
  BUILTIN_INCOME_CATEGORIES,
  SAVINGS_CATEGORY_NAME,
} from './lib/categoryRegistry';
import {
  buildCategoryPieSlices,
  buildTransactionPieSlices,
  buildYearlyCategoryPieSlices,
} from './lib/categoryPie';
import {
  buildPeriodComparisonPoints,
  buildPeriodTrendSeries,
  computeScopeMetrics,
  getScopedTransactions,
  getTransactionsForPeriodSelection,
} from './lib/financeSelectors';
import { formatConcisePeriodLabel, getMondayOfIso } from './lib/periodUtils';
import {
  createGoalInSupabase,
  createInvitationInSupabase,
  persistGroupSettlementInSupabase,
  persistTransactionToSupabase,
  updateTransactionVisibilityInSupabase,
} from './lib/householdService';
import type {
  BudgetPlan,
  CountryCode,
  CurrencyCode,
  ExpenseGroup,
  GoalContribution,
  Household,
  Invitation,
  LanguageCode,
  Member,
  MonthKey,
  NavPage,
  NotificationItem,
  OverviewWidgetConfig,
  OverviewWidgetId,
  PaymentMethod,
  PeriodSelection,
  SavingsGoal,
  SpaceKind,
  SplitMethod,
  Transaction,
  UserCategory,
} from './types/finance';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { OverviewPage } from './components/OverviewPage';
import { TransactionsPage, type TxDateRangeFilter } from './components/TransactionsPage';
import { BudgetsPage } from './components/BudgetsPage';
import { GoalsPage } from './components/GoalsPage';
import { SplitExpensesPage } from './components/SplitExpensesPage';
import { ReportsPage } from './components/ReportsPage';
import {
  CustomizeOverviewModal,
  HouseholdActionModal,
  InviteMemberModal,
  NewGoalModal,
  ShareConfirmModal,
  TransactionModal,
} from './components/Modals';
import styles from './App.module.css';

const DEFAULT_OVERVIEW_WIDGETS: OverviewWidgetConfig[] = [
  { id: 'summary', enabled: true },
  { id: 'expense_pie', enabled: true },
  { id: 'recent_tx', enabled: true },
  { id: 'budget_preview', enabled: false },
  { id: 'goal_preview', enabled: false },
  { id: 'splits_preview', enabled: false },
];

export function App() {
  const [space, setSpace] = useState<SpaceKind>('personal');
  const [users, setUsers] = useState<Member[]>(PERSONAL_USERS);
  const [currentUserId, setCurrentUserId] = useState<string>(PERSONAL_USERS[0].id);
  const [personalCurrency, setPersonalCurrency] = useState<CurrencyCode>('CAD');

  const [households, setHouseholds] = useState<Household[]>(INITIAL_HOUSEHOLDS);
  const [activeHouseholdId, setActiveHouseholdId] = useState<string>(INITIAL_HOUSEHOLDS[0].id);

  const todayIso = getTodayLocalIso();
  const [activePage, setActivePage] = useState<NavPage>('overview');
  const [overviewPeriod, setOverviewPeriod] = useState<PeriodSelection>({
    granularity: 'monthly',
    dateIso: todayIso,
    weekStartIso: '2026-11-23',
    monthKey: '2026-11',
    yearKey: '2026',
    customStart: '2026-11-01',
    customEnd: '2026-11-29',
  });
  const [reportsPeriod, setReportsPeriod] = useState<PeriodSelection>({
    granularity: 'monthly',
    dateIso: todayIso,
    weekStartIso: '2026-11-23',
    monthKey: '2026-11',
    yearKey: '2026',
    customStart: '2026-11-01',
    customEnd: '2026-11-29',
  });
  const [budgetsMonth, setBudgetsMonth] = useState<MonthKey>('2026-11');
  const [txDateRange, setTxDateRange] = useState<TxDateRangeFilter>({
    mode: 'all',
    startIso: '2026-11-01',
    endIso: todayIso,
  });

  const [overviewWidgets, setOverviewWidgets] = useState<OverviewWidgetConfig[]>(
    DEFAULT_OVERVIEW_WIDGETS
  );

  const [transactions, setTransactions] = useState<Transaction[]>(INITIAL_TRANSACTIONS);
  const [recentlyDeletedTx, setRecentlyDeletedTx] = useState<Transaction | null>(null);
  const [recentlyDeletedContrib, setRecentlyDeletedContrib] = useState<{
    goalId: string;
    contribution: GoalContribution;
  } | null>(null);
  const [pendingShareTx, setPendingShareTx] = useState<Transaction | null>(null);
  const [customCategories, setCustomCategories] = useState<UserCategory[]>([]);

  const [budgetPlans, setBudgetPlans] = useState<BudgetPlan[]>(INITIAL_BUDGET_PLANS);
  const [goals, setGoals] = useState<SavingsGoal[]>(INITIAL_SAVINGS_GOALS);
  const [expenseGroups, setExpenseGroups] = useState<ExpenseGroup[]>(INITIAL_EXPENSE_GROUPS);
  const [activeGroupId, setActiveGroupId] = useState(INITIAL_EXPENSE_GROUPS[0].id);
  const [notifications, setNotifications] = useState<NotificationItem[]>(INITIAL_NOTIFICATIONS);
  const [invitations, setInvitations] = useState<Invitation[]>(INITIAL_INVITATIONS);

  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [householdActionOpen, setHouseholdActionOpen] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [newGoalOpen, setNewGoalOpen] = useState(false);

  const currentUser = useMemo(
    () => users.find((u) => u.id === currentUserId) ?? users[0],
    [users, currentUserId]
  );

  const memberHouseholds = useMemo(
    () => households.filter((h) => h.members.some((m) => m.id === currentUser.id)),
    [households, currentUser.id]
  );

  const activeHousehold = useMemo(() => {
    if (space !== 'household') return null;
    return memberHouseholds.find((h) => h.id === activeHouseholdId) ?? memberHouseholds[0] ?? null;
  }, [space, memberHouseholds, activeHouseholdId]);

  const activeCurrency: CurrencyCode =
    space === 'household' && activeHousehold ? activeHousehold.currency : personalCurrency;

  const activeCountry: CountryCode =
    space === 'household' && activeHousehold ? activeHousehold.country : 'CA';

  const canChangeCurrency =
    space === 'personal' ||
    activeHousehold?.members.find((m) => m.id === currentUser.id)?.role === 'owner';

  const overviewPeriodLabel = useMemo(
    () => formatConcisePeriodLabel(overviewPeriod),
    [overviewPeriod]
  );

  const reportsPeriodLabel = useMemo(
    () => formatConcisePeriodLabel(reportsPeriod),
    [reportsPeriod]
  );

  const handleToggleWidget = (id: OverviewWidgetId) => {
    setOverviewWidgets((prev) =>
      prev.map((w) => (w.id === id ? { ...w, enabled: !w.enabled } : w))
    );
  };

  const handleMoveWidget = (id: OverviewWidgetId, direction: 'up' | 'down') => {
    setOverviewWidgets((prev) => {
      const visibleList = prev.filter((w) => space === 'household' || w.id !== 'splits_preview');
      const idx = visibleList.findIndex((w) => w.id === id);
      const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (idx < 0 || targetIdx < 0 || targetIdx >= visibleList.length) return prev;

      const fullIdxA = prev.findIndex((w) => w.id === visibleList[idx].id);
      const fullIdxB = prev.findIndex((w) => w.id === visibleList[targetIdx].id);
      const next = [...prev];
      const temp = next[fullIdxA];
      next[fullIdxA] = next[fullIdxB];
      next[fullIdxB] = temp;
      return next;
    });
  };

  const handleResetWidgets = () => {
    setOverviewWidgets(DEFAULT_OVERVIEW_WIDGETS);
  };

  const handleSelectSpace = (nextSpace: SpaceKind, householdId?: string) => {
    setSpace(nextSpace);
    if (nextSpace === 'household' && householdId) {
      setActiveHouseholdId(householdId);
    }
    if (nextSpace === 'personal' && activePage === 'splits') {
      setActivePage('overview');
    }
  };

  const handleSwitchUser = (userId: string) => {
    setCurrentUserId(userId);
    setSpace('personal');
    setActivePage('overview');
  };

  const handleChangeCurrency = (nextCurrency: CurrencyCode) => {
    if (space === 'personal') {
      setPersonalCurrency(nextCurrency);
      return;
    }
    if (!activeHousehold || !canChangeCurrency) return;
    setHouseholds((prev) =>
      prev.map((h) => (h.id === activeHousehold.id ? { ...h, currency: nextCurrency } : h))
    );
  };

  const handleChangeLanguage = (language: LanguageCode) => {
    setUsers((prev) => prev.map((u) => (u.id === currentUser.id ? { ...u, language } : u)));
    setHouseholds((prev) =>
      prev.map((h) => ({
        ...h,
        members: h.members.map((m) => (m.id === currentUser.id ? { ...m, language } : m)),
      }))
    );
  };

  const handleCreateHousehold = (name: string, country: CountryCode, currency: CurrencyCode) => {
    const newId = `hh-${Date.now()}`;
    const ownerMember: Member = { ...currentUser, role: 'owner' };
    const newHousehold: Household = {
      id: newId,
      name,
      country,
      currency,
      members: [ownerMember],
    };

    const starterScale = currency === 'INR' ? 20 : 1;
    const starterPlans: BudgetPlan[] = [
      { id: `bp-${Date.now()}-1`, householdId: newId, scope: 'household', category: 'Home & bills', limitAmount: 2000 * starterScale },
      { id: `bp-${Date.now()}-2`, householdId: newId, scope: 'household', category: 'Groceries', limitAmount: 800 * starterScale },
      { id: `bp-${Date.now()}-3`, householdId: newId, scope: 'household', category: 'Transport', limitAmount: 500 * starterScale },
    ];

    setHouseholds((prev) => [...prev, newHousehold]);
    setBudgetPlans((prev) => [...prev, ...starterPlans]);
    setActiveHouseholdId(newId);
    setSpace('household');
    setActivePage('overview');
  };

  const handleJoinHouseholdByCode = (code: string): string | null => {
    const normalized = code.toLowerCase();
    const target = households.find(
      (h) =>
        normalized.includes(h.id.toLowerCase()) || h.name.toLowerCase() === normalized.trim()
    );
    if (!target) {
      return 'No matching household found. Try "hh-patel" or "Sharma family".';
    }

    setHouseholds((prev) =>
      prev.map((h) => {
        if (h.id !== target.id) return h;
        if (h.members.some((m) => m.id === currentUser.id)) return h;
        return { ...h, members: [...h.members, { ...currentUser, role: 'member' }] };
      })
    );
    setActiveHouseholdId(target.id);
    setSpace('household');
    setActivePage('overview');
    return null;
  };

  const scopedTransactions = useMemo(
    () =>
      getScopedTransactions({
        transactions,
        space,
        householdId: activeHousehold?.id,
        currentUserId: currentUser.id,
      }),
    [transactions, space, activeHousehold?.id, currentUser.id]
  );

  const availableYears = useMemo(
    () =>
      Array.from(new Set(scopedTransactions.map((tx) => tx.occurredOn.slice(0, 4)))).sort((a, b) =>
        b.localeCompare(a)
      ),
    [scopedTransactions]
  );

  const currencyMultiplier = activeCurrency === 'INR' && space === 'personal' ? 62 : 1;

  // Overview derived data (follows overviewPeriod only)
  const overviewMonthlyMetrics = useMemo(
    () =>
      computeScopeMetrics({
        transactions,
        budgetPlans,
        goals,
        space,
        householdId: activeHousehold?.id,
        monthKey: overviewPeriod.monthKey,
        currentUserId: currentUser.id,
      }),
    [
      transactions,
      budgetPlans,
      goals,
      space,
      activeHousehold?.id,
      overviewPeriod.monthKey,
      currentUser.id,
    ]
  );

  const overviewTransactions = useMemo(
    () =>
      getTransactionsForPeriodSelection({
        transactions,
        space,
        householdId: activeHousehold?.id,
        periodSelection: overviewPeriod,
        currentUserId: currentUser.id,
      }),
    [transactions, space, activeHousehold?.id, overviewPeriod, currentUser.id]
  );

  const overviewSummary = useMemo(() => {
    const savingsTotal = overviewTransactions
      .filter((t) => t.kind === 'savings')
      .reduce((s, t) => s + t.amount, 0);

    if (overviewPeriod.granularity === 'yearly') {
      const yearly = buildYearlyCategoryPieSlices({
        space,
        year: overviewPeriod.yearKey,
        currencyMultiplier,
        maxPrimary: 3,
        transactions: overviewTransactions,
      });
      return {
        income: yearly.totalIncome,
        incomeContributors: space === 'household' ? activeHousehold?.members.length ?? 2 : 1,
        spent: yearly.totalExpenses,
        savings: savingsTotal,
        pieSlices: yearly.slices,
        pieTotal: yearly.totalExpenses,
      };
    }

    if (overviewPeriod.granularity === 'monthly') {
      const pie = buildCategoryPieSlices(
        overviewMonthlyMetrics.categoryBudgets,
        space,
        overviewMonthlyMetrics.income,
        { maxPrimary: 3, customCategories }
      );
      return {
        income: overviewMonthlyMetrics.income,
        incomeContributors: overviewMonthlyMetrics.incomeContributorCount,
        spent: overviewMonthlyMetrics.spent,
        savings: overviewMonthlyMetrics.savingsThisPeriod,
        pieSlices: pie.slices,
        pieTotal: pie.totalExpenses,
      };
    }

    const incTx = overviewTransactions.filter((t) => t.kind === 'income');
    const expTx = overviewTransactions.filter((t) => t.kind === 'expense');
    const income = incTx.reduce((s, t) => s + t.amount, 0);
    const spent = expTx.reduce((s, t) => s + t.amount, 0);
    const pie = buildTransactionPieSlices(overviewTransactions, 'expense', income, {
      maxPrimary: 3,
      customCategories,
    });
    return {
      income,
      incomeContributors: new Set(incTx.map((t) => t.payerId)).size,
      spent,
      savings: savingsTotal,
      pieSlices: pie.slices,
      pieTotal: pie.totalExpenses,
    };
  }, [
    overviewPeriod.granularity,
    overviewPeriod.yearKey,
    space,
    currencyMultiplier,
    overviewTransactions,
    activeHousehold?.members.length,
    overviewMonthlyMetrics,
    customCategories,
  ]);

  // Reports derived data (follows reportsPeriod only)
  const reportsMonthlyMetrics = useMemo(
    () =>
      computeScopeMetrics({
        transactions,
        budgetPlans,
        goals,
        space,
        householdId: activeHousehold?.id,
        monthKey: reportsPeriod.monthKey,
        currentUserId: currentUser.id,
      }),
    [
      transactions,
      budgetPlans,
      goals,
      space,
      activeHousehold?.id,
      reportsPeriod.monthKey,
      currentUser.id,
    ]
  );

  const reportsTransactions = useMemo(
    () =>
      getTransactionsForPeriodSelection({
        transactions,
        space,
        householdId: activeHousehold?.id,
        periodSelection: reportsPeriod,
        currentUserId: currentUser.id,
      }),
    [transactions, space, activeHousehold?.id, reportsPeriod, currentUser.id]
  );

  const reportsSummary = useMemo(() => {
    if (reportsPeriod.granularity === 'yearly') {
      const yearly = buildYearlyCategoryPieSlices({
        space,
        year: reportsPeriod.yearKey,
        currencyMultiplier,
        maxPrimary: 4,
        transactions: reportsTransactions,
      });
      return {
        income: yearly.totalIncome,
        spent: yearly.totalExpenses,
        pieSlices: yearly.slices,
        pieTotal: yearly.totalExpenses,
      };
    }

    if (reportsPeriod.granularity === 'monthly') {
      const pie = buildCategoryPieSlices(
        reportsMonthlyMetrics.categoryBudgets,
        space,
        reportsMonthlyMetrics.income,
        { maxPrimary: 4, customCategories }
      );
      return {
        income: reportsMonthlyMetrics.income,
        spent: reportsMonthlyMetrics.spent,
        pieSlices: pie.slices,
        pieTotal: pie.totalExpenses,
      };
    }

    const incTx = reportsTransactions.filter((t) => t.kind === 'income');
    const expTx = reportsTransactions.filter((t) => t.kind === 'expense');
    const income = incTx.reduce((s, t) => s + t.amount, 0);
    const spent = expTx.reduce((s, t) => s + t.amount, 0);
    const pie = buildTransactionPieSlices(reportsTransactions, 'expense', income, {
      maxPrimary: 4,
      customCategories,
    });
    return {
      income,
      spent,
      pieSlices: pie.slices,
      pieTotal: pie.totalExpenses,
    };
  }, [
    reportsPeriod.granularity,
    reportsPeriod.yearKey,
    space,
    currencyMultiplier,
    reportsTransactions,
    reportsMonthlyMetrics,
    customCategories,
  ]);

  const trendSeries = useMemo(
    () =>
      buildPeriodTrendSeries({
        scopedTransactions,
        periodSelection: reportsPeriod,
        space,
        currencyMultiplier,
      }),
    [scopedTransactions, reportsPeriod, space, currencyMultiplier]
  );

  const comparisonSeries = useMemo(
    () =>
      buildPeriodComparisonPoints({
        scopedTransactions,
        periodSelection: reportsPeriod,
        space,
        currencyMultiplier,
      }),
    [scopedTransactions, reportsPeriod, space, currencyMultiplier]
  );

  // Budgets derived data (follows budgetsMonth only)
  const budgetsMetrics = useMemo(
    () =>
      computeScopeMetrics({
        transactions,
        budgetPlans,
        goals,
        space,
        householdId: activeHousehold?.id,
        monthKey: budgetsMonth,
        currentUserId: currentUser.id,
      }),
    [transactions, budgetPlans, goals, space, activeHousehold?.id, budgetsMonth, currentUser.id]
  );

  const scopedGoals = useMemo(
    () =>
      goals.filter((g) => {
        if (g.scope !== space) return false;
        if (space === 'personal') return g.ownerId === currentUser.id;
        return g.householdId === activeHousehold?.id;
      }),
    [goals, space, currentUser.id, activeHousehold?.id]
  );

  const scopedNotifications = useMemo(
    () =>
      notifications.filter((n) => {
        if (space === 'personal') return n.scope === 'personal';
        return n.scope === 'household' && n.householdId === activeHousehold?.id;
      }),
    [notifications, space, activeHousehold?.id]
  );

  const householdInvitations = useMemo(
    () =>
      activeHousehold
        ? invitations.filter((i) => i.householdId === activeHousehold.id && i.status === 'pending')
        : [],
    [invitations, activeHousehold]
  );

  const syncPeriodsToDate = (occurredOn: string, monthKey: string) => {
    const syncOne = (prev: PeriodSelection): PeriodSelection => ({
      ...prev,
      dateIso: prev.granularity === 'daily' ? occurredOn : prev.dateIso,
      weekStartIso:
        prev.granularity === 'weekly' ? getMondayOfIso(occurredOn) : prev.weekStartIso,
      monthKey,
      yearKey: prev.granularity === 'yearly' ? occurredOn.slice(0, 4) : prev.yearKey,
      customStart:
        prev.granularity === 'custom' && occurredOn < prev.customStart
          ? occurredOn
          : prev.customStart,
      customEnd:
        prev.granularity === 'custom' && occurredOn > prev.customEnd
          ? occurredOn
          : prev.customEnd,
    });
    setOverviewPeriod(syncOne);
    setReportsPeriod(syncOne);
    setBudgetsMonth(monthKey);
  };

  const handleSaveCustomCategory = (
    draft: Omit<UserCategory, 'id'>,
    existingId?: string
  ): { error?: string; saved?: UserCategory } => {
    const normalized = draft.name.trim().toLowerCase();
    if (!normalized) {
      return { error: 'Category name cannot be blank.' };
    }
    if (normalized === SAVINGS_CATEGORY_NAME.toLowerCase()) {
      return { error: 'Goals / Savings is a built-in savings category.' };
    }

    const builtinNames = (
      draft.kind === 'income' ? BUILTIN_INCOME_CATEGORIES : BUILTIN_EXPENSE_CATEGORIES
    ).map((c) => c.name.toLowerCase());

    if (builtinNames.includes(normalized)) {
      return { error: `"${draft.name.trim()}" already exists as a built-in category.` };
    }

    const duplicateCustom = customCategories.find(
      (c) =>
        c.id !== existingId &&
        c.ownerId === draft.ownerId &&
        c.kind === draft.kind &&
        !c.archived &&
        c.name.toLowerCase() === normalized
    );
    if (duplicateCustom) {
      return { error: `You already have a "${duplicateCustom.name}" category.` };
    }

    if (existingId) {
      const existing = customCategories.find(
        (c) => c.id === existingId && c.ownerId === draft.ownerId
      );
      if (!existing) return { error: 'Category not found.' };
      const updated: UserCategory = { ...draft, id: existingId, name: draft.name.trim() };
      setCustomCategories((prev) => prev.map((c) => (c.id === existingId ? updated : c)));
      if (existing.name !== updated.name) {
        setTransactions((prev) =>
          prev.map((tx) =>
            tx.payerId === draft.ownerId && tx.category === existing.name
              ? { ...tx, category: updated.name }
              : tx
          )
        );
        setBudgetPlans((prev) =>
          prev.map((bp) =>
            bp.ownerId === draft.ownerId && bp.category === existing.name
              ? { ...bp, category: updated.name }
              : bp
          )
        );
      }
      return { saved: updated };
    }

    const created: UserCategory = {
      ...draft,
      id: `cat-${Date.now()}`,
      name: draft.name.trim(),
    };
    setCustomCategories((prev) => [...prev, created]);
    return { saved: created };
  };

  const handleArchiveCustomCategory = (categoryId: string) => {
    setCustomCategories((prev) =>
      prev.map((c) =>
        c.id === categoryId && c.ownerId === currentUser.id ? { ...c, archived: true } : c
      )
    );
  };

  const handleSaveTransaction = (draft: Omit<Transaction, 'id'>, existingId?: string) => {
    if (existingId) {
      const prevTx = transactions.find((tx) => tx.id === existingId && tx.payerId === currentUser.id);
      setTransactions((prev) =>
        prev.map((tx) => {
          if (tx.id !== existingId || tx.payerId !== currentUser.id) return tx;
          return { ...draft, id: existingId };
        })
      );
      if (prevTx?.linkedGoalId && prevTx.linkedContributionId) {
        if (draft.kind === 'savings') {
          setGoals((prev) =>
            prev.map((g) =>
              g.id === prevTx.linkedGoalId
                ? {
                    ...g,
                    contributions: g.contributions.map((c) =>
                      c.id === prevTx.linkedContributionId
                        ? { ...c, amount: draft.amount, dateIso: draft.occurredOn }
                        : c
                    ),
                  }
                : g
            )
          );
        } else {
          // If type changed away from savings, detach contribution cleanly
          setGoals((prev) =>
            prev.map((g) =>
              g.id === prevTx.linkedGoalId
                ? {
                    ...g,
                    contributions: g.contributions.filter(
                      (c) => c.id !== prevTx.linkedContributionId
                    ),
                  }
                : g
            )
          );
        }
      }
      syncPeriodsToDate(draft.occurredOn, draft.monthKey);
      return;
    }

    const txId = `tx-${Date.now()}`;
    let contribId: string | undefined;

    if (draft.kind === 'savings' && draft.linkedGoalId) {
      contribId = `gc-${Date.now()}`;
      const linkedContrib: GoalContribution = {
        id: contribId,
        memberId: currentUser.id,
        memberName: currentUser.firstName,
        amount: draft.amount,
        dateIso: draft.occurredOn,
        note: draft.note,
        linkedTransactionId: txId,
      };
      setGoals((prev) =>
        prev.map((g) =>
          g.id === draft.linkedGoalId
            ? { ...g, contributions: [...g.contributions, linkedContrib] }
            : g
        )
      );
    }

    const newTx: Transaction = {
      ...draft,
      id: txId,
      linkedContributionId: contribId,
    };
    setTransactions((prev) => [newTx, ...prev]);
    syncPeriodsToDate(newTx.occurredOn, newTx.monthKey);
    void persistTransactionToSupabase(newTx, activeCurrency);
  };

  const handleDeleteTransaction = (txId: string) => {
    const target = transactions.find((t) => t.id === txId && t.payerId === currentUser.id);
    if (!target) return;
    setRecentlyDeletedTx(target);
    if (target.linkedGoalId && target.linkedContributionId) {
      const targetGoal = goals.find((g) => g.id === target.linkedGoalId);
      const targetContrib = targetGoal?.contributions.find(
        (c) => c.id === target.linkedContributionId
      );
      if (targetContrib) {
        setRecentlyDeletedContrib({ goalId: target.linkedGoalId, contribution: targetContrib });
      }
      setGoals((prev) =>
        prev.map((g) =>
          g.id === target.linkedGoalId
            ? {
                ...g,
                contributions: g.contributions.filter(
                  (c) => c.id !== target.linkedContributionId
                ),
              }
            : g
        )
      );
    } else {
      setRecentlyDeletedContrib(null);
    }
    setTransactions((prev) => prev.filter((tx) => tx.id !== txId));
  };

  const handleUndoDelete = () => {
    if (!recentlyDeletedTx) return;
    setTransactions((prev) =>
      prev.some((t) => t.id === recentlyDeletedTx.id) ? prev : [recentlyDeletedTx, ...prev]
    );
    if (recentlyDeletedContrib) {
      setGoals((prev) =>
        prev.map((g) =>
          g.id === recentlyDeletedContrib.goalId
            ? {
                ...g,
                contributions: g.contributions.some(
                  (c) => c.id === recentlyDeletedContrib.contribution.id
                )
                  ? g.contributions
                  : [...g.contributions, recentlyDeletedContrib.contribution],
              }
            : g
        )
      );
    }
    setRecentlyDeletedTx(null);
    setRecentlyDeletedContrib(null);
  };

  const handleRequestToggleVisibility = (tx: Transaction) => {
    if (tx.payerId !== currentUser.id) return;
    if (tx.visibility === 'personal') {
      setPendingShareTx(tx);
      return;
    }

    setTransactions((prev) =>
      prev.map((item) => {
        if (item.id !== tx.id) return item;
        void updateTransactionVisibilityInSupabase(item.id, 'personal');
        return { ...item, visibility: 'personal', householdId: undefined };
      })
    );
  };

  const handleConfirmShare = (txId: string, householdId: string) => {
    setTransactions((prev) =>
      prev.map((item) => {
        if (item.id !== txId || item.payerId !== currentUser.id) return item;
        void updateTransactionVisibilityInSupabase(item.id, 'shared');
        return { ...item, visibility: 'shared', householdId };
      })
    );
    setPendingShareTx(null);
  };

  const handleSendInvite = (email: string, role: 'member' | 'owner') => {
    if (!activeHousehold) return;
    const inv: Invitation = {
      id: `inv-${Date.now()}`,
      householdId: activeHousehold.id,
      email,
      role,
      status: 'pending',
      sentAtLabel: 'Just now',
    };
    setInvitations((prev) => [inv, ...prev]);
    void createInvitationInSupabase(activeHousehold.id, inv);
  };

  const handleAcceptInvite = (invitationId: string) => {
    const target = invitations.find((i) => i.id === invitationId);
    if (!target) return;

    const rawName = target.email.split('@')[0].replace(/[._-]/g, ' ');
    const formattedName = rawName
      .split(' ')
      .filter(Boolean)
      .map((w) => w[0].toUpperCase() + w.slice(1))
      .join(' ');
    const firstName = formattedName.split(' ')[0] || 'Member';
    const initials = formattedName
      .split(' ')
      .map((p) => p[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();

    setInvitations((prev) =>
      prev.map((i) => (i.id === invitationId ? { ...i, status: 'accepted' } : i))
    );

    setHouseholds((prev) =>
      prev.map((h) => {
        if (h.id !== target.householdId) return h;
        if (h.members.some((m) => m.email.toLowerCase() === target.email.toLowerCase())) return h;
        return {
          ...h,
          members: [
            ...h.members,
            {
              id: `mem-${Date.now()}`,
              name: formattedName || target.email,
              firstName,
              initials: initials || 'NM',
              role: target.role,
              email: target.email,
              language: 'en',
            },
          ],
        };
      })
    );
  };

  const handleRemoveMember = (memberId: string) => {
    if (!activeHousehold || !canChangeCurrency || memberId === currentUser.id) return;
    setHouseholds((prev) =>
      prev.map((h) =>
        h.id === activeHousehold.id
          ? { ...h, members: h.members.filter((m) => m.id !== memberId) }
          : h
      )
    );
  };

  const handleAddBudgetCategory = (category: string, limitAmount: number) => {
    setBudgetPlans((prev) => [
      ...prev,
      {
        id: `bp-${Date.now()}`,
        householdId: space === 'household' ? activeHousehold?.id : undefined,
        ownerId: space === 'personal' ? currentUser.id : undefined,
        scope: space,
        category,
        limitAmount,
      },
    ]);
  };

  const handleSetBudgetLimit = (budgetId: string, limitAmount: number) => {
    setBudgetPlans((prev) =>
      prev.map((b) => (b.id === budgetId ? { ...b, limitAmount: Math.max(1, limitAmount) } : b))
    );
  };

  const handleAddGoal = (draft: Omit<SavingsGoal, 'id'>) => {
    const goalId = `sg-${Date.now()}`;
    const linkedTxList: Transaction[] = [];
    const linkedContribs = draft.contributions.map((c, idx) => {
      const txId = `tx-goal-${Date.now()}-${idx}`;
      linkedTxList.push({
        id: txId,
        householdId: draft.scope === 'household' ? draft.householdId : undefined,
        monthKey: c.dateIso.slice(0, 7),
        occurredOn: c.dateIso,
        title: draft.title,
        category: SAVINGS_CATEGORY_NAME,
        kind: 'savings',
        visibility: draft.scope === 'household' ? 'shared' : 'personal',
        payerId: c.memberId,
        payerName: c.memberName,
        amount: c.amount,
        paymentMethod: 'Bank transfer',
        note: c.note,
        linkedGoalId: goalId,
        linkedContributionId: c.id,
      });
      return { ...c, linkedTransactionId: txId };
    });

    const newGoal: SavingsGoal = { ...draft, id: goalId, contributions: linkedContribs };
    setGoals((prev) => [newGoal, ...prev]);
    if (linkedTxList.length > 0) {
      setTransactions((prev) => [...linkedTxList, ...prev]);
    }
    void createGoalInSupabase(activeHousehold?.id, newGoal, activeCurrency);
  };

  const handleAddGoalContribution = (
    goalId: string,
    amount: number,
    dateIso: string,
    note?: string
  ) => {
    const targetGoal = goals.find((g) => g.id === goalId);
    if (!targetGoal) return;

    const stamp = Date.now();
    const contribId = `gc-${stamp}`;
    const txId = `tx-goal-${stamp}`;

    const newContrib: GoalContribution = {
      id: contribId,
      memberId: currentUser.id,
      memberName: currentUser.firstName,
      amount,
      dateIso,
      note,
      linkedTransactionId: txId,
    };

    const linkedTx: Transaction = {
      id: txId,
      householdId: targetGoal.scope === 'household' ? targetGoal.householdId : undefined,
      monthKey: dateIso.slice(0, 7),
      occurredOn: dateIso,
      title: targetGoal.title,
      category: SAVINGS_CATEGORY_NAME,
      kind: 'savings',
      visibility: targetGoal.scope === 'household' ? 'shared' : 'personal',
      payerId: currentUser.id,
      payerName: currentUser.firstName,
      amount,
      paymentMethod: activeCurrency === 'INR' ? 'UPI' : 'Bank transfer',
      note,
      linkedGoalId: targetGoal.id,
      linkedContributionId: contribId,
    };

    setGoals((prev) =>
      prev.map((g) =>
        g.id === goalId ? { ...g, contributions: [...g.contributions, newContrib] } : g
      )
    );
    setTransactions((prev) => [linkedTx, ...prev]);
    syncPeriodsToDate(dateIso, dateIso.slice(0, 7));
    void persistTransactionToSupabase(linkedTx, activeCurrency);
  };

  const handleUpdateGoalContribution = (
    goalId: string,
    contributionId: string,
    amount: number,
    dateIso: string
  ) => {
    const targetGoal = goals.find((g) => g.id === goalId);
    const existingContrib = targetGoal?.contributions.find((c) => c.id === contributionId);
    if (!targetGoal || !existingContrib) return;

    setGoals((prev) =>
      prev.map((g) =>
        g.id === goalId
          ? {
              ...g,
              contributions: g.contributions.map((c) =>
                c.id === contributionId ? { ...c, amount, dateIso } : c
              ),
            }
          : g
      )
    );

    setTransactions((prev) =>
      prev.map((tx) => {
        const isLinked =
          tx.id === existingContrib.linkedTransactionId ||
          (tx.linkedGoalId === goalId && tx.linkedContributionId === contributionId);
        if (!isLinked) return tx;
        return {
          ...tx,
          amount,
          occurredOn: dateIso,
          monthKey: dateIso.slice(0, 7),
        };
      })
    );
  };

  const handleRemoveGoalContribution = (goalId: string, contributionId: string) => {
    const targetGoal = goals.find((g) => g.id === goalId);
    const existingContrib = targetGoal?.contributions.find((c) => c.id === contributionId);
    if (!targetGoal || !existingContrib) return;

    setGoals((prev) =>
      prev.map((g) =>
        g.id === goalId
          ? { ...g, contributions: g.contributions.filter((c) => c.id !== contributionId) }
          : g
      )
    );

    setTransactions((prev) =>
      prev.filter(
        (tx) =>
          tx.id !== existingContrib.linkedTransactionId &&
          !(tx.linkedGoalId === goalId && tx.linkedContributionId === contributionId)
      )
    );
  };

  const handleCreateGroup = (name: string, currency: CurrencyCode, memberNames: string[]) => {
    if (!activeHousehold) return;
    const newId = `grp-${Date.now()}`;
    const others = memberNames.map((n, idx) => ({
      id: `gm-${Date.now()}-${idx}`,
      name: n,
      initials: n
        .split(' ')
        .map((p) => p[0])
        .join('')
        .slice(0, 2)
        .toUpperCase(),
    }));
    const newGroup: ExpenseGroup = {
      id: newId,
      householdId: activeHousehold.id,
      name,
      description: `Independent ${currency} expense group`,
      currency,
      members: [
        { id: currentUser.id, name: currentUser.name, initials: currentUser.initials },
        ...others,
      ],
      expenses: [],
      settlements: [],
    };
    setExpenseGroups((prev) => [newGroup, ...prev]);
    setActiveGroupId(newId);
  };

  const handleAddGroupExpense = (params: {
    groupId: string;
    title: string;
    paidById: string;
    totalAmount: number;
    splitMethod: SplitMethod;
    allocations: { memberId: string; shareAmount: number; percentage?: number }[];
    paymentMethod: PaymentMethod;
  }) => {
    setExpenseGroups((prev) =>
      prev.map((g) =>
        g.id === params.groupId
          ? {
              ...g,
              expenses: [
                {
                  id: `ge-${Date.now()}`,
                  groupId: params.groupId,
                  title: params.title,
                  paidById: params.paidById,
                  dateIso: '2026-12-06',
                  totalAmount: params.totalAmount,
                  splitMethod: params.splitMethod,
                  allocations: params.allocations,
                  paymentMethod: params.paymentMethod,
                },
                ...g.expenses,
              ],
            }
          : g
      )
    );
  };

  const handleRecordSettlement = (params: {
    groupId: string;
    fromMemberId: string;
    toMemberId: string;
    amount: number;
    note?: string;
  }) => {
    const settlement = {
      id: `gs-${Date.now()}`,
      groupId: params.groupId,
      fromMemberId: params.fromMemberId,
      toMemberId: params.toMemberId,
      amount: params.amount,
      dateIso: '2026-12-06',
      note: params.note,
    };
    setExpenseGroups((prev) =>
      prev.map((g) =>
        g.id === params.groupId ? { ...g, settlements: [settlement, ...g.settlements] } : g
      )
    );
    void persistGroupSettlementInSupabase(settlement);
  };

  const householdGroups = useMemo(
    () =>
      activeHousehold
        ? expenseGroups.filter((g) => g.householdId === activeHousehold.id)
        : expenseGroups,
    [expenseGroups, activeHousehold]
  );

  return (
    <div className={styles.shell}>
      <Sidebar
        space={space}
        onSelectSpace={handleSelectSpace}
        households={memberHouseholds}
        activeHousehold={activeHousehold}
        onOpenHouseholdAction={() => setHouseholdActionOpen(true)}
        activePage={activePage}
        onSelectPage={setActivePage}
        currentUser={currentUser}
        allUsers={users}
        onSwitchUser={handleSwitchUser}
        onChangeLanguage={handleChangeLanguage}
        currency={activeCurrency}
        onChangeCurrency={handleChangeCurrency}
        onOpenInviteModal={() => setInviteOpen(true)}
        pendingInviteCount={householdInvitations.length}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
      />

      <div className={styles.mainColumn}>
        <TopBar
          space={space}
          householdName={activeHousehold?.name}
          activePage={activePage}
          currency={activeCurrency}
          onChangeCurrency={handleChangeCurrency}
          canChangeCurrency={canChangeCurrency}
          language={currentUser.language}
          notifications={scopedNotifications}
          onMarkAllRead={() =>
            setNotifications((prev) =>
              prev.map((n) => (n.scope === space ? { ...n, unread: false } : n))
            )
          }
          onOpenAddTransaction={() => {
            setEditingTx(null);
            setTxModalOpen(true);
          }}
          onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
        />

        <main className={styles.content}>
          {activePage === 'overview' && (
            <OverviewPage
              space={space}
              activeHousehold={activeHousehold}
              periodSelection={overviewPeriod}
              onChangePeriodSelection={setOverviewPeriod}
              availableYears={availableYears}
              activePeriodLabel={overviewPeriodLabel}
              currency={activeCurrency}
              country={activeCountry}
              language={currentUser.language}
              currentUserName={currentUser.firstName}
              currentUserId={currentUser.id}
              customCategories={customCategories}
              periodIncome={overviewSummary.income}
              periodIncomeContributors={overviewSummary.incomeContributors}
              periodSpent={overviewSummary.spent}
              periodSavings={overviewSummary.savings}
              periodPieSlices={overviewSummary.pieSlices}
              periodPieTotal={overviewSummary.pieTotal}
              metrics={overviewMonthlyMetrics}
              periodTransactions={overviewTransactions}
              savingsGoals={scopedGoals}
              expenseGroups={householdGroups}
              widgets={overviewWidgets}
              onOpenCustomize={() => setCustomizeOpen(true)}
              onResetWidgets={handleResetWidgets}
              onNavigate={setActivePage}
              onEditTransaction={(tx) => {
                setEditingTx(tx);
                setTxModalOpen(true);
              }}
            />
          )}

          {activePage === 'transactions' && (
            <TransactionsPage
              space={space}
              householdName={activeHousehold?.name}
              transactions={scopedTransactions}
              customCategories={customCategories}
              dateRange={txDateRange}
              onChangeDateRange={setTxDateRange}
              currency={activeCurrency}
              country={activeCountry}
              language={currentUser.language}
              currentUserId={currentUser.id}
              recentlyDeletedTx={recentlyDeletedTx}
              onUndoDelete={handleUndoDelete}
              onRequestToggleVisibility={handleRequestToggleVisibility}
              onEditTransaction={(tx) => {
                setEditingTx(tx);
                setTxModalOpen(true);
              }}
              onDeleteTransaction={handleDeleteTransaction}
              onBackToOverview={() => setActivePage('overview')}
            />
          )}

          {activePage === 'budgets' && (
            <BudgetsPage
              space={space}
              householdName={activeHousehold?.name}
              selectedMonth={budgetsMonth}
              onChangeMonth={setBudgetsMonth}
              currency={activeCurrency}
              language={currentUser.language}
              currentUserId={currentUser.id}
              customCategories={customCategories}
              metrics={budgetsMetrics}
              onSetBudgetLimit={handleSetBudgetLimit}
              onAddBudgetCategory={handleAddBudgetCategory}
            />
          )}

          {activePage === 'goals' && (
            <GoalsPage
              space={space}
              householdName={activeHousehold?.name}
              currency={activeCurrency}
              country={activeCountry}
              language={currentUser.language}
              currentUser={currentUser}
              goals={scopedGoals}
              onAddContribution={handleAddGoalContribution}
              onUpdateContribution={handleUpdateGoalContribution}
              onRemoveContribution={handleRemoveGoalContribution}
              onOpenNewGoal={() => setNewGoalOpen(true)}
            />
          )}

          {activePage === 'splits' && space === 'household' && (
            <SplitExpensesPage
              groups={householdGroups}
              activeGroupId={activeGroupId}
              onSelectGroup={setActiveGroupId}
              currentUserId={currentUser.id}
              country={activeCountry}
              language={currentUser.language}
              onCreateGroup={handleCreateGroup}
              onAddGroupExpense={handleAddGroupExpense}
              onRecordSettlement={handleRecordSettlement}
            />
          )}

          {activePage === 'reports' && (
            <ReportsPage
              space={space}
              householdName={activeHousehold?.name}
              periodSelection={reportsPeriod}
              onChangePeriodSelection={setReportsPeriod}
              availableYears={availableYears}
              activePeriodLabel={reportsPeriodLabel}
              currency={activeCurrency}
              language={currentUser.language}
              customCategories={customCategories}
              periodIncome={reportsSummary.income}
              periodExpenses={reportsSummary.spent}
              periodExpensePieSlices={reportsSummary.pieSlices}
              periodExpensePieTotal={reportsSummary.pieTotal}
              trendSeries={trendSeries}
              comparisonSeries={comparisonSeries}
              periodTransactions={reportsTransactions}
            />
          )}
        </main>
      </div>

      {txModalOpen && (
        <TransactionModal
          key={editingTx?.id ?? 'new'}
          open={txModalOpen}
          onClose={() => {
            setTxModalOpen(false);
            setEditingTx(null);
          }}
          space={space}
          households={memberHouseholds}
          activeHousehold={activeHousehold}
          currentUser={currentUser}
          currency={activeCurrency}
          selectedMonth={overviewPeriod.monthKey}
          editingTx={editingTx}
          customCategories={customCategories}
          scopedGoals={scopedGoals}
          onSaveCustomCategory={handleSaveCustomCategory}
          onArchiveCustomCategory={handleArchiveCustomCategory}
          onSave={handleSaveTransaction}
        />
      )}

      {pendingShareTx && (
        <ShareConfirmModal
          key={pendingShareTx.id}
          transaction={pendingShareTx}
          households={memberHouseholds}
          currency={activeCurrency}
          onCancel={() => setPendingShareTx(null)}
          onConfirmShare={handleConfirmShare}
        />
      )}

      <CustomizeOverviewModal
        open={customizeOpen}
        onClose={() => setCustomizeOpen(false)}
        space={space}
        widgets={overviewWidgets}
        onToggleWidget={handleToggleWidget}
        onMoveWidget={handleMoveWidget}
        onResetWidgets={handleResetWidgets}
      />

      <HouseholdActionModal
        open={householdActionOpen}
        onClose={() => setHouseholdActionOpen(false)}
        onCreate={handleCreateHousehold}
        onJoinByCode={handleJoinHouseholdByCode}
      />

      {activeHousehold && (
        <InviteMemberModal
          open={inviteOpen}
          onClose={() => setInviteOpen(false)}
          household={activeHousehold}
          currentUser={currentUser}
          invitations={householdInvitations}
          onSendInvite={handleSendInvite}
          onAcceptInvite={handleAcceptInvite}
          onRemoveMember={handleRemoveMember}
        />
      )}

      {newGoalOpen && (
        <NewGoalModal
          open={newGoalOpen}
          onClose={() => setNewGoalOpen(false)}
          space={space}
          householdId={activeHousehold?.id}
          currentUser={currentUser}
          currency={activeCurrency}
          onAddGoal={handleAddGoal}
        />
      )}
    </div>
  );
}

export default App;
