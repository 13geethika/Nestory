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
  const [pendingShareTx, setPendingShareTx] = useState<Transaction | null>(null);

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
        pieSlices: yearly.slices,
        pieTotal: yearly.totalExpenses,
      };
    }

    if (overviewPeriod.granularity === 'monthly') {
      const pie = buildCategoryPieSlices(
        overviewMonthlyMetrics.categoryBudgets,
        space,
        overviewMonthlyMetrics.income,
        { maxPrimary: 3 }
      );
      return {
        income: overviewMonthlyMetrics.income,
        incomeContributors: overviewMonthlyMetrics.incomeContributorCount,
        spent: overviewMonthlyMetrics.spent,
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
    });
    return {
      income,
      incomeContributors: new Set(incTx.map((t) => t.payerId)).size,
      spent,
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
        { maxPrimary: 4 }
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

  const handleSaveTransaction = (draft: Omit<Transaction, 'id'>, existingId?: string) => {
    if (existingId) {
      setTransactions((prev) =>
        prev.map((tx) => {
          if (tx.id !== existingId || tx.payerId !== currentUser.id) return tx;
          return { ...draft, id: existingId };
        })
      );
      syncPeriodsToDate(draft.occurredOn, draft.monthKey);
      return;
    }

    const newTx: Transaction = { ...draft, id: `tx-${Date.now()}` };
    setTransactions((prev) => [newTx, ...prev]);
    syncPeriodsToDate(newTx.occurredOn, newTx.monthKey);
    void persistTransactionToSupabase(newTx, activeCurrency);
  };

  const handleDeleteTransaction = (txId: string) => {
    const target = transactions.find((t) => t.id === txId && t.payerId === currentUser.id);
    if (!target) return;
    setRecentlyDeletedTx(target);
    setTransactions((prev) => prev.filter((tx) => tx.id !== txId));
  };

  const handleUndoDelete = () => {
    if (!recentlyDeletedTx) return;
    setTransactions((prev) => [recentlyDeletedTx, ...prev]);
    setRecentlyDeletedTx(null);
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
    const newGoal: SavingsGoal = { ...draft, id: `sg-${Date.now()}` };
    setGoals((prev) => [newGoal, ...prev]);
    void createGoalInSupabase(activeHousehold?.id, newGoal, activeCurrency);
  };

  const handleAddGoalContribution = (goalId: string, amount: number, note?: string) => {
    setGoals((prev) =>
      prev.map((g) =>
        g.id === goalId
          ? {
              ...g,
              contributions: [
                ...g.contributions,
                {
                  id: `gc-${Date.now()}`,
                  memberId: currentUser.id,
                  memberName: currentUser.firstName,
                  amount,
                  dateIso: '2026-12-06',
                  note,
                },
              ],
            }
          : g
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
              periodIncome={overviewSummary.income}
              periodIncomeContributors={overviewSummary.incomeContributors}
              periodSpent={overviewSummary.spent}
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
