import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, Home, RefreshCw } from 'lucide-react';
import {
  ApiError,
  acceptInviteApi,
  archiveCustomCategoryApi,
  createBudgetApi,
  createGoalApi,
  createHouseholdApi,
  createTransactionApi,
  declineInviteApi,
  deleteBudgetApi,
  deleteGoalApi,
  deleteHouseholdApi,
  deleteTransactionApi,
  fetchBootstrap,
  fetchInvitationPreview,
  getStoredToken,
  logoutAccount,
  markNotificationsReadApi,
  removeOrLeaveMemberApi,
  restoreTransactionApi,
  revokeInviteApi,
  saveCustomCategoryApi,
  sendInviteApi,
  updateAccountApi,
  updateBudgetApi,
  updateGoalApi,
  updateHouseholdApi,
  updateTransactionApi,
  updateTransactionVisibilityApi,
  type BootstrapPayload,
  type InvitationPreview,
} from './lib/apiClient';
import { getTodayLocalIso } from './lib/currency';
import { buildMoneyOutAndSetAsidePieSlices } from './lib/categoryPie';
import {
  computeScopeMetrics,
  getScopedTransactions,
  getTransactionsForPeriodSelection,
} from './lib/financeSelectors';
import { formatConcisePeriodLabel, getMondayOfIso } from './lib/periodUtils';
import type {
  BudgetPlan,
  CountryCode,
  CurrencyCode,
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
  PeriodSelection,
  SavingsGoal,
  SpaceKind,
  ThemePreference,
  Transaction,
  TransactionKind,
  UserCategory,
} from './types/finance';
import { AuthScreen } from './components/AuthScreen';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { OverviewPage } from './components/OverviewPage';
import { TransactionsPage, type TxDateRangeFilter } from './components/TransactionsPage';
import { BudgetsPage } from './components/BudgetsPage';
import { GoalsPage } from './components/GoalsPage';
import { ReportsPage } from './components/ReportsPage';
import { SettingsModal } from './components/SettingsModal';
import {
  CustomizeOverviewModal,
  HouseholdActionModal,
  InviteMemberModal,
  NewGoalModal,
  ShareConfirmModal,
  TransactionModal,
} from './components/Modals';
import styles from './App.module.css';

const THEME_STORAGE_KEY = 'nestwise-theme';

function readStoredTheme(): ThemePreference {
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (raw === 'system' || raw === 'light' || raw === 'dark') {
      return raw;
    }
  } catch {
    // ignore storage errors
  }
  return 'system';
}

const DEFAULT_OVERVIEW_WIDGETS: OverviewWidgetConfig[] = [
  { id: 'summary', enabled: true },
  { id: 'expense_pie', enabled: true },
  { id: 'goal_preview', enabled: true },
  { id: 'recent_tx', enabled: true },
  { id: 'budget_preview', enabled: false },
  { id: 'splits_preview', enabled: false },
];

