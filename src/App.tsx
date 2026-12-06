import { useEffect, useMemo, useState } from 'react';
import {
  CASH_FLOW_SERIES,
  HOUSEHOLDS,
  INITIAL_BUDGETS,
  INITIAL_INVITATIONS,
  INITIAL_NOTIFICATIONS,
  INITIAL_SAVINGS_GOALS,
  INITIAL_SPLITS,
  INITIAL_TRANSACTIONS,
  MONTH_SUMMARIES,
} from './data/sampleData';
import {
  createGoalInSupabase,
  createInvitationInSupabase,
  getSessionSummary,
  persistTransactionToSupabase,
  settleSplitInSupabase,
  signInWithEmail,
  signOutSupabase,
  updateTransactionVisibilityInSupabase,
} from './lib/householdService';
import type {
  BudgetCategory,
  CurrencyCode,
  Invitation,
  MonthKey,
  NavPage,
  NotificationItem,
  PeriodGranularity,
  SavingsGoal,
  SplitBalance,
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
  AccountPrivacyModal,
  AddTransactionModal,
  InviteMemberModal,
  NewGoalModal,
} from './components/Modals';
import styles from './App.module.css';

export function App() {
  const [activeHouseholdId, setActiveHouseholdId] = useState(HOUSEHOLDS[0].id);
  const [activePage, setActivePage] = useState<NavPage>('overview');
  const [viewMode, setViewMode] = useState<ViewMode>('household');
  const [period, setPeriod] = useState<PeriodGranularity>('monthly');
  const [selectedMonth, setSelectedMonth] = useState<MonthKey>('2026-11');
  const [currency, setCurrency] = useState<CurrencyCode>('CAD');

  const [transactions, setTransactions] = useState<Transaction[]>(INITIAL_TRANSACTIONS);
  const [budgets, setBudgets] = useState<BudgetCategory[]>(INITIAL_BUDGETS);
  const [goals, setGoals] = useState<SavingsGoal[]>(INITIAL_SAVINGS_GOALS);
  const [splits, setSplits] = useState<SplitBalance[]>(INITIAL_SPLITS);
  const [notifications, setNotifications] = useState<NotificationItem[]>(INITIAL_NOTIFICATIONS);
  const [invitations, setInvitations] = useState<Invitation[]>(INITIAL_INVITATIONS);

  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [addTxOpen, setAddTxOpen] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [newGoalOpen, setNewGoalOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);

  const [supabaseConfigured, setSupabaseConfigured] = useState(false);
  const [authEmail, setAuthEmail] = useState<string | null>(null);

  useEffect(() => {
    getSessionSummary().then((summary) => {
      setSupabaseConfigured(summary.configured);
      setAuthEmail(summary.userEmail);
    });
  }, []);

  const activeHousehold = useMemo(
    () => HOUSEHOLDS.find((h) => h.id === activeHouseholdId) ?? HOUSEHOLDS[0],
    [activeHouseholdId]
  );

  const currentUser = activeHousehold.members[0];

  const monthTransactions = useMemo(
    () => transactions.filter((t) => t.monthKey === selectedMonth),
    [transactions, selectedMonth]
  );

  // Dynamically reflect newly added transactions in the month summary while preserving sample baseline
  const computedMonthSummary = useMemo(() => {
    const base = MONTH_SUMMARIES[selectedMonth];
    const baselineIds = new Set(INITIAL_TRANSACTIONS.map((t) => t.id));
    const added = monthTransactions.filter((t) => !baselineIds.has(t.id));

    const addedSharedIncome = added
      .filter((t) => t.visibility === 'shared' && t.kind === 'income')
      .reduce((sum, t) => sum + t.amountCad, 0);
    const addedSharedSpent = added
      .filter((t) => t.visibility === 'shared' && t.kind === 'expense')
      .reduce((sum, t) => sum + t.amountCad, 0);

    const addedPersonalIncome = added
      .filter((t) => t.payerId === currentUser.id && t.kind === 'income')
      .reduce((sum, t) => sum + t.amountCad, 0);
    const addedPersonalSpent = added
      .filter((t) => t.payerId === currentUser.id && t.kind === 'expense')
      .reduce((sum, t) => sum + t.amountCad, 0);

    return {
      ...base,
      household: {
        ...base.household,
        incomeCad: base.household.incomeCad + addedSharedIncome,
        spentCad: base.household.spentCad + addedSharedSpent,
      },
      personal: {
        ...base.personal,
        incomeCad: base.personal.incomeCad + addedPersonalIncome,
        spentCad: base.personal.spentCad + addedPersonalSpent,
      },
    };
  }, [monthTransactions, selectedMonth, currentUser.id]);

  const handleAddTransaction = (draft: Omit<Transaction, 'id'>) => {
    const newTx: Transaction = {
      ...draft,
      id: `tx-${Date.now()}`,
    };
    setTransactions((prev) => [newTx, ...prev]);

    // Update matching budget spent if expense
    if (draft.kind === 'expense') {
      const targetScope: ViewMode = draft.visibility === 'shared' ? 'household' : 'personal';
      setBudgets((prev) =>
        prev.map((b) =>
          b.scope === targetScope && b.category.toLowerCase() === draft.category.toLowerCase()
            ? { ...b, spentCad: b.spentCad + draft.amountCad }
            : b
        )
      );
    }

    void persistTransactionToSupabase(newTx, currency);
  };

  const handleToggleVisibility = (txId: string) => {
    setTransactions((prev) =>
      prev.map((tx) => {
        if (tx.id !== txId || tx.payerId !== currentUser.id) return tx;
        const nextVisibility = tx.visibility === 'shared' ? 'personal' : 'shared';
        void updateTransactionVisibilityInSupabase(tx.id, nextVisibility);
        return { ...tx, visibility: nextVisibility };
      })
    );
  };

  const handleSendInvite = (email: string, role: 'member' | 'owner') => {
    const inv: Invitation = {
      id: `inv-${Date.now()}`,
      email,
      role,
      status: 'pending',
      sentAtLabel: 'Just now',
    };
    setInvitations((prev) => [inv, ...prev]);
    void createInvitationInSupabase(activeHousehold.id, inv);
  };

  const handleAddGoal = (draft: Omit<SavingsGoal, 'id'>) => {
    const newGoal: SavingsGoal = { ...draft, id: `sg-${Date.now()}` };
    setGoals((prev) => [newGoal, ...prev]);
    void createGoalInSupabase(activeHousehold.id, newGoal, currency);
  };

  const handleContributeGoal = (goalId: string, amountCad: number) => {
    setGoals((prev) =>
      prev.map((g) =>
        g.id === goalId ? { ...g, currentCad: Math.min(g.targetCad, g.currentCad + amountCad) } : g
      )
    );
  };

  const handleAdjustBudgetLimit = (budgetId: string, deltaCad: number) => {
    setBudgets((prev) =>
      prev.map((b) =>
        b.id === budgetId ? { ...b, limitCad: Math.max(100, b.limitCad + deltaCad) } : b
      )
    );
  };

  const handleSettleSplit = (splitId: string) => {
    setSplits((prev) =>
      prev.map((s) => {
        if (s.id !== splitId) return s;
        void settleSplitInSupabase(s);
        return { ...s, settled: true };
      })
    );
  };

  const handleAddSplit = (draft: Omit<SplitBalance, 'id' | 'settled'>) => {
    setSplits((prev) => [{ ...draft, id: `sp-${Date.now()}`, settled: false }, ...prev]);
  };

  return (
    <div className={styles.shell}>
      <Sidebar
        households={HOUSEHOLDS}
        activeHousehold={activeHousehold}
        onSelectHousehold={setActiveHouseholdId}
        activePage={activePage}
        onSelectPage={setActivePage}
        currentUser={currentUser}
        currency={currency}
        onChangeCurrency={setCurrency}
        onOpenInviteModal={() => setInviteOpen(true)}
        onOpenAccountModal={() => setAccountOpen(true)}
        pendingInviteCount={invitations.filter((i) => i.status === 'pending').length}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
      />

      <div className={styles.mainColumn}>
        <TopBar
          activePage={activePage}
          selectedMonth={selectedMonth}
          onChangeMonth={setSelectedMonth}
          currency={currency}
          onChangeCurrency={setCurrency}
          notifications={notifications}
          onMarkAllRead={() =>
            setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })))
          }
          onOpenAddTransaction={() => setAddTxOpen(true)}
          onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
        />

        <main className={styles.content}>
          {activePage === 'overview' && (
            <OverviewPage
              viewMode={viewMode}
              onChangeViewMode={setViewMode}
              period={period}
              onChangePeriod={setPeriod}
              currency={currency}
              monthSummary={computedMonthSummary}
              cashFlow={CASH_FLOW_SERIES[viewMode][period]}
              budgets={budgets}
              transactions={monthTransactions}
              savingsGoals={goals}
              splits={splits}
              currentUserId={currentUser.id}
              onNavigate={setActivePage}
              onOpenNewGoal={() => setNewGoalOpen(true)}
              onToggleVisibility={handleToggleVisibility}
            />
          )}

          {activePage === 'transactions' && (
            <TransactionsPage
              transactions={monthTransactions}
              currency={currency}
              viewMode={viewMode}
              onChangeViewMode={setViewMode}
              currentUserId={currentUser.id}
              onToggleVisibility={handleToggleVisibility}
              onOpenAddTransaction={() => setAddTxOpen(true)}
              onBackToOverview={() => setActivePage('overview')}
            />
          )}

          {activePage === 'budgets' && (
            <BudgetsGoalsPage
              viewMode={viewMode}
              onChangeViewMode={setViewMode}
              currency={currency}
              budgets={budgets}
              goals={goals}
              onAdjustBudgetLimit={handleAdjustBudgetLimit}
              onContributeGoal={handleContributeGoal}
              onOpenNewGoal={() => setNewGoalOpen(true)}
            />
          )}

          {activePage === 'splits' && (
            <SplitExpensesPage
              splits={splits}
              currency={currency}
              onSettleSplit={handleSettleSplit}
              onAddSplit={handleAddSplit}
            />
          )}

          {activePage === 'reports' && (
            <ReportsPage
              viewMode={viewMode}
              onChangeViewMode={setViewMode}
              period={period}
              onChangePeriod={setPeriod}
              currency={currency}
              cashFlow={CASH_FLOW_SERIES[viewMode][period]}
              budgets={budgets}
            />
          )}
        </main>
      </div>

      <AddTransactionModal
        open={addTxOpen}
        onClose={() => setAddTxOpen(false)}
        household={activeHousehold}
        currentUser={currentUser}
        currency={currency}
        selectedMonth={selectedMonth}
        onAdd={handleAddTransaction}
      />

      <InviteMemberModal
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        household={activeHousehold}
        invitations={invitations}
        onSendInvite={handleSendInvite}
      />

      <NewGoalModal
        open={newGoalOpen}
        onClose={() => setNewGoalOpen(false)}
        currency={currency}
        viewMode={viewMode}
        onAddGoal={handleAddGoal}
      />

      <AccountPrivacyModal
        open={accountOpen}
        onClose={() => setAccountOpen(false)}
        supabaseConfigured={supabaseConfigured}
        authenticatedEmail={authEmail}
        onSignIn={async (email, password) => {
          const res = await signInWithEmail(email, password);
          if (!res.error) setAuthEmail(res.userEmail);
          return res.error;
        }}
        onSignOut={async () => {
          await signOutSupabase();
          setAuthEmail(null);
        }}
      />
    </div>
  );
}

export default App;
