import { useMemo, useState } from 'react';
import {
  BASE_CASH_FLOW,
  HOUSEHOLDS,
  INITIAL_BUDGET_PLANS,
  INITIAL_EXPENSE_GROUPS,
  INITIAL_INVITATIONS,
  INITIAL_NOTIFICATIONS,
  INITIAL_SAVINGS_GOALS,
  INITIAL_TRANSACTIONS,
} from './data/sampleData';
import {
  buildReactiveCashFlow,
  computeScopeMetrics,
  getVisibleTransactions,
} from './lib/financeSelectors';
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
  MonthKey,
  NavPage,
  NotificationItem,
  PaymentMethod,
  PeriodGranularity,
  SavingsGoal,
  SplitMethod,
  Transaction,
  ViewMode,
} from './types/finance';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { OverviewPage } from './components/OverviewPage';
import { TransactionsPage } from './components/TransactionsPage';
import { BudgetsGoalsPage } from './components/BudgetsGoalsPage';
import { SplitExpensesPage } from './components/SplitExpensesPage';
import { ReportsPage } from './components/ReportsPage';
import {
  CreateHouseholdModal,
  InviteMemberModal,
  NewGoalModal,
  TransactionModal,
} from './components/Modals';
import styles from './App.module.css';

export function App() {
  const [households, setHouseholds] = useState<Household[]>(HOUSEHOLDS);
  const [activeHouseholdId, setActiveHouseholdId] = useState(HOUSEHOLDS[0].id);
  const [activeMemberId, setActiveMemberId] = useState(HOUSEHOLDS[0].members[0].id);

  const [activePage, setActivePage] = useState<NavPage>('overview');
  const [viewMode, setViewMode] = useState<ViewMode>('household');
  const [period, setPeriod] = useState<PeriodGranularity>('monthly');
  const [selectedMonth, setSelectedMonth] = useState<MonthKey>('2026-11');

  const [transactions, setTransactions] = useState<Transaction[]>(INITIAL_TRANSACTIONS);
  const [budgetPlans, setBudgetPlans] = useState<BudgetPlan[]>(INITIAL_BUDGET_PLANS);
  const [goals, setGoals] = useState<SavingsGoal[]>(INITIAL_SAVINGS_GOALS);
  const [expenseGroups, setExpenseGroups] = useState<ExpenseGroup[]>(INITIAL_EXPENSE_GROUPS);
  const [activeGroupId, setActiveGroupId] = useState(INITIAL_EXPENSE_GROUPS[0].id);
  const [notifications, setNotifications] = useState<NotificationItem[]>(INITIAL_NOTIFICATIONS);
  const [invitations, setInvitations] = useState<Invitation[]>(INITIAL_INVITATIONS);

  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [createHouseholdOpen, setCreateHouseholdOpen] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [newGoalOpen, setNewGoalOpen] = useState(false);

  const activeHousehold = useMemo(
    () => households.find((h) => h.id === activeHouseholdId) ?? households[0],
    [households, activeHouseholdId]
  );

  const currentUser = useMemo(
    () =>
      activeHousehold.members.find((m) => m.id === activeMemberId) ?? activeHousehold.members[0],
    [activeHousehold, activeMemberId]
  );

  const handleSelectHousehold = (id: string) => {
    setActiveHouseholdId(id);
    const target = households.find((h) => h.id === id);
    if (target && !target.members.some((m) => m.id === activeMemberId)) {
      setActiveMemberId(target.members[0].id);
    }
  };

  const handleChangeHouseholdCurrency = (nextCurrency: CurrencyCode) => {
    if (currentUser.role !== 'owner') return;
    setHouseholds((prev) =>
      prev.map((h) => (h.id === activeHousehold.id ? { ...h, currency: nextCurrency } : h))
    );
  };

  const handleChangeMemberLanguage = (language: LanguageCode) => {
    setHouseholds((prev) =>
      prev.map((h) => ({
        ...h,
        members: h.members.map((m) => (m.id === currentUser.id ? { ...m, language } : m)),
      }))
    );
  };

  const handleCreateHousehold = (name: string, country: CountryCode, currency: CurrencyCode) => {
    const newId = `hh-${Date.now()}`;
    const ownerCopy = { ...currentUser, role: 'owner' as const };
    const newHousehold: Household = {
      id: newId,
      name,
      country,
      spaceLabel: 'Shared space',
      currency,
      members: [ownerCopy],
    };

    // Starter budget plans in the chosen household currency
    const starterLimitScale = currency === 'INR' ? 20 : 1;
    const starterPlans: BudgetPlan[] = [
      { id: `bp-${Date.now()}-1`, householdId: newId, scope: 'household', category: 'Home & bills', limitAmount: 2000 * starterLimitScale },
      { id: `bp-${Date.now()}-2`, householdId: newId, scope: 'household', category: 'Groceries', limitAmount: 800 * starterLimitScale },
      { id: `bp-${Date.now()}-3`, householdId: newId, scope: 'household', category: 'Transport', limitAmount: 500 * starterLimitScale },
      { id: `bp-${Date.now()}-4`, householdId: newId, scope: 'personal', ownerId: ownerCopy.id, category: 'Personal & gear', limitAmount: 400 * starterLimitScale },
    ];

    setHouseholds((prev) => [...prev, newHousehold]);
    setBudgetPlans((prev) => [...prev, ...starterPlans]);
    setActiveHouseholdId(newId);
    setActiveMemberId(ownerCopy.id);
  };

  const visibleTransactions = useMemo(
    () =>
      getVisibleTransactions(
        transactions,
        activeHousehold.id,
        selectedMonth,
        viewMode,
        currentUser.id
      ),
    [transactions, activeHousehold.id, selectedMonth, viewMode, currentUser.id]
  );

  const allScopedMonthsTransactions = useMemo(
    () =>
      transactions
        .filter((tx) => tx.householdId === activeHousehold.id)
        .filter((tx) =>
          viewMode === 'household' ? tx.visibility === 'shared' : tx.payerId === currentUser.id
        ),
    [transactions, activeHousehold.id, viewMode, currentUser.id]
  );

  const metrics = useMemo(
    () =>
      computeScopeMetrics({
        transactions,
        budgetPlans,
        goals,
        householdId: activeHousehold.id,
        monthKey: selectedMonth,
        viewMode,
        currentUserId: currentUser.id,
      }),
    [transactions, budgetPlans, goals, activeHousehold.id, selectedMonth, viewMode, currentUser.id]
  );

  const cashFlowSeries = useMemo(
    () =>
      buildReactiveCashFlow({
        baseSeries: BASE_CASH_FLOW[viewMode],
        period,
        currentMonthIncome: metrics.income,
        currentMonthExpenses: metrics.spent,
      }),
    [viewMode, period, metrics.income, metrics.spent]
  );

  const scopedGoals = useMemo(
    () =>
      goals.filter((g) => {
        if (g.householdId !== activeHousehold.id || g.scope !== viewMode) return false;
        if (viewMode === 'personal') return g.ownerId === currentUser.id;
        return true;
      }),
    [goals, activeHousehold.id, viewMode, currentUser.id]
  );

  const householdNotifications = useMemo(
    () => notifications.filter((n) => n.householdId === activeHousehold.id),
    [notifications, activeHousehold.id]
  );

  const householdInvitations = useMemo(
    () => invitations.filter((i) => i.householdId === activeHousehold.id && i.status === 'pending'),
    [invitations, activeHousehold.id]
  );

  const handleSaveTransaction = (draft: Omit<Transaction, 'id'>, existingId?: string) => {
    if (existingId) {
      setTransactions((prev) =>
        prev.map((tx) => {
          if (tx.id !== existingId || tx.payerId !== currentUser.id) return tx;
          return { ...draft, id: existingId };
        })
      );
      return;
    }

    const newTx: Transaction = {
      ...draft,
      id: `tx-${Date.now()}`,
    };
    setTransactions((prev) => [newTx, ...prev]);
    void persistTransactionToSupabase(newTx, activeHousehold.currency);
  };

  const handleDeleteTransaction = (txId: string) => {
    setTransactions((prev) =>
      prev.filter((tx) => !(tx.id === txId && tx.payerId === currentUser.id))
    );
  };

  const handleToggleVisibility = (txId: string) => {
    setTransactions((prev) =>
      prev.map((tx) => {
        if (tx.id !== txId || tx.payerId !== currentUser.id) return tx;
        const nextVisibility = tx.visibility === 'shared' ? 'private' : 'shared';
        void updateTransactionVisibilityInSupabase(tx.id, nextVisibility);
        return { ...tx, visibility: nextVisibility };
      })
    );
  };

  const handleSendInvite = (email: string, role: 'member' | 'owner') => {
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
              accountLabel: 'Household member',
              language: 'en',
            },
          ],
        };
      })
    );
  };

  const handleRemoveMember = (memberId: string) => {
    if (currentUser.role !== 'owner' || memberId === currentUser.id) return;
    setHouseholds((prev) =>
      prev.map((h) =>
        h.id === activeHousehold.id
          ? { ...h, members: h.members.filter((m) => m.id !== memberId) }
          : h
      )
    );
  };

  const handleAddGoal = (draft: Omit<SavingsGoal, 'id'>) => {
    const newGoal: SavingsGoal = { ...draft, id: `sg-${Date.now()}` };
    setGoals((prev) => [newGoal, ...prev]);
    void createGoalInSupabase(activeHousehold.id, newGoal, activeHousehold.currency);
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
                  dateIso: '2026-11-29',
                  note,
                },
              ],
            }
          : g
      )
    );
  };

  const handleAdjustBudgetLimit = (budgetId: string, delta: number) => {
    setBudgetPlans((prev) =>
      prev.map((b) =>
        b.id === budgetId ? { ...b, limitAmount: Math.max(100, b.limitAmount + delta) } : b
      )
    );
  };

  const handleCreateGroup = (name: string, currency: CurrencyCode, memberNames: string[]) => {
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
      name,
      description: `Independent ${currency} expense group`,
      currency,
      members: [{ id: currentUser.id, name: currentUser.name, initials: currentUser.initials }, ...others],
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
                  dateIso: '2026-11-29',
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
      dateIso: '2026-11-29',
      note: params.note,
    };
    setExpenseGroups((prev) =>
      prev.map((g) =>
        g.id === params.groupId ? { ...g, settlements: [settlement, ...g.settlements] } : g
      )
    );
    void persistGroupSettlementInSupabase(settlement);
  };

  return (
    <div className={styles.shell}>
      <Sidebar
        households={households}
        activeHousehold={activeHousehold}
        onSelectHousehold={handleSelectHousehold}
        onOpenCreateHousehold={() => setCreateHouseholdOpen(true)}
        activePage={activePage}
        onSelectPage={setActivePage}
        currentUser={currentUser}
        onSwitchMember={setActiveMemberId}
        onChangeMemberLanguage={handleChangeMemberLanguage}
        currency={activeHousehold.currency}
        onChangeCurrency={handleChangeHouseholdCurrency}
        onOpenInviteModal={() => setInviteOpen(true)}
        pendingInviteCount={householdInvitations.length}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
      />

      <div className={styles.mainColumn}>
        <TopBar
          activePage={activePage}
          selectedMonth={selectedMonth}
          onChangeMonth={setSelectedMonth}
          currency={activeHousehold.currency}
          onChangeCurrency={handleChangeHouseholdCurrency}
          canChangeCurrency={currentUser.role === 'owner'}
          language={currentUser.language}
          notifications={householdNotifications}
          onMarkAllRead={() =>
            setNotifications((prev) =>
              prev.map((n) => (n.householdId === activeHousehold.id ? { ...n, unread: false } : n))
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
              viewMode={viewMode}
              onChangeViewMode={setViewMode}
              period={period}
              onChangePeriod={setPeriod}
              currency={activeHousehold.currency}
              country={activeHousehold.country}
              language={currentUser.language}
              metrics={metrics}
              cashFlow={cashFlowSeries}
              visibleTransactions={visibleTransactions}
              savingsGoals={scopedGoals}
              expenseGroups={expenseGroups}
              currentUserId={currentUser.id}
              onNavigate={setActivePage}
              onOpenNewGoal={() => setNewGoalOpen(true)}
              onToggleVisibility={handleToggleVisibility}
              onEditTransaction={(tx) => {
                setEditingTx(tx);
                setTxModalOpen(true);
              }}
            />
          )}

          {activePage === 'transactions' && (
            <TransactionsPage
              transactions={visibleTransactions}
              allScopedMonthsTransactions={allScopedMonthsTransactions}
              selectedMonth={selectedMonth}
              onSelectMonth={setSelectedMonth}
              currency={activeHousehold.currency}
              country={activeHousehold.country}
              language={currentUser.language}
              viewMode={viewMode}
              onChangeViewMode={setViewMode}
              currentUserId={currentUser.id}
              onToggleVisibility={handleToggleVisibility}
              onEditTransaction={(tx) => {
                setEditingTx(tx);
                setTxModalOpen(true);
              }}
              onDeleteTransaction={handleDeleteTransaction}
              onOpenAddTransaction={() => {
                setEditingTx(null);
                setTxModalOpen(true);
              }}
              onBackToOverview={() => setActivePage('overview')}
            />
          )}

          {activePage === 'budgets' && (
            <BudgetsGoalsPage
              viewMode={viewMode}
              onChangeViewMode={setViewMode}
              currency={activeHousehold.currency}
              country={activeHousehold.country}
              language={currentUser.language}
              currentUser={currentUser}
              metrics={metrics}
              goals={scopedGoals}
              onAdjustBudgetLimit={handleAdjustBudgetLimit}
              onAddContribution={handleAddGoalContribution}
              onOpenNewGoal={() => setNewGoalOpen(true)}
            />
          )}

          {activePage === 'splits' && (
            <SplitExpensesPage
              groups={expenseGroups}
              activeGroupId={activeGroupId}
              onSelectGroup={setActiveGroupId}
              currentUserId={currentUser.id}
              country={activeHousehold.country}
              language={currentUser.language}
              onCreateGroup={handleCreateGroup}
              onAddGroupExpense={handleAddGroupExpense}
              onRecordSettlement={handleRecordSettlement}
            />
          )}

          {activePage === 'reports' && (
            <ReportsPage
              viewMode={viewMode}
              onChangeViewMode={setViewMode}
              period={period}
              onChangePeriod={setPeriod}
              currency={activeHousehold.currency}
              language={currentUser.language}
              metrics={metrics}
              cashFlow={cashFlowSeries}
              visibleTransactions={visibleTransactions}
              onNavigateBudgets={() => setActivePage('budgets')}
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
          household={activeHousehold}
          currentUser={currentUser}
          currency={activeHousehold.currency}
          selectedMonth={selectedMonth}
          editingTx={editingTx}
          onSave={handleSaveTransaction}
        />
      )}

      <CreateHouseholdModal
        open={createHouseholdOpen}
        onClose={() => setCreateHouseholdOpen(false)}
        onCreate={handleCreateHousehold}
      />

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

      {newGoalOpen && (
        <NewGoalModal
          open={newGoalOpen}
          onClose={() => setNewGoalOpen(false)}
          householdId={activeHousehold.id}
          currentUser={currentUser}
          currency={activeHousehold.currency}
          viewMode={viewMode}
          onAddGoal={handleAddGoal}
        />
      )}
    </div>
  );
}

export default App;