export function App() {
  const [authLoading, setAuthLoading] = useState<boolean>(() => Boolean(getStoredToken()));
  const [serviceError, setServiceError] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<Member | null>(null);
  const [knownAccounts, setKnownAccounts] = useState<Member[]>([]);
  const [space, setSpace] = useState<SpaceKind>('personal');
  const [personalCurrency, setPersonalCurrency] = useState<CurrencyCode>('CAD');

  const [households, setHouseholds] = useState<Household[]>([]);
  const [activeHouseholdId, setActiveHouseholdId] = useState<string>('');

  const todayIso = getTodayLocalIso();
  const currentMonthKey = todayIso.slice(0, 7);
  const currentWeekStart = getMondayOfIso(todayIso);
  const currentYearKey = todayIso.slice(0, 4);

  const [activePage, setActivePage] = useState<NavPage>('overview');
  const [overviewPeriod, setOverviewPeriod] = useState<PeriodSelection>({
    granularity: 'monthly',
    dateIso: todayIso,
    weekStartIso: currentWeekStart,
    monthKey: currentMonthKey,
    yearKey: currentYearKey,
    customStart: `${currentMonthKey}-01`,
    customEnd: todayIso,
  });
  const [reportsPeriod, setReportsPeriod] = useState<PeriodSelection>({
    granularity: 'monthly',
    dateIso: todayIso,
    weekStartIso: currentWeekStart,
    monthKey: currentMonthKey,
    yearKey: currentYearKey,
    customStart: `${currentMonthKey}-01`,
    customEnd: todayIso,
  });
  const [budgetsMonth, setBudgetsMonth] = useState<MonthKey>(currentMonthKey);
  const [txDateRange, setTxDateRange] = useState<TxDateRangeFilter>({
    mode: 'all',
    startIso: `${currentMonthKey}-01`,
    endIso: todayIso,
  });
  const [txKindFilter, setTxKindFilter] = useState<'all' | TransactionKind>('all');

  const [overviewWidgets, setOverviewWidgets] = useState<OverviewWidgetConfig[]>(
    DEFAULT_OVERVIEW_WIDGETS
  );

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [recentlyDeletedTx, setRecentlyDeletedTx] = useState<Transaction | null>(null);
  const [recentlyDeletedContrib, setRecentlyDeletedContrib] = useState<{
    goalId: string;
    contribution: GoalContribution;
  } | null>(null);
  const [pendingShareTx, setPendingShareTx] = useState<Transaction | null>(null);
  const [customCategories, setCustomCategories] = useState<UserCategory[]>([]);

  const [budgetPlans, setBudgetPlans] = useState<BudgetPlan[]>([]);
  const [goals, setGoals] = useState<SavingsGoal[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [reminderToast, setReminderToast] = useState<NotificationItem | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [urlInviteId] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    return new URLSearchParams(window.location.search).get('invite');
  });
  const [invitePreview, setInvitePreview] = useState<InvitationPreview | null>(null);
  const [inviteNotice, setInviteNotice] = useState<string | null>(null);

  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [txInitialKind, setTxInitialKind] = useState<'expense' | 'income' | 'goal_contribution'>(
    'expense'
  );
  const [txInitialGoalId, setTxInitialGoalId] = useState<string | undefined>(undefined);
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [householdActionOpen, setHouseholdActionOpen] = useState(false);
  const [inviteHouseholdId, setInviteHouseholdId] = useState<string | null>(null);
  const [newGoalOpen, setNewGoalOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [themePreference, setThemePreference] = useState<ThemePreference>(readStoredTheme);
  const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mql = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = (e: MediaQueryListEvent) => {
      setSystemPrefersDark(e.matches);
    };
    mql.addEventListener('change', handleChange);
    return () => mql.removeEventListener('change', handleChange);
  }, []);

  const resolvedTheme: 'light' | 'dark' =
    themePreference === 'system' ? (systemPrefersDark ? 'dark' : 'light') : themePreference;
  const isDark = resolvedTheme === 'dark';

  useEffect(() => {
    document.documentElement.dataset.theme = resolvedTheme;
    document.documentElement.style.colorScheme = resolvedTheme;
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, themePreference);
    } catch {
      // ignore storage errors
    }
  }, [resolvedTheme, themePreference]);

  const applyBootstrap = useCallback((payload: BootstrapPayload, surfaceNewNotifications = false) => {
    setCurrentUser(payload.user);
    setPersonalCurrency(payload.currency);
    setThemePreference(payload.theme);
    setOverviewWidgets(
      payload.overviewWidgets.length > 0 ? payload.overviewWidgets : DEFAULT_OVERVIEW_WIDGETS
    );
    setKnownAccounts(payload.knownAccounts);
    setHouseholds(payload.households);
    setActiveHouseholdId((prev) =>
      payload.households.some((h) => h.id === prev) ? prev : payload.households[0]?.id ?? ''
    );
    setTransactions(payload.transactions);
    setBudgetPlans(payload.budgetPlans);
    setGoals(payload.goals);
    setCustomCategories(payload.customCategories);
    setInvitations(payload.invitations);
    setNotifications((prev) => {
      if (surfaceNewNotifications) {
        const prevIds = new Set(prev.map((n) => n.id));
        const incoming = payload.notifications.find((n) => n.unread && !prevIds.has(n.id));
        if (incoming) {
          setReminderToast(incoming);
        }
      }
      return payload.notifications;
    });
    setActionError(null);
  }, []);

  useEffect(() => {
    if (!urlInviteId) return;
    let active = true;
    fetchInvitationPreview(urlInviteId)
      .then((preview) => {
        if (!active) return;
        setInvitePreview(preview);
        setInviteNotice(
          preview.status === 'pending'
            ? null
            : `This invitation to ${preview.householdName} has already been ${preview.status}.`
        );
      })
      .catch((err) => {
        if (!active) return;
        setInviteNotice(
          err instanceof Error ? err.message : 'Unable to load invitation details.'
        );
      });

    return () => {
      active = false;
    };
  }, [urlInviteId]);

  useEffect(() => {
    if (!currentUser || !invitePreview) return;
    if (typeof window !== 'undefined' && window.location.search.includes('invite=')) {
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, [currentUser, invitePreview]);

  const inviteMismatchMessage =
    currentUser &&
    invitePreview &&
    invitePreview.status === 'pending' &&
    invitePreview.email.toLowerCase() !== currentUser.email.toLowerCase()
      ? `This invitation link was sent to ${invitePreview.email}. Log out and sign in or create an account with that email to join ${invitePreview.householdName}.`
      : null;

  const retryBootstrapConnection = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setAuthLoading(false);
      setServiceError(null);
      return;
    }
    setAuthLoading(true);
    setServiceError(null);
    try {
      const payload = await fetchBootstrap();
      applyBootstrap(payload, false);
    } catch (err) {
      setCurrentUser(null);
      if (
        err instanceof ApiError &&
        (err.status === 0 ||
          err.status === 503 ||
          err.status >= 500 ||
          err.code === 'DB_SUSPENDED' ||
          err.code === 'DB_UNAVAILABLE')
      ) {
        setServiceError(err.message);
      } else if (!(err instanceof ApiError && err.status === 401)) {
        setServiceError(
          err instanceof Error
            ? err.message
            : 'Unable to load your workspace right now. Please try again.'
        );
      }
    } finally {
      setAuthLoading(false);
    }
  }, [applyBootstrap]);

  useEffect(() => {
    let active = true;
    const token = getStoredToken();
    if (!token) return;

    fetchBootstrap()
      .then((payload) => {
        if (!active) return;
        applyBootstrap(payload, false);
        setServiceError(null);
      })
      .catch((err) => {
        if (!active) return;
        setCurrentUser(null);
        if (
          err instanceof ApiError &&
          (err.status === 0 ||
            err.status === 503 ||
            err.status >= 500 ||
            err.code === 'DB_SUSPENDED' ||
            err.code === 'DB_UNAVAILABLE')
        ) {
          setServiceError(err.message);
        } else if (!(err instanceof ApiError && err.status === 401)) {
          setServiceError(
            err instanceof Error
              ? err.message
              : 'Unable to load your workspace right now. Please try again.'
          );
        }
      })
      .finally(() => {
        if (active) setAuthLoading(false);
      });

    return () => {
      active = false;
    };
  }, [applyBootstrap]);

  const memberHouseholds = useMemo(() => {
    if (!currentUser) return [];
    return households.filter((h) => h.members.some((m) => m.id === currentUser.id));
  }, [households, currentUser]);

  const activeHousehold = useMemo(() => {
    if (space !== 'household') return null;
    return memberHouseholds.find((h) => h.id === activeHouseholdId) ?? memberHouseholds[0] ?? null;
  }, [space, memberHouseholds, activeHouseholdId]);

  const activeCurrency: CurrencyCode =
    space === 'household' && activeHousehold ? activeHousehold.currency : personalCurrency;

  const activeCountry: CountryCode =
    space === 'household' && activeHousehold ? activeHousehold.country : 'CA';

  const overviewPeriodLabel = useMemo(
    () => formatConcisePeriodLabel(overviewPeriod),
    [overviewPeriod]
  );

  const reportsPeriodLabel = useMemo(
    () => formatConcisePeriodLabel(reportsPeriod),
    [reportsPeriod]
  );

  const reportError = (err: unknown) => {
    setActionError(err instanceof Error ? err.message : 'Unable to save changes to server.');
  };

  const persistWidgets = (next: OverviewWidgetConfig[]) => {
    setOverviewWidgets(next);
    void updateAccountApi({ overviewWidgets: next })
      .then((b) => applyBootstrap(b, false))
      .catch(reportError);
  };

  const handleToggleWidget = (id: OverviewWidgetId) => {
    persistWidgets(overviewWidgets.map((w) => (w.id === id ? { ...w, enabled: !w.enabled } : w)));
  };

  const handleMoveWidget = (id: OverviewWidgetId, direction: 'up' | 'down') => {
    const visibleList = overviewWidgets.filter((w) => w.id !== 'splits_preview');
    const idx = visibleList.findIndex((w) => w.id === id);
    const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (idx < 0 || targetIdx < 0 || targetIdx >= visibleList.length) return;

    const fullIdxA = overviewWidgets.findIndex((w) => w.id === visibleList[idx].id);
    const fullIdxB = overviewWidgets.findIndex((w) => w.id === visibleList[targetIdx].id);
    const next = [...overviewWidgets];
    const temp = next[fullIdxA];
    next[fullIdxA] = next[fullIdxB];
    next[fullIdxB] = temp;
    persistWidgets(next);
  };

  const handleResetWidgets = () => {
    persistWidgets(DEFAULT_OVERVIEW_WIDGETS);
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

  const handleSaveAccountSettings = (updates: {
    name: string;
    language: LanguageCode;
    currency: CurrencyCode;
    theme: ThemePreference;
  }) => {
    void updateAccountApi({
      name: updates.name,
      language: updates.language,
      preferredCurrency: updates.currency,
      theme: updates.theme,
    })
      .then((b) => applyBootstrap(b, false))
      .catch(reportError);
  };

  const handleChangeTheme = (theme: ThemePreference) => {
    setThemePreference(theme);
    void updateAccountApi({ theme })
      .then((b) => applyBootstrap(b, false))
      .catch(reportError);
  };

  const handleRenameGroup = (householdId: string, nextName: string) => {
    const trimmed = nextName.trim();
    if (!trimmed) return;
    void updateHouseholdApi(householdId, { name: trimmed })
      .then((b) => applyBootstrap(b, false))
      .catch(reportError);
  };

  const handleLeaveGroup = (householdId: string) => {
    if (!currentUser) return;
    void removeOrLeaveMemberApi(householdId, currentUser.id)
      .then((b) => {
        applyBootstrap(b, false);
        if (activeHouseholdId === householdId) {
          setSpace('personal');
          setActivePage('overview');
        }
      })
      .catch(reportError);
  };

  const handleDeleteGroup = (householdId: string) => {
    void deleteHouseholdApi(householdId)
      .then((b) => {
        applyBootstrap(b, false);
        setSpace('personal');
        setActivePage('overview');
      })
      .catch(reportError);
  };

  const handleCreateHousehold = async (
    name: string,
    country: CountryCode,
    currency: CurrencyCode,
    invitedEmails: string[]
  ): Promise<{ error?: string | null; invitations?: Invitation[] }> => {
    try {
      const { householdId, bootstrap } = await createHouseholdApi({
        name,
        country,
        currency,
        invitedEmails,
      });
      applyBootstrap(bootstrap, false);
      setActiveHouseholdId(householdId);
      setSpace('household');
      setActivePage('overview');
      const createdInvites = bootstrap.invitations.filter(
        (i) => i.householdId === householdId && i.status === 'pending'
      );
      return { error: null, invitations: createdInvites };
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Unable to create group.' };
    }
  };

  const syncPeriodsToDate = (occurredOn: string, monthKey: string) => {
    const weekStart = getMondayOfIso(occurredOn);
    const yearKey = monthKey.slice(0, 4);
    const syncOne = (prev: PeriodSelection): PeriodSelection => ({
      ...prev,
      dateIso: occurredOn,
      weekStartIso: weekStart,
      monthKey,
      yearKey,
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

  const handleSaveCustomCategory = async (
    draft: Omit<UserCategory, 'id'>,
    existingId?: string
  ): Promise<{ error?: string; saved?: UserCategory }> => {
    try {
      const res = await saveCustomCategoryApi(draft, existingId);
      applyBootstrap(res.bootstrap, false);
      return { saved: res.category };
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Unable to save category.' };
    }
  };

  const handleArchiveCustomCategory = (categoryId: string) => {
    void archiveCustomCategoryApi(categoryId)
      .then((b) => applyBootstrap(b, false))
      .catch(reportError);
  };

  const handleSaveTransaction = (draft: Omit<Transaction, 'id'>, existingId?: string) => {
    if (existingId) {
      void updateTransactionApi(existingId, draft)
        .then((b) => {
          applyBootstrap(b, true);
          syncPeriodsToDate(draft.occurredOn, draft.monthKey);
        })
        .catch(reportError);
      return;
    }

    void createTransactionApi(draft)
      .then((res) => {
        applyBootstrap(res.bootstrap, true);
        syncPeriodsToDate(draft.occurredOn, draft.monthKey);
      })
      .catch(reportError);
  };

  const handleDeleteTransaction = (txId: string) => {
    const target = transactions.find((t) => t.id === txId);
    if (!target) return;
    setRecentlyDeletedTx(target);
    if (target.linkedGoalId && target.linkedContributionId) {
      const targetGoal = goals.find((g) => g.id === target.linkedGoalId);
      const targetContrib =
        targetGoal?.contributions.find((c) => c.id === target.linkedContributionId) ?? null;
      setRecentlyDeletedContrib(
        targetContrib ? { goalId: target.linkedGoalId, contribution: targetContrib } : null
      );
    } else {
      setRecentlyDeletedContrib(null);
    }

    void deleteTransactionApi(txId)
      .then((b) => applyBootstrap(b, false))
      .catch(reportError);
  };

  useEffect(() => {
    if (!recentlyDeletedTx) return;
    const timer = window.setTimeout(() => {
      setRecentlyDeletedTx(null);
      setRecentlyDeletedContrib(null);
    }, 5000);
    return () => window.clearTimeout(timer);
  }, [recentlyDeletedTx]);

  const handleUndoDelete = () => {
    if (!recentlyDeletedTx) return;
    const txToRestore = recentlyDeletedTx;
    const contribToRestore = recentlyDeletedContrib?.contribution ?? null;
    setRecentlyDeletedTx(null);
    setRecentlyDeletedContrib(null);

    void restoreTransactionApi({ transaction: txToRestore, contribution: contribToRestore })
      .then((b) => applyBootstrap(b, false))
      .catch(reportError);
  };

  const handleRequestToggleVisibility = (tx: Transaction) => {
    if (!currentUser || tx.payerId !== currentUser.id) return;
    if (tx.visibility === 'personal') {
      setPendingShareTx(tx);
      return;
    }
    void updateTransactionVisibilityApi(tx.id, 'personal')
      .then((b) => applyBootstrap(b, false))
      .catch(reportError);
  };

  const handleConfirmShare = (txId: string, householdId: string) => {
    setPendingShareTx(null);
    void updateTransactionVisibilityApi(txId, 'shared', householdId)
      .then((b) => applyBootstrap(b, false))
      .catch(reportError);
  };

  const handleSendInvite = async (
    householdId: string,
    email: string,
    role: 'member' | 'owner'
  ): Promise<{ error?: string | null; invitationId?: string }> => {
    try {
      const res = await sendInviteApi(householdId, email, role);
      applyBootstrap(res.bootstrap, false);
      return { error: null, invitationId: res.invitationId };
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Unable to send invitation.' };
    }
  };

  const handleAcceptInvite = (invitationId: string) => {
    void acceptInviteApi(invitationId)
      .then((b) => applyBootstrap(b, false))
      .catch(reportError);
  };

  const handleDeclineInvite = (invitationId: string) => {
    void declineInviteApi(invitationId)
      .then((b) => applyBootstrap(b, false))
      .catch(reportError);
  };

  const handleRevokeInvite = (invitationId: string) => {
    void revokeInviteApi(invitationId)
      .then((b) => applyBootstrap(b, false))
      .catch(reportError);
  };

  const handleRemoveMember = (householdId: string, memberId: string) => {
    void removeOrLeaveMemberApi(householdId, memberId)
      .then((b) => applyBootstrap(b, false))
      .catch(reportError);
  };

  const handleAddBudgetCategory = (
    category: string,
    limitAmount: number,
    alertThresholds?: number[],
    options?: { scope?: SpaceKind; householdId?: string }
  ) => {
    const resolvedScope = options?.scope ?? space;
    const resolvedHouseholdId =
      resolvedScope === 'household'
        ? options?.householdId ?? activeHousehold?.id ?? memberHouseholds[0]?.id
        : undefined;
    if (resolvedScope === 'household' && !resolvedHouseholdId) return;

    void createBudgetApi({
      category,
      limitAmount,
      alertThresholds:
        alertThresholds && alertThresholds.length > 0 ? alertThresholds : [80, 90, 100],
      scope: resolvedScope,
      householdId: resolvedHouseholdId,
      monthKey: budgetsMonth,
    })
      .then((b) => applyBootstrap(b, true))
      .catch(reportError);
  };

  const handleUpdateBudgetPlan = (
    budgetId: string,
    updates: {
      category: string;
      limitAmount: number;
      alertThresholds: number[];
      scope: SpaceKind;
      householdId?: string;
    }
  ) => {
    const targetHouseholdId =
      updates.scope === 'household'
        ? updates.householdId ?? activeHousehold?.id ?? memberHouseholds[0]?.id
        : undefined;
    if (updates.scope === 'household' && !targetHouseholdId) return;

    void updateBudgetApi(budgetId, {
      ...updates,
      householdId: targetHouseholdId,
      monthKey: budgetsMonth,
    })
      .then((b) => applyBootstrap(b, true))
      .catch(reportError);
  };

  const handleDeleteBudgetCategory = (budgetId: string) => {
    void deleteBudgetApi(budgetId)
      .then((b) => applyBootstrap(b, false))
      .catch(reportError);
  };

  const handleUpdateGoal = (
    goalId: string,
    updates: {
      title: string;
      targetAmount: number;
      targetDate?: string;
      scope?: SpaceKind;
      householdId?: string;
    }
  ) => {
    void updateGoalApi(goalId, updates)
      .then((b) => applyBootstrap(b, true))
      .catch(reportError);
  };

  const handleDeleteGoal = (goalId: string) => {
    void deleteGoalApi(goalId)
      .then((b) => applyBootstrap(b, false))
      .catch(reportError);
  };

  const handleAddGoal = (draft: Omit<SavingsGoal, 'id'>) => {
    void createGoalApi(draft)
      .then((res) => applyBootstrap(res.bootstrap, true))
      .catch(reportError);
  };

  const handleCreateQuickGoal = async (draft: {
    title: string;
    targetAmount: number;
    targetDate?: string;
    scope: SpaceKind;
    householdId?: string;
  }): Promise<SavingsGoal | null> => {
    if (!currentUser) return null;
    const resolvedHouseholdId =
      draft.scope === 'household'
        ? draft.householdId ?? activeHousehold?.id ?? memberHouseholds[0]?.id
        : undefined;
    const resolvedScope: SpaceKind = resolvedHouseholdId ? draft.scope : 'personal';

    try {
      const res = await createGoalApi({
        householdId: resolvedHouseholdId,
        ownerId: currentUser.id,
        scope: resolvedScope,
        title: draft.title,
        targetAmount: draft.targetAmount,
        timeframe: 'target_date',
        targetDate: draft.targetDate,
        contributions: [],
      });
      applyBootstrap(res.bootstrap, true);
      return res.goal;
    } catch (err) {
      reportError(err);
      return null;
    }
  };

  const scopedTransactions = useMemo(() => {
    if (!currentUser) return [];
    return getScopedTransactions({
      transactions,
      space,
      householdId: activeHousehold?.id,
      currentUserId: currentUser.id,
    });
  }, [transactions, space, activeHousehold?.id, currentUser]);

  const availableYears = useMemo(
    () =>
      Array.from(new Set(scopedTransactions.map((tx) => tx.occurredOn.slice(0, 4)))).sort((a, b) =>
        b.localeCompare(a)
      ),
    [scopedTransactions]
  );

  const scopedGoals = useMemo(() => {
    if (!currentUser) return [];
    return goals.filter((g) => {
      if (space === 'personal') return g.ownerId === currentUser.id;
      return g.scope === 'household' && g.householdId === activeHousehold?.id;
    });
  }, [goals, space, currentUser, activeHousehold?.id]);

  const overviewMonthlyMetrics = useMemo(() => {
    if (!currentUser) {
      return {
        income: 0,
        incomeContributorCount: 0,
        spent: 0,
        savingsThisPeriod: 0,
        availableToPlan: 0,
        totalBudgetLimit: 0,
        budgetRemaining: 0,
        savingsRecordedThisScope: 0,
        savingsTargetTotal: 0,
        savingsProgressPct: 0,
        categoryBudgets: [],
      };
    }
    return computeScopeMetrics({
      transactions,
      budgetPlans,
      goals,
      space,
      householdId: activeHousehold?.id,
      monthKey: overviewPeriod.monthKey,
      currentUserId: currentUser.id,
    });
  }, [transactions, budgetPlans, goals, space, activeHousehold?.id, overviewPeriod.monthKey, currentUser]);

  const overviewTransactions = useMemo(() => {
    if (!currentUser) return [];
    return getTransactionsForPeriodSelection({
      transactions,
      space,
      householdId: activeHousehold?.id,
      periodSelection: overviewPeriod,
      currentUserId: currentUser.id,
    });
  }, [transactions, space, activeHousehold?.id, overviewPeriod, currentUser]);

  const overviewSummary = useMemo(() => {
    const incTx = overviewTransactions.filter((t) => t.kind === 'income');
    const expTx = overviewTransactions.filter((t) => t.kind === 'expense');
    const income = incTx.reduce((s, t) => s + t.amount, 0);
    const spent = expTx.reduce((s, t) => s + t.amount, 0);
    const contributors = new Set(incTx.map((t) => t.payerId)).size;
    const pie = buildMoneyOutAndSetAsidePieSlices(overviewTransactions, scopedGoals, income, {
      customCategories,
      isDark,
    });

    return {
      income,
      incomeContributors: contributors,
      spent,
      pieSlices: pie.slices,
      pieTotal: pie.totalOutAndSetAside,
    };
  }, [overviewTransactions, scopedGoals, customCategories, isDark]);

  const budgetsMetrics = useMemo(() => {
    if (!currentUser) return overviewMonthlyMetrics;
    return computeScopeMetrics({
      transactions,
      budgetPlans,
      goals,
      space,
      householdId: activeHousehold?.id,
      monthKey: budgetsMonth,
      currentUserId: currentUser.id,
    });
  }, [transactions, budgetPlans, goals, space, activeHousehold?.id, budgetsMonth, currentUser, overviewMonthlyMetrics]);

  const scopedNotifications = useMemo(
    () =>
      notifications.filter((n) => {
        if (n.scope !== space) return false;
        if (space === 'household') return n.householdId === activeHousehold?.id;
        return true;
      }),
    [notifications, space, activeHousehold?.id]
  );

  const inviteTargetHousehold = useMemo(
    () =>
      inviteHouseholdId
        ? memberHouseholds.find((h) => h.id === inviteHouseholdId) ?? activeHousehold
        : null,
    [inviteHouseholdId, memberHouseholds, activeHousehold]
  );

  const inviteTargetInvitations = useMemo(
    () =>
      inviteTargetHousehold
        ? invitations.filter(
            (i) => i.householdId === inviteTargetHousehold.id && i.status === 'pending'
          )
        : [],
    [inviteTargetHousehold, invitations]
  );

  const pendingIncomingInvitations = useMemo(
    () =>
      currentUser
        ? invitations.filter(
            (i) =>
              i.status === 'pending' && i.email.toLowerCase() === currentUser.email.toLowerCase()
          )
        : [],
    [invitations, currentUser]
  );

  const openCreateGroupModal = () => {
    setHouseholdActionOpen(true);
    void fetchBootstrap()
      .then((b) => applyBootstrap(b, false))
      .catch(() => {});
  };

  const openInviteModalForGroup = (householdId: string) => {
    setInviteHouseholdId(householdId);
    void fetchBootstrap()
      .then((b) => applyBootstrap(b, false))
      .catch(() => {});
  };

  if (authLoading) {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'grid',
          placeItems: 'center',
          background: 'var(--bg-canvas)',
          color: 'var(--text-secondary)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 14, fontWeight: 600 }}>
          <div
            style={{
              width: 30,
              height: 30,
              borderRadius: 9,
              background: 'var(--accent-forest-fill)',
              color: '#FFFFFF',
              display: 'grid',
              placeItems: 'center',
            }}
          >
            <Home size={16} />
          </div>
          <span>Loading Nestwise workspace...</span>
        </div>
      </div>
    );
  }

  if (serviceError && !currentUser) {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'grid',
          placeItems: 'center',
          padding: 24,
          background: 'var(--bg-canvas)',
        }}
      >
        <div
          role="alert"
          style={{
            maxWidth: 460,
            width: '100%',
            padding: '28px 26px',
            borderRadius: 16,
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-subtle)',
            boxShadow: 'var(--shadow-popover)',
            display: 'flex',
            flexDirection: 'column',
            gap: 14,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: 10,
                background: 'var(--accent-terracotta-soft)',
                color: 'var(--accent-terracotta)',
                display: 'grid',
                placeItems: 'center',
                flexShrink: 0,
              }}
            >
              <AlertCircle size={18} />
            </div>
            <div>
              <h1 style={{ fontSize: 17, fontWeight: 700, color: 'var(--text-primary)' }}>
                Workspace temporarily unavailable
              </h1>
              <p style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 2 }}>
                Connection issue detected
              </p>
            </div>
          </div>

          <p style={{ fontSize: 13.5, lineHeight: 1.55, color: 'var(--text-secondary)' }}>
            {serviceError}
          </p>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 4 }}>
            <button
              type="button"
              onClick={() => void retryBootstrapConnection()}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 7,
                padding: '9px 15px',
                borderRadius: 9,
                background: 'var(--accent-forest-fill)',
                color: 'var(--text-on-accent)',
                fontSize: 13,
                fontWeight: 600,
              }}
            >
              <RefreshCw size={14} />
              <span>Retry connection</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setServiceError(null);
              }}
              style={{
                padding: '9px 14px',
                borderRadius: 9,
                border: '1px solid var(--border-subtle)',
                background: 'var(--bg-field)',
                color: 'var(--text-secondary)',
                fontSize: 13,
                fontWeight: 600,
              }}
            >
              Go to sign in
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <AuthScreen
        key={invitePreview?.id ?? 'default-auth'}
        invitePreview={invitePreview}
        inviteNotice={inviteNotice}
        onAuthenticated={(bootstrap) => {
          setServiceError(null);
          applyBootstrap(bootstrap, false);
          setSpace('personal');
          setActivePage('overview');
        }}
      />
    );
  }

  return (
    <div className={styles.shell}>
      <Sidebar
        space={space}
        onSelectSpace={handleSelectSpace}
        households={memberHouseholds}
        activeHousehold={activeHousehold}
        onOpenCreateGroup={openCreateGroupModal}
        activePage={activePage}
        onSelectPage={(page) => {
          if (page === 'transactions') {
            setTxKindFilter('all');
          }
          setActivePage(page);
        }}
        currentUser={currentUser}
        currency={activeCurrency}
        onOpenInviteModal={openInviteModalForGroup}
        onOpenSettings={() => setSettingsOpen(true)}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
      />

      <div className={styles.mainColumn}>
        <TopBar
          space={space}
          householdName={activeHousehold?.name}
          activePage={activePage}
          language={currentUser.language}
          notifications={scopedNotifications}
          onMarkAllRead={() => {
            void markNotificationsReadApi(space, activeHousehold?.id)
              .then((b) => applyBootstrap(b, false))
              .catch(reportError);
          }}
          onOpenAddTransaction={() => {
            setEditingTx(null);
            setTxInitialKind('expense');
            setTxInitialGoalId(undefined);
            setTxModalOpen(true);
          }}
          onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
        />

        <main className={styles.content}>
          {pendingIncomingInvitations.map((inv) => (
            <div
              key={inv.id}
              role="region"
              aria-label="Group invitation"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                flexWrap: 'wrap',
                padding: '11px 15px',
                marginBottom: 14,
                borderRadius: 11,
                border: '1px solid var(--accent-forest-border)',
                background: 'var(--bg-surface)',
                boxShadow: 'var(--shadow-card)',
                fontSize: '0.86rem',
              }}
            >
              <div>
                <strong style={{ color: 'var(--text-primary)' }}>
                  Group invitation: {inv.householdName ?? 'Shared group'}
                </strong>
                <span style={{ color: 'var(--text-secondary)', marginLeft: 8 }}>
                  Invited as {inv.role} · {inv.sentAtLabel}
                </span>
              </div>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <button
                  type="button"
                  onClick={() => handleDeclineInvite(inv.id)}
                  style={{
                    border: '1px solid var(--border-subtle)',
                    background: 'var(--bg-field)',
                    color: 'var(--text-secondary)',
                    borderRadius: 8,
                    padding: '5px 12px',
                    fontSize: '0.8rem',
                    fontWeight: 600,
                  }}
                >
                  Decline
                </button>
                <button
                  type="button"
                  onClick={() => handleAcceptInvite(inv.id)}
                  style={{
                    background: 'var(--accent-forest-fill)',
                    color: 'var(--text-on-accent)',
                    borderRadius: 8,
                    padding: '5px 12px',
                    fontSize: '0.8rem',
                    fontWeight: 600,
                  }}
                >
                  Accept &amp; join
                </button>
              </div>
            </div>
          ))}

          {(actionError || inviteMismatchMessage) && (
            <div
              role="alert"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                padding: '10px 14px',
                marginBottom: 14,
                borderRadius: 10,
                border: '1px solid var(--accent-terracotta-border)',
                background: 'var(--accent-terracotta-soft)',
                fontSize: '0.84rem',
                color: 'var(--accent-terracotta)',
              }}
            >
              <span>{actionError ?? inviteMismatchMessage}</span>
              <button
                type="button"
                onClick={() => {
                  setActionError(null);
                  setInvitePreview(null);
                }}
                style={{
                  border: '1px solid var(--accent-terracotta-border)',
                  background: 'var(--bg-surface)',
                  color: 'var(--text-primary)',
                  borderRadius: 7,
                  padding: '4px 10px',
                  fontSize: '0.78rem',
                  fontWeight: 600,
                }}
              >
                Dismiss
              </button>
            </div>
          )}

          {reminderToast && (
            <div
              role="status"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '12px',
                padding: '10px 14px',
                marginBottom: '14px',
                borderRadius: '10px',
                border: '1px solid var(--accent-forest-border)',
                background: 'var(--accent-forest-soft)',
                fontSize: '0.84rem',
                color: 'var(--text-primary)',
              }}
            >
              <div>
                <strong>{reminderToast.title}</strong> — {reminderToast.detail}
              </div>
              <button
                type="button"
                onClick={() => setReminderToast(null)}
                style={{
                  border: '1px solid var(--border-strong)',
                  background: 'var(--bg-surface)',
                  color: 'var(--text-primary)',
                  borderRadius: '7px',
                  padding: '4px 10px',
                  fontSize: '0.78rem',
                  cursor: 'pointer',
                  flexShrink: 0,
                }}
              >
                Dismiss
              </button>
            </div>
          )}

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
              isDark={isDark}
              periodIncome={overviewSummary.income}
              periodIncomeContributors={overviewSummary.incomeContributors}
              periodSpent={overviewSummary.spent}
              periodPieSlices={overviewSummary.pieSlices}
              periodPieTotal={overviewSummary.pieTotal}
              metrics={overviewMonthlyMetrics}
              periodTransactions={overviewTransactions}
              scopedTransactions={scopedTransactions}
              savingsGoals={scopedGoals}
              widgets={overviewWidgets}
              onOpenCustomize={() => setCustomizeOpen(true)}
              onResetWidgets={handleResetWidgets}
              onNavigate={(page) => {
                if (page === 'transactions') {
                  setTxKindFilter('all');
                }
                setActivePage(page);
              }}
              onOpenAllExpenses={() => {
                setTxKindFilter('expense');
                setActivePage('transactions');
              }}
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
              goals={scopedGoals}
              customCategories={customCategories}
              isDark={isDark}
              dateRange={txDateRange}
              onChangeDateRange={setTxDateRange}
              kindFilter={txKindFilter}
              onChangeKindFilter={setTxKindFilter}
              currency={activeCurrency}
              country={activeCountry}
              language={currentUser.language}
              currentUserId={currentUser.id}
              recentlyDeletedTx={recentlyDeletedTx}
              onUndoDelete={handleUndoDelete}
              onEditTransaction={(tx) => {
                setEditingTx(tx);
                setTxModalOpen(true);
              }}
              onDeleteTransaction={handleDeleteTransaction}
              onRequestToggleVisibility={handleRequestToggleVisibility}
              onBackToOverview={() => setActivePage('overview')}
            />
          )}

          {activePage === 'budgets' && (
            <BudgetsPage
              space={space}
              householdName={activeHousehold?.name}
              households={memberHouseholds}
              activeHousehold={activeHousehold}
              selectedMonth={budgetsMonth}
              onChangeMonth={setBudgetsMonth}
              currency={activeCurrency}
              language={currentUser.language}
              currentUser={currentUser}
              customCategories={customCategories}
              isDark={isDark}
              metrics={budgetsMetrics}
              budgetPlans={budgetPlans}
              onUpdateBudgetPlan={handleUpdateBudgetPlan}
              onAddBudgetCategory={handleAddBudgetCategory}
              onDeleteBudgetCategory={handleDeleteBudgetCategory}
            />
          )}

          {activePage === 'goals' && (
            <GoalsPage
              space={space}
              householdName={activeHousehold?.name}
              households={memberHouseholds}
              activeHousehold={activeHousehold}
              currency={activeCurrency}
              country={activeCountry}
              language={currentUser.language}
              currentUser={currentUser}
              goals={scopedGoals}
              onOpenAddSavings={(goalId) => {
                setEditingTx(null);
                setTxInitialKind('goal_contribution');
                setTxInitialGoalId(goalId);
                setTxModalOpen(true);
              }}
              onOpenNewGoal={() => setNewGoalOpen(true)}
              onUpdateGoal={handleUpdateGoal}
              onDeleteGoal={handleDeleteGoal}
            />
          )}

          {activePage === 'reports' && (
            <ReportsPage
              space={space}
              householdName={activeHousehold?.name}
              householdId={activeHousehold?.id}
              currentUserId={currentUser.id}
              periodSelection={reportsPeriod}
              onChangePeriodSelection={setReportsPeriod}
              availableYears={availableYears}
              activePeriodLabel={reportsPeriodLabel}
              currency={activeCurrency}
              language={currentUser.language}
              customCategories={customCategories}
              isDark={isDark}
              goals={scopedGoals}
              households={memberHouseholds}
              budgetPlans={budgetPlans}
              scopedTransactions={scopedTransactions}
            />
          )}
        </main>
      </div>

      {txModalOpen && (
        <TransactionModal
          key={editingTx?.id ?? `${txInitialKind}-${txInitialGoalId ?? 'new'}`}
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
          initialKind={txInitialKind}
          initialGoalId={txInitialGoalId}
          customCategories={customCategories}
          isDark={isDark}
          scopedGoals={scopedGoals}
          onCreateQuickGoal={handleCreateQuickGoal}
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

      {customizeOpen && (
        <CustomizeOverviewModal
          open={customizeOpen}
          onClose={() => setCustomizeOpen(false)}
          widgets={overviewWidgets}
          onToggleWidget={handleToggleWidget}
          onMoveWidget={handleMoveWidget}
          onResetWidgets={handleResetWidgets}
        />
      )}

      {householdActionOpen && (
        <HouseholdActionModal
          open={householdActionOpen}
          onClose={() => setHouseholdActionOpen(false)}
          currentUser={currentUser}
          onCreate={handleCreateHousehold}
        />
      )}

      {inviteHouseholdId && inviteTargetHousehold && (
        <InviteMemberModal
          key={inviteTargetHousehold.id}
          open
          onClose={() => setInviteHouseholdId(null)}
          household={inviteTargetHousehold}
          currentUser={currentUser}
          knownAccounts={knownAccounts}
          invitations={inviteTargetInvitations}
          onSendInvite={handleSendInvite}
          onAcceptInvite={handleAcceptInvite}
          onRevokeInvite={handleRevokeInvite}
          onRemoveMember={handleRemoveMember}
        />
      )}

      {newGoalOpen && (
        <NewGoalModal
          key="new-goal"
          open={newGoalOpen}
          onClose={() => setNewGoalOpen(false)}
          space={space}
          households={memberHouseholds}
          activeHousehold={activeHousehold}
          currentUser={currentUser}
          currency={activeCurrency}
          onAddGoal={handleAddGoal}
        />
      )}

      {settingsOpen && (
        <SettingsModal
          key={`${currentUser.id}-${space}-${activeHousehold?.id ?? 'personal'}`}
          open={settingsOpen}
          onClose={() => setSettingsOpen(false)}
          space={space}
          activeHousehold={activeHousehold}
          currentUser={currentUser}
          themePreference={themePreference}
          personalCurrency={personalCurrency}
          onChangeTheme={handleChangeTheme}
          onSaveAccountSettings={handleSaveAccountSettings}
          onLogout={() => {
            setSettingsOpen(false);
            void logoutAccount().finally(() => {
              setCurrentUser(null);
            });
          }}
          onRenameGroup={handleRenameGroup}
          onOpenInviteForGroup={openInviteModalForGroup}
          onRemoveGroupMember={handleRemoveMember}
          onLeaveGroup={handleLeaveGroup}
          onDeleteGroup={handleDeleteGroup}
        />
      )}
    </div>
  );
}

export default App;
