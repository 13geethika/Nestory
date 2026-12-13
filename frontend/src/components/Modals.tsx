import { useState } from 'react';
import {
  Archive,
  ArrowDown,
  ArrowUp,
  Bell,
  Check,
  Copy,
  Info,
  Lock,
  Pencil,
  PiggyBank,
  Plus,
  RotateCcw,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  adaptColorForTheme,
  BUILTIN_EXPENSE_CATEGORIES,
  BUILTIN_INCOME_CATEGORIES,
  CATEGORY_COLOR_SWATCHES,
  CATEGORY_ICON_OPTIONS,
  getIconComponent,
  GOAL_CONTRIBUTION_CATEGORY_NAME,
} from '../lib/categoryRegistry';
import {
  formatMoney,
  getCurrencyPrefix,
  getTodayLocalIso,
  roundCurrencyAmount,
} from '../lib/currency';
import { computeGoalProgressForPeriod } from '../lib/financeSelectors';
import { formatShortMonthYear, getMonthOptions } from '../lib/periodUtils';
import type {
  BudgetCategory,
  BudgetPlan,
  CategoryIconId,
  CountryCode,
  CurrencyCode,
  Household,
  Invitation,
  Member,
  MonthKey,
  OverviewWidgetConfig,
  OverviewWidgetId,
  PaymentMethod,
  RecurringSchedule,
  SavingsGoal,
  SpaceKind,
  Transaction,
  TransactionKind,
  UserCategory,
  Visibility,
} from '../types/finance';
import shared from './SharedStyles.module.css';
import styles from './Modals.module.css';

const PAYMENT_METHODS: PaymentMethod[] = [
  'Debit or credit card',
  'Interac e-Transfer',
  'UPI',
  'Bank transfer',
  'Cash',
  'Other',
];

function inferMonthKey(isoDate: string, fallback: MonthKey): MonthKey {
  if (/^\d{4}-\d{2}/.test(isoDate)) {
    return isoDate.slice(0, 7);
  }
  return fallback;
}

interface TransactionModalProps {
  open: boolean;
  onClose: () => void;
  space: SpaceKind;
  households: Household[];
  activeHousehold: Household | null;
  currentUser: Member;
  currency: CurrencyCode;
  selectedMonth: MonthKey;
  editingTx: Transaction | null;
  initialKind?: TransactionKind;
  initialGoalId?: string;
  customCategories: UserCategory[];
  isDark?: boolean;
  scopedGoals: SavingsGoal[];
  onCreateQuickGoal?: (draft: {
    title: string;
    targetAmount: number;
    targetDate?: string;
    scope: SpaceKind;
    householdId?: string;
  }) => Promise<SavingsGoal | null>;
  onSaveCustomCategory: (
    draft: Omit<UserCategory, 'id'>,
    existingId?: string
  ) => Promise<{ error?: string; saved?: UserCategory }>;
  onArchiveCustomCategory: (categoryId: string) => void;
  onSave: (tx: Omit<Transaction, 'id'>, existingId?: string) => void;
}

export function TransactionModal({
  open,
  onClose,
  space,
  households,
  activeHousehold,
  currentUser,
  currency,
  selectedMonth,
  editingTx,
  initialKind,
  initialGoalId,
  customCategories,
  isDark = false,
  scopedGoals,
  onCreateQuickGoal,
  onSaveCustomCategory,
  onArchiveCustomCategory,
  onSave,
}: TransactionModalProps) {
  const defaultDate = getTodayLocalIso();

  const defaultVisibility: Visibility =
    editingTx?.visibility ?? (space === 'household' && activeHousehold ? 'shared' : 'personal');

  const resolvedInitialKind: TransactionKind = editingTx?.kind ?? initialKind ?? 'expense';

  const [title, setTitle] = useState(editingTx?.title ?? '');
  const [amount, setAmount] = useState(editingTx ? String(editingTx.amount) : '');
  const [kind, setKind] = useState<TransactionKind>(resolvedInitialKind);
  const [category, setCategory] = useState(editingTx ? editingTx.category : 'Groceries');
  const [linkedGoalId, setLinkedGoalId] = useState(
    editingTx?.linkedGoalId ?? initialGoalId ?? scopedGoals[0]?.id ?? ''
  );
  const [occurredOn, setOccurredOn] = useState(editingTx?.occurredOn ?? defaultDate);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    editingTx?.paymentMethod ?? (currency === 'INR' ? 'UPI' : 'Debit or credit card')
  );
  const [recurring, setRecurring] = useState<RecurringSchedule>(editingTx?.recurring ?? 'none');
  // New transactions are Personal by default when opened in Personal space
  const [visibility, setVisibility] = useState<Visibility>(defaultVisibility);
  const [targetHouseholdId, setTargetHouseholdId] = useState(
    editingTx?.householdId ?? activeHousehold?.id ?? households[0]?.id ?? ''
  );
  const [note, setNote] = useState(editingTx?.note ?? '');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Quick inline "Create a goal" inside Goals tab
  const [quickGoalOpen, setQuickGoalOpen] = useState(scopedGoals.length === 0);
  const [quickGoalName, setQuickGoalName] = useState('');
  const [quickGoalTarget, setQuickGoalTarget] = useState('');
  const [quickGoalDate, setQuickGoalDate] = useState('');
  const [quickGoalScope, setQuickGoalScope] = useState<SpaceKind>(space);
  const [quickGoalHouseholdId, setQuickGoalHouseholdId] = useState(
    activeHousehold?.id ?? households[0]?.id ?? ''
  );
  const [quickGoalError, setQuickGoalError] = useState<string | null>(null);

  // Custom category inline form state
  const [catFormOpen, setCatFormOpen] = useState(false);
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [catNameInput, setCatNameInput] = useState('');
  const [catIconInput, setCatIconInput] = useState<CategoryIconId>('wallet');
  const [catColorInput, setCatColorInput] = useState<string>('#356E8E');
  const [catError, setCatError] = useState<string | null>(null);

  if (!open) return null;

  const targetHousehold = households.find((h) => h.id === targetHouseholdId) ?? households[0];
  const hasHousehold = households.length > 0;

  const activeKind: 'expense' | 'income' = kind === 'income' ? 'income' : 'expense';
  const builtinList =
    kind === 'income' ? BUILTIN_INCOME_CATEGORIES : BUILTIN_EXPENSE_CATEGORIES;
  const userCustomForKind = customCategories.filter(
    (c) =>
      c.ownerId === currentUser.id &&
      c.kind === activeKind &&
      (!c.archived || (editingTx && c.name === editingTx.category))
  );

  const openAddCategoryForm = () => {
    setEditingCatId(null);
    setCatNameInput('');
    setCatIconInput('shopping');
    setCatColorInput(CATEGORY_COLOR_SWATCHES[1].hex);
    setCatError(null);
    setCatFormOpen(true);
  };

  const openEditCategoryForm = (cat: UserCategory) => {
    setEditingCatId(cat.id);
    setCatNameInput(cat.name);
    setCatIconInput(cat.icon);
    setCatColorInput(cat.color);
    setCatError(null);
    setCatFormOpen(true);
  };

  const handleSaveCategoryForm = async () => {
    const trimmed = catNameInput.trim();
    if (!trimmed) {
      setCatError('Enter a category name.');
      return;
    }
    const result = await onSaveCustomCategory(
      {
        ownerId: currentUser.id,
        name: trimmed,
        kind: activeKind,
        icon: catIconInput,
        color: catColorInput,
        archived: false,
      },
      editingCatId ?? undefined
    );
    if (result.error) {
      setCatError(result.error);
      return;
    }
    if (result.saved) {
      setCategory(result.saved.name);
    }
    setCatFormOpen(false);
    setEditingCatId(null);
    setCatError(null);
  };

  const handleCreateInlineGoal = async () => {
    const trimmed = quickGoalName.trim();
    const targetNum = Number(quickGoalTarget);
    if (!trimmed) {
      setQuickGoalError('Enter a goal name.');
      return;
    }
    if (!targetNum || targetNum <= 0) {
      setQuickGoalError('Enter a target amount greater than 0.');
      return;
    }
    if (onCreateQuickGoal) {
      const targetQuickHh =
        households.find((h) => h.id === quickGoalHouseholdId)?.id ?? households[0]?.id;
      if (quickGoalScope === 'household' && !targetQuickHh) {
        setQuickGoalError('Join or create a household first to share a goal.');
        return;
      }
      const created = await onCreateQuickGoal({
        title: trimmed,
        targetAmount: roundCurrencyAmount(targetNum),
        targetDate: quickGoalDate.trim() || undefined,
        scope: quickGoalScope,
        householdId: quickGoalScope === 'household' ? targetQuickHh : undefined,
      });
      if (!created) {
        setQuickGoalError('Unable to create goal. Please try again.');
        return;
      }
      setLinkedGoalId(created.id);
      setQuickGoalOpen(false);
      setQuickGoalName('');
      setQuickGoalTarget('');
      setQuickGoalDate('');
      setQuickGoalError(null);
      setError(null);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    const num = Number(amount);

    if (!num || num <= 0) {
      setError('Please enter an amount greater than 0.');
      return;
    }

    if (kind === 'goal_contribution') {
      const selectedGoal = scopedGoals.find((g) => g.id === linkedGoalId);
      if (!selectedGoal) {
        setError('Please select or create a goal.');
        return;
      }
      const goalIsShared = selectedGoal.scope === 'household' && Boolean(selectedGoal.householdId);
      const savingsVisibility: Visibility = goalIsShared ? 'shared' : 'personal';
      setSubmitting(true);
      onSave(
        {
          householdId: goalIsShared ? selectedGoal.householdId : undefined,
          monthKey: inferMonthKey(occurredOn, selectedMonth),
          occurredOn,
          title: selectedGoal.title,
          category: GOAL_CONTRIBUTION_CATEGORY_NAME,
          kind: 'goal_contribution',
          visibility: savingsVisibility,
          payerId: editingTx ? editingTx.payerId : currentUser.id,
          payerName: editingTx ? editingTx.payerName : currentUser.firstName,
          amount: roundCurrencyAmount(num),
          paymentMethod: currency === 'INR' ? 'UPI' : 'Bank transfer',
          recurring: 'none',
          note: note.trim() || undefined,
          linkedGoalId: selectedGoal.id,
          linkedContributionId: editingTx?.linkedContributionId,
        },
        editingTx?.id
      );
      setSubmitting(false);
      onClose();
      return;
    }

    const resolvedTitle = title.trim();
    if (!resolvedTitle) {
      setError('Please enter a title or description.');
      return;
    }
    if (visibility === 'shared' && !targetHousehold) {
      setError('Create or join a household before sharing a transaction.');
      return;
    }

    setSubmitting(true);
    onSave(
      {
        householdId: visibility === 'shared' ? targetHousehold?.id : undefined,
        monthKey: inferMonthKey(occurredOn, selectedMonth),
        occurredOn,
        title: resolvedTitle,
        category,
        kind,
        visibility,
        payerId: editingTx ? editingTx.payerId : currentUser.id,
        payerName: editingTx ? editingTx.payerName : currentUser.firstName,
        amount: roundCurrencyAmount(num),
        paymentMethod,
        recurring,
        note: note.trim() || undefined,
      },
      editingTx?.id
    );
    setSubmitting(false);
    onClose();
  };

  return (
    <div className={styles.overlay} role="dialog" aria-modal="true" aria-label="Transaction form">
      <div className={styles.dialog}>
        <div className={styles.header}>
          <div>
            <h2 className={styles.title}>
              {editingTx ? 'Edit transaction' : 'Add transaction'}
            </h2>
            <p className={styles.subtitle}>
              Record an expense, income, or money set aside for a goal.
            </p>
          </div>
          <button type="button" className={styles.closeBtn} onClick={onClose} aria-label="Close">
            <X size={17} />
          </button>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            gap: 4,
            background: 'var(--bg-segmented)',
            padding: 4,
            borderRadius: 10,
            border: '1px solid var(--border-subtle)',
          }}
        >
          <button
            type="button"
            onClick={() => {
              setKind('expense');
              setCategory('Groceries');
              setCatFormOpen(false);
              setError(null);
            }}
            style={{
              padding: '7px 8px',
              borderRadius: 7.5,
              fontSize: 12.5,
              fontWeight: 600,
              background: kind === 'expense' ? 'var(--bg-surface)' : 'transparent',
              color: kind === 'expense' ? 'var(--accent-terracotta)' : 'var(--text-secondary)',
              boxShadow: kind === 'expense' ? 'var(--shadow-card)' : 'none',
            }}
          >
            Expense
          </button>
          <button
            type="button"
            onClick={() => {
              setKind('income');
              setCategory('Salary');
              setCatFormOpen(false);
              setError(null);
            }}
            style={{
              padding: '7px 8px',
              borderRadius: 7.5,
              fontSize: 12.5,
              fontWeight: 600,
              background: kind === 'income' ? 'var(--bg-surface)' : 'transparent',
              color: kind === 'income' ? 'var(--accent-forest)' : 'var(--text-secondary)',
              boxShadow: kind === 'income' ? 'var(--shadow-card)' : 'none',
            }}
          >
            Income
          </button>
          <button
            type="button"
            onClick={() => {
              setKind('goal_contribution');
              setCategory(GOAL_CONTRIBUTION_CATEGORY_NAME);
              setCatFormOpen(false);
              setError(null);
              if (!linkedGoalId && scopedGoals[0]) {
                setLinkedGoalId(scopedGoals[0].id);
              }
            }}
            style={{
              padding: '7px 8px',
              borderRadius: 7.5,
              fontSize: 12.5,
              fontWeight: 600,
              background: kind === 'goal_contribution' ? 'var(--bg-surface)' : 'transparent',
              color: kind === 'goal_contribution' ? 'var(--accent-teal)' : 'var(--text-secondary)',
              boxShadow: kind === 'goal_contribution' ? 'var(--shadow-card)' : 'none',
            }}
          >
            Goals
          </button>
        </div>

        <form className={styles.form} onSubmit={handleSubmit}>
          {kind === 'goal_contribution' ? (
            <>
              <div className={styles.twoCol}>
                <div className={styles.field}>
                  <label className={styles.label} htmlFor="tx-amount">
                    1. Amount ({getCurrencyPrefix(currency)})
                  </label>
                  <input
                    id="tx-amount"
                    className={styles.input}
                    type="number"
                    min="0.01"
                    step="0.01"
                    inputMode="decimal"
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="0.00"
                  />
                </div>

                <div className={styles.field}>
                  <label className={styles.label} htmlFor="tx-date">
                    3. Date
                  </label>
                  <input
                    id="tx-date"
                    className={styles.input}
                    type="date"
                    required
                    value={occurredOn}
                    onChange={(e) => setOccurredOn(e.target.value)}
                  />
                </div>
              </div>

              <div className={styles.field}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                  }}
                >
                  <label className={styles.label} htmlFor="tx-goal">
                    2. Goal
                  </label>
                  {onCreateQuickGoal && (
                    <button
                      type="button"
                      onClick={() => setQuickGoalOpen((prev) => !prev)}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                        fontSize: 12,
                        fontWeight: 600,
                        color: 'var(--accent-forest)',
                        padding: '2px 7px',
                        borderRadius: 6,
                        background: 'var(--accent-forest-soft)',
                      }}
                    >
                      <Plus size={12} />
                      <span>{quickGoalOpen ? 'Cancel' : 'Create a goal'}</span>
                    </button>
                  )}
                </div>

                {scopedGoals.length > 0 ? (
                  <select
                    id="tx-goal"
                    className={styles.select}
                    value={linkedGoalId}
                    onChange={(e) => setLinkedGoalId(e.target.value)}
                  >
                    {scopedGoals.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.title}
                        {g.scope === 'household' ? ' (Shared)' : ''}
                      </option>
                    ))}
                  </select>
                ) : (
                  <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                    No goals yet. Create one below to set money aside.
                  </div>
                )}

                {quickGoalOpen && onCreateQuickGoal && (
                  <div
                    style={{
                      marginTop: 8,
                      padding: 12,
                      borderRadius: 10,
                      background: 'var(--bg-inset)',
                      border: '1px solid var(--border-strong)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 8,
                    }}
                  >
                    <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text-primary)' }}>
                      Create a goal
                    </div>
                    <input
                      className={styles.input}
                      type="text"
                      value={quickGoalName}
                      onChange={(e) => {
                        setQuickGoalName(e.target.value);
                        setQuickGoalError(null);
                      }}
                      placeholder="Goal name (e.g. Emergency fund, Japan trip, Laptop)"
                      aria-label="New goal name"
                    />
                    <div className={styles.twoCol}>
                      <input
                        className={styles.input}
                        type="number"
                        min="0.01"
                        step="0.01"
                        inputMode="decimal"
                        value={quickGoalTarget}
                        onChange={(e) => {
                          setQuickGoalTarget(e.target.value);
                          setQuickGoalError(null);
                        }}
                        placeholder={`Target (${getCurrencyPrefix(currency)})`}
                        aria-label="New goal target amount"
                      />
                      <input
                        className={styles.input}
                        type="date"
                        value={quickGoalDate}
                        onChange={(e) => setQuickGoalDate(e.target.value)}
                        aria-label="Optional target date"
                        title="Target date (optional)"
                      />
                    </div>
                    <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        onClick={() => setQuickGoalScope('personal')}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 5,
                          padding: '5px 9px',
                          borderRadius: 7,
                          fontSize: 12,
                          fontWeight: 600,
                          border:
                            quickGoalScope === 'personal'
                              ? '1px solid var(--accent-forest)'
                              : '1px solid var(--border-strong)',
                          background:
                            quickGoalScope === 'personal'
                              ? 'var(--accent-forest-soft)'
                              : 'var(--bg-surface)',
                          color:
                            quickGoalScope === 'personal'
                              ? 'var(--accent-forest)'
                              : 'var(--text-secondary)',
                        }}
                      >
                        <Lock size={12} />
                        <span>Private</span>
                      </button>
                      <button
                        type="button"
                        disabled={!hasHousehold}
                        onClick={() => hasHousehold && setQuickGoalScope('household')}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 5,
                          padding: '5px 9px',
                          borderRadius: 7,
                          fontSize: 12,
                          fontWeight: 600,
                          border:
                            quickGoalScope === 'household'
                              ? '1px solid var(--accent-ochre)'
                              : '1px solid var(--border-strong)',
                          background:
                            quickGoalScope === 'household'
                              ? 'var(--accent-ochre-soft)'
                              : 'var(--bg-surface)',
                          color:
                            quickGoalScope === 'household'
                              ? 'var(--accent-ochre-deep)'
                              : 'var(--text-secondary)',
                          opacity: hasHousehold ? 1 : 0.55,
                        }}
                      >
                        <Users size={12} />
                        <span>Shared</span>
                      </button>
                      {quickGoalScope === 'household' && households.length > 1 && (
                        <select
                          className={styles.select}
                          value={quickGoalHouseholdId}
                          onChange={(e) => setQuickGoalHouseholdId(e.target.value)}
                          style={{ flex: 1, minWidth: 130, padding: '5px 8px', fontSize: 12 }}
                        >
                          {households.map((h) => (
                            <option key={h.id} value={h.id}>
                              {h.name}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                    {quickGoalError && (
                      <div style={{ fontSize: 12, color: 'var(--accent-terracotta)' }}>
                        {quickGoalError}
                      </div>
                    )}
                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                      <button
                        type="button"
                        className={shared.primaryBtn}
                        onClick={handleCreateInlineGoal}
                        style={{ padding: '6px 12px', fontSize: 12 }}
                      >
                        Save goal
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className={styles.field}>
                <label className={styles.label} htmlFor="tx-note">
                  4. Note (optional)
                </label>
                <input
                  id="tx-note"
                  className={styles.input}
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Optional note"
                />
              </div>
            </>
          ) : (
            <>
              <div className={styles.twoCol}>
                <div className={styles.field}>
                  <label className={styles.label} htmlFor="tx-date">
                    Date
                  </label>
                  <input
                    id="tx-date"
                    className={styles.input}
                    type="date"
                    required
                    value={occurredOn}
                    onChange={(e) => setOccurredOn(e.target.value)}
                  />
                </div>

                <div className={styles.field}>
                  <label className={styles.label} htmlFor="tx-amount">
                    Amount ({getCurrencyPrefix(currency)})
                  </label>
                  <input
                    id="tx-amount"
                    className={styles.input}
                    type="number"
                    min="0.01"
                    step="0.01"
                    inputMode="decimal"
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="0.00"
                  />
                </div>
              </div>

              <div className={styles.field}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                  }}
                >
                  <span className={styles.label}>Category</span>
                  <button
                  type="button"
                  onClick={() => (catFormOpen ? setCatFormOpen(false) : openAddCategoryForm())}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    fontSize: 12,
                    fontWeight: 600,
                    color: 'var(--accent-forest)',
                    padding: '2px 6px',
                    borderRadius: 6,
                    background: 'var(--accent-forest-soft)',
                  }}
                >
                  <Plus size={12} />
                  <span>Add category</span>
                </button>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                  gap: 6,
                }}
              >
                {builtinList.map((c) => {
                  const selected = category === c.name;
                  const IconComp = getIconComponent(c.icon);
                  return (
                    <button
                      key={c.name}
                      type="button"
                      onClick={() => setCategory(c.name)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        padding: '8px 10px',
                        borderRadius: 8,
                        border: selected
                          ? '1px solid var(--accent-forest)'
                          : '1px solid var(--border-subtle)',
                        background: selected ? 'var(--accent-forest-soft)' : 'var(--bg-field)',
                        color: selected ? 'var(--accent-forest)' : 'var(--text-primary)',
                        fontSize: 12,
                        fontWeight: selected ? 600 : 500,
                        textAlign: 'left',
                        lineHeight: 1.25,
                        whiteSpace: 'normal',
                      }}
                    >
                      <IconComp
                        size={14}
                        color={adaptColorForTheme(c.color, isDark)}
                        style={{ flexShrink: 0 }}
                      />
                      <span>{c.name}</span>
                    </button>
                  );
                })}

                {userCustomForKind.map((c) => {
                  const selected = category === c.name;
                  const IconComp = getIconComponent(c.icon);
                  return (
                    <div
                      key={c.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 4,
                        padding: '6px 8px',
                        borderRadius: 8,
                        border: selected
                          ? '1px solid var(--accent-forest)'
                          : '1px solid var(--border-subtle)',
                        background: selected ? 'var(--accent-forest-soft)' : 'var(--bg-field)',
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => setCategory(c.name)}
                        style={{
                          flex: 1,
                          display: 'flex',
                          alignItems: 'center',
                          gap: 8,
                          color: selected ? 'var(--accent-forest)' : 'var(--text-primary)',
                          fontSize: 12,
                          fontWeight: selected ? 600 : 500,
                          textAlign: 'left',
                          lineHeight: 1.25,
                          whiteSpace: 'normal',
                          minWidth: 0,
                        }}
                      >
                        <IconComp
                          size={14}
                          color={adaptColorForTheme(c.color, isDark)}
                          style={{ flexShrink: 0 }}
                        />
                        <span>
                          {c.name}
                          {c.archived ? ' (archived)' : ''}
                        </span>
                      </button>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 2, flexShrink: 0 }}>
                        <button
                          type="button"
                          onClick={() => openEditCategoryForm(c)}
                          aria-label={`Edit ${c.name}`}
                          title="Edit custom category"
                          style={{ padding: 3, color: 'var(--text-secondary)', borderRadius: 4 }}
                        >
                          <Pencil size={11.5} />
                        </button>
                        {!c.archived && (
                          <button
                            type="button"
                            onClick={() => {
                              onArchiveCustomCategory(c.id);
                              if (category === c.name) {
                                setCategory(kind === 'income' ? 'Salary' : 'Groceries');
                              }
                            }}
                            aria-label={`Archive ${c.name}`}
                            title="Archive category (keeps history)"
                            style={{ padding: 3, color: 'var(--text-muted)', borderRadius: 4 }}
                          >
                            <Archive size={11.5} />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}

                <button
                  type="button"
                  onClick={openAddCategoryForm}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    padding: '8px 10px',
                    borderRadius: 8,
                    border: '1px dashed var(--accent-forest)',
                    background: 'transparent',
                    color: 'var(--accent-forest)',
                    fontSize: 12,
                    fontWeight: 600,
                    textAlign: 'left',
                  }}
                >
                  <Plus size={14} />
                  <span>Add category</span>
                </button>
              </div>

              {catFormOpen && (
                <div
                  style={{
                    marginTop: 8,
                    padding: '12px',
                    borderRadius: 10,
                    background: 'var(--bg-inset)',
                    border: '1px solid var(--border-strong)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      fontSize: 12.5,
                      fontWeight: 700,
                      color: 'var(--text-primary)',
                    }}
                  >
                    <span>{editingCatId ? 'Edit custom category' : 'New custom category'}</span>
                    <button
                      type="button"
                      onClick={() => setCatFormOpen(false)}
                      aria-label="Close category form"
                      style={{ color: 'var(--text-secondary)', padding: 2 }}
                    >
                      <X size={14} />
                    </button>
                  </div>

                  <div>
                    <label className={styles.label} htmlFor="custom-cat-name">
                      Category name
                    </label>
                    <input
                      id="custom-cat-name"
                      className={styles.input}
                      type="text"
                      value={catNameInput}
                      onChange={(e) => {
                        setCatNameInput(e.target.value);
                        setCatError(null);
                      }}
                      placeholder="e.g. Childcare or Pet care"
                    />
                  </div>

                  <div>
                    <span className={styles.label}>Symbol</span>
                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: 5,
                        marginTop: 4,
                      }}
                    >
                      {CATEGORY_ICON_OPTIONS.map(({ id, label, Icon }) => {
                        const active = catIconInput === id;
                        return (
                          <button
                            key={id}
                            type="button"
                            onClick={() => setCatIconInput(id)}
                            title={label}
                            aria-label={label}
                            aria-pressed={active}
                            style={{
                              width: 30,
                              height: 30,
                              borderRadius: 7,
                              border: active
                                ? '1.5px solid var(--accent-forest)'
                                : '1px solid var(--border-strong)',
                              background: active ? 'var(--accent-forest-soft)' : 'var(--bg-surface)',
                              color: active
                                ? adaptColorForTheme(catColorInput, isDark)
                                : 'var(--text-primary)',
                              display: 'grid',
                              placeItems: 'center',
                            }}
                          >
                            <Icon size={14} />
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <span className={styles.label}>Color</span>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7, marginTop: 4 }}>
                      {CATEGORY_COLOR_SWATCHES.map((sw) => {
                        const active = catColorInput === sw.hex;
                        return (
                          <button
                            key={sw.hex}
                            type="button"
                            onClick={() => setCatColorInput(sw.hex)}
                            title={sw.label}
                            aria-label={sw.label}
                            aria-pressed={active}
                            style={{
                              width: 24,
                              height: 24,
                              borderRadius: '50%',
                              background: adaptColorForTheme(sw.hex, isDark),
                              border: active
                                ? '2px solid var(--text-primary)'
                                : '2px solid var(--bg-surface)',
                              boxShadow: active
                                ? '0 0 0 1px var(--text-primary)'
                                : '0 0 0 1px var(--border-strong)',
                              display: 'grid',
                              placeItems: 'center',
                              color: '#FFFFFF',
                            }}
                          >
                            {active && <Check size={12} />}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {catError && (
                    <div style={{ fontSize: 12, color: 'var(--accent-terracotta)' }}>{catError}</div>
                  )}

                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                    <button
                      type="button"
                      className={shared.secondaryBtn}
                      onClick={() => setCatFormOpen(false)}
                      style={{ padding: '6px 11px', fontSize: 12 }}
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      className={shared.primaryBtn}
                      onClick={handleSaveCategoryForm}
                      style={{ padding: '6px 12px', fontSize: 12 }}
                    >
                      {editingCatId ? 'Update category' : 'Save category'}
                    </button>
                  </div>
                </div>
              )}
            </div>

          <div className={styles.twoCol}>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="tx-method">
                Payment method (optional)
              </label>
              <select
                id="tx-method"
                className={styles.select}
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
              >
                {PAYMENT_METHODS.map((pm) => (
                  <option key={pm} value={pm}>
                    {pm}
                  </option>
                ))}
              </select>
            </div>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="tx-recurring">
                Recurring schedule (optional)
              </label>
              <select
                id="tx-recurring"
                className={styles.select}
                value={recurring}
                onChange={(e) => setRecurring(e.target.value as RecurringSchedule)}
              >
                <option value="none">One-time</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
                <option value="yearly">Yearly</option>
              </select>
            </div>
          </div>

          <div className={styles.field}>
            <label className={styles.label} htmlFor="tx-title">
              Title
            </label>
            <input
              id="tx-title"
              className={styles.input}
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Weekly groceries"
            />
          </div>

          <div className={styles.field}>
            <span className={styles.label}>Visibility</span>
            <div className={styles.visibilityRow}>
              <button
                type="button"
                onClick={() => setVisibility('personal')}
                className={`${styles.visibilityOption} ${
                  visibility === 'personal' ? styles.visibilityOptionActive : ''
                }`}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600 }}>
                  <Lock size={14} color="var(--text-secondary)" />
                  <span>Personal</span>
                </div>
                <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 3 }}>
                  Private to {currentUser.firstName} only
                </div>
              </button>

              <button
                type="button"
                disabled={!hasHousehold}
                onClick={() => hasHousehold && setVisibility('shared')}
                className={`${styles.visibilityOption} ${
                  visibility === 'shared' ? styles.visibilityOptionActive : ''
                }`}
                style={!hasHousehold ? { opacity: 0.55, cursor: 'not-allowed' } : undefined}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600 }}>
                  <Users size={14} color="var(--accent-forest)" />
                  <span>Shared</span>
                </div>
                <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 3 }}>
                  {hasHousehold ? 'Share with household' : 'Join a household first'}
                </div>
              </button>
            </div>
          </div>

          {visibility === 'shared' && targetHousehold && (
            <>
              {households.length > 1 && (
                <div className={styles.field}>
                  <label className={styles.label} htmlFor="tx-hh">
                    Share with household
                  </label>
                  <select
                    id="tx-hh"
                    className={styles.select}
                    value={targetHousehold.id}
                    onChange={(e) => setTargetHouseholdId(e.target.value)}
                  >
                    {households.map((h) => (
                      <option key={h.id} value={h.id}>
                        {h.name} ({h.currency})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div
                style={{
                  padding: '9px 11px',
                  borderRadius: 9,
                  background: 'var(--accent-forest-soft)',
                  border: '1px solid var(--accent-forest-border)',
                  display: 'flex',
                  gap: 8,
                  fontSize: 12,
                  color: 'var(--text-primary)',
                  lineHeight: 1.4,
                }}
              >
                <Info size={15} color="var(--accent-forest)" style={{ flexShrink: 0, marginTop: 1 }} />
                <span>
                  Members of <strong>{targetHousehold.name}</strong> (
                  {targetHousehold.members.map((m) => m.firstName).join(', ')}) will see this entry,
                  and it will count toward household totals.
                </span>
              </div>
            </>
          )}

          <div className={styles.field}>
            <label className={styles.label} htmlFor="tx-note">
              Note (optional)
            </label>
            <input
              id="tx-note"
              className={styles.input}
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Optional note"
            />
          </div>
            </>
          )}

          {error && <div style={{ fontSize: 12.5, color: 'var(--accent-terracotta)' }}>{error}</div>}

          <div className={styles.footer}>
            <button type="button" className={shared.secondaryBtn} onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className={shared.primaryBtn} disabled={submitting}>
              {submitting ? 'Saving...' : editingTx ? 'Update entry' : 'Save transaction'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function buildInviteLink(invitationId: string): string {
  if (typeof window === 'undefined') return `/?invite=${encodeURIComponent(invitationId)}`;
  return `${window.location.origin}/?invite=${encodeURIComponent(invitationId)}`;
}

function validateNestwiseInviteEmail(params: {
  rawEmail: string;
  currentUserEmail: string;
  existingMemberEmails?: string[];
  pendingInviteEmails?: string[];
  groupName?: string;
}): { normalizedEmail?: string; error?: string } {
  const trimmed = params.rawEmail.trim();
  const normalized = trimmed.toLowerCase();
  if (!trimmed) {
    return { error: 'Enter an email address.' };
  }
  if (!EMAIL_REGEX.test(trimmed)) {
    return { error: `"${trimmed}" is not a valid email address.` };
  }
  if (normalized === params.currentUserEmail.toLowerCase()) {
    return { error: 'You are already included as the group owner.' };
  }
  if (params.existingMemberEmails?.some((m) => m.toLowerCase() === normalized)) {
    return {
      error: `${trimmed} is already a member of ${params.groupName ?? 'this group'}.`,
    };
  }
  if (params.pendingInviteEmails?.some((p) => p.toLowerCase() === normalized)) {
    return {
      error: `${trimmed} already has a pending invitation${
        params.groupName ? ` for ${params.groupName}` : ''
      }.`,
    };
  }
  return { normalizedEmail: normalized };
}

interface HouseholdActionModalProps {
  open: boolean;
  onClose: () => void;
  currentUser: Member;
  onCreate: (
    name: string,
    country: CountryCode,
    currency: CurrencyCode,
    invitedEmails: string[]
  ) => Promise<{ error?: string | null; invitations?: Invitation[] }>;
}

export function HouseholdActionModal({
  open,
  onClose,
  currentUser,
  onCreate,
}: HouseholdActionModalProps) {
  const [name, setName] = useState('');
  const [country, setCountry] = useState<CountryCode>('CA');
  const [currency, setCurrency] = useState<CurrencyCode>('CAD');
  const [emailInput, setEmailInput] = useState('');
  const [invitedEmails, setInvitedEmails] = useState<string[]>([]);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [createdInvites, setCreatedInvites] = useState<Invitation[] | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  if (!open) return null;

  const copyInviteUrl = async (invId: string) => {
    try {
      await navigator.clipboard.writeText(buildInviteLink(invId));
      setCopiedId(invId);
      setTimeout(() => setCopiedId((prev) => (prev === invId ? null : prev)), 2200);
    } catch {
      // clipboard unavailable
    }
  };

  const handleCloseReset = () => {
    setName('');
    setEmailInput('');
    setInvitedEmails([]);
    setEmailError(null);
    setCreatedInvites(null);
    setCopiedId(null);
    onClose();
  };

  const handleCountryChange = (nextCountry: CountryCode) => {
    setCountry(nextCountry);
    setCurrency(nextCountry === 'IN' ? 'INR' : 'CAD');
  };

  const addParsedEmails = (rawText: string, baseList: string[]) => {
    const tokens = rawText
      .split(/[\s,;]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const nextList = [...baseList];
    for (const token of tokens) {
      const check = validateNestwiseInviteEmail({
        rawEmail: token,
        currentUserEmail: currentUser.email,
        pendingInviteEmails: nextList,
      });
      if (check.error || !check.normalizedEmail) {
        return { error: check.error ?? 'Invalid email address.', list: nextList };
      }
      nextList.push(check.normalizedEmail);
    }
    return { list: nextList };
  };

  const handleAddEmail = () => {
    if (!emailInput.trim()) return;
    const result = addParsedEmails(emailInput, invitedEmails);
    if (result.error) {
      setEmailError(result.error);
      return;
    }
    setInvitedEmails(result.list);
    setEmailInput('');
    setEmailError(null);
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || submitting) return;

    let finalInvites = invitedEmails;
    if (emailInput.trim()) {
      const result = addParsedEmails(emailInput, invitedEmails);
      if (result.error) {
        setEmailError(result.error);
        return;
      }
      finalInvites = result.list;
    }

    setSubmitting(true);
    const result = await onCreate(name.trim(), country, currency, finalInvites);
    setSubmitting(false);
    if (result.error) {
      setEmailError(result.error);
      return;
    }

    if (result.invitations && result.invitations.length > 0) {
      setCreatedInvites(result.invitations);
      setEmailError(null);
      return;
    }

    handleCloseReset();
  };

  if (createdInvites) {
    return (
      <div className={styles.overlay} role="dialog" aria-modal="true" aria-label="Share invite links">
        <div className={styles.dialog}>
          <div className={styles.header}>
            <div>
              <h2 className={styles.title}>Group created · Share invite links</h2>
              <p className={styles.subtitle}>
                Copy and share these invite links. Recipients can sign in or create an account to
                join as a member.
              </p>
            </div>
            <button
              type="button"
              className={styles.closeBtn}
              onClick={handleCloseReset}
              aria-label="Close"
            >
              <X size={17} />
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {createdInvites.map((inv) => {
              const isCopied = copiedId === inv.id;
              return (
                <div
                  key={inv.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    padding: '10px 12px',
                    borderRadius: 10,
                    background: 'var(--bg-inset)',
                    border: '1px solid var(--border-subtle)',
                  }}
                >
                  <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>
                    {inv.email}
                  </span>
                  <button
                    type="button"
                    className={shared.secondaryBtn}
                    style={{ padding: '5px 11px', fontSize: 12 }}
                    onClick={() => void copyInviteUrl(inv.id)}
                  >
                    {isCopied ? <Check size={13} color="var(--accent-forest)" /> : <Copy size={13} />}
                    <span>{isCopied ? 'Copied!' : 'Copy invite link'}</span>
                  </button>
                </div>
              );
            })}
          </div>

          <div className={styles.footer}>
            <button type="button" className={shared.primaryBtn} onClick={handleCloseReset}>
              Done
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.overlay} role="dialog" aria-modal="true" aria-label="Create group">
      <div className={styles.dialog}>
        <div className={styles.header}>
          <div>
            <h2 className={styles.title}>Create group</h2>
            <p className={styles.subtitle}>
              Set up a shared group. Your personal transactions stay private unless you share them.
            </p>
          </div>
          <button type="button" className={styles.closeBtn} onClick={onClose} aria-label="Close">
            <X size={17} />
          </button>
        </div>

        <form className={styles.form} onSubmit={handleCreateSubmit}>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="group-name">
              Group name
            </label>
            <input
              id="group-name"
              className={styles.input}
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Maple Street Home"
            />
          </div>

          <div className={styles.twoCol}>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="hh-country">
                Country
              </label>
              <select
                id="hh-country"
                className={styles.select}
                value={country}
                onChange={(e) => handleCountryChange(e.target.value as CountryCode)}
              >
                <option value="CA">Canada</option>
                <option value="IN">India</option>
              </select>
            </div>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="hh-currency">
                Group currency
              </label>
              <select
                id="hh-currency"
                className={styles.select}
                value={currency}
                onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
              >
                <option value="CAD">CAD (CA$)</option>
                <option value="INR">INR (₹)</option>
              </select>
            </div>
          </div>

          <div className={styles.field}>
            <label className={styles.label} htmlFor="group-member-emails">
              Member email addresses (optional)
            </label>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                id="group-member-emails"
                className={styles.input}
                type="text"
                value={emailInput}
                onChange={(e) => {
                  setEmailInput(e.target.value);
                  setEmailError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && emailInput.trim()) {
                    e.preventDefault();
                    handleAddEmail();
                  }
                }}
                placeholder="e.g. maya.patel@nestwise.example"
                style={{ flex: 1 }}
              />
              <button
                type="button"
                className={shared.secondaryBtn}
                onClick={handleAddEmail}
                style={{ flexShrink: 0 }}
              >
                Add
              </button>
            </div>
            <p style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 4 }}>
              Invite any email address. Copy the invite link after creating to let them sign in or
              create a Nestwise account and join.
            </p>
            {emailError && (
              <div style={{ fontSize: 12, color: 'var(--accent-terracotta)', marginTop: 4 }}>
                {emailError}
              </div>
            )}

            {invitedEmails.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                {invitedEmails.map((em) => (
                  <span
                    key={em}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                      padding: '3px 9px',
                      borderRadius: 999,
                      background: 'var(--accent-forest-soft)',
                      border: '1px solid var(--accent-forest-border)',
                      color: 'var(--accent-forest)',
                      fontSize: 12,
                      fontWeight: 600,
                    }}
                  >
                    <span>{em}</span>
                    <button
                      type="button"
                      aria-label={`Remove ${em}`}
                      onClick={() =>
                        setInvitedEmails((prev) => prev.filter((item) => item !== em))
                      }
                      style={{ color: 'var(--accent-forest)', display: 'grid', placeItems: 'center' }}
                    >
                      <X size={12} />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className={styles.footer}>
            <button type="button" className={shared.secondaryBtn} onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className={shared.primaryBtn}>
              Create group
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface InviteMemberModalProps {
  open: boolean;
  onClose: () => void;
  household: Household;
  currentUser: Member;
  knownAccounts: Member[];
  invitations: Invitation[];
  onSendInvite: (
    householdId: string,
    email: string,
    role: 'member' | 'owner'
  ) => Promise<{ error?: string | null; invitationId?: string }>;
  onAcceptInvite: (invitationId: string) => void;
  onRevokeInvite?: (invitationId: string) => void;
  onRemoveMember: (householdId: string, memberId: string) => void;
}

export function InviteMemberModal({
  open,
  onClose,
  household,
  currentUser,
  knownAccounts,
  invitations,
  onSendInvite,
  onAcceptInvite,
  onRevokeInvite,
  onRemoveMember,
}: InviteMemberModalProps) {
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'member' | 'owner'>('member');
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [lastSent, setLastSent] = useState<{ id: string; email: string } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  if (!open) return null;

  const myMemberRecord = household.members.find((m) => m.id === currentUser.id);
  const isOwner = myMemberRecord?.role === 'owner';
  const pendingInvitations = invitations.filter((i) => i.status === 'pending');

  const copyInviteUrl = async (invId: string) => {
    try {
      await navigator.clipboard.writeText(buildInviteLink(invId));
      setCopiedId(invId);
      setTimeout(() => setCopiedId((prev) => (prev === invId ? null : prev)), 2200);
    } catch {
      // clipboard unavailable
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOwner || sending) return;

    const result = validateNestwiseInviteEmail({
      rawEmail: email,
      currentUserEmail: currentUser.email,
      existingMemberEmails: household.members.map((m) => m.email),
      pendingInviteEmails: pendingInvitations.map((i) => i.email),
      groupName: household.name,
    });

    if (result.error || !result.normalizedEmail) {
      setInviteError(result.error ?? 'Enter a valid email address.');
      return;
    }

    setSending(true);
    const response = await onSendInvite(household.id, result.normalizedEmail, role);
    setSending(false);
    if (response.error) {
      setInviteError(response.error);
      return;
    }

    if (response.invitationId) {
      setLastSent({ id: response.invitationId, email: result.normalizedEmail });
    }
    setEmail('');
    setInviteError(null);
  };

  return (
    <div
      className={styles.overlay}
      role="dialog"
      aria-modal="true"
      aria-label={`Invite member to ${household.name}`}
    >
      <div className={styles.dialog}>
        <div className={styles.header}>
          <div>
            <h2 className={styles.title}>Invite member · {household.name}</h2>
            <p className={styles.subtitle}>
              Invite anyone by email to {household.name}, then copy the invite link so they can sign
              in or create an account to join.
            </p>
          </div>
          <button type="button" className={styles.closeBtn} onClick={onClose} aria-label="Close">
            <X size={17} />
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>
            Current members ({household.members.length})
          </div>
          {household.members.map((m) => (
            <div
              key={m.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '8px 10px',
                borderRadius: 8,
                background: 'var(--bg-inset)',
                fontSize: 12.5,
              }}
            >
              <div>
                <strong style={{ color: 'var(--text-primary)' }}>{m.name}</strong>
                <span style={{ color: 'var(--text-muted)', marginLeft: 6 }}>({m.role})</span>
              </div>
              {isOwner && m.id !== currentUser.id && (
                <button
                  type="button"
                  onClick={() => onRemoveMember(household.id, m.id)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    color: 'var(--accent-terracotta)',
                    fontSize: 12,
                    fontWeight: 600,
                  }}
                >
                  <Trash2 size={13} />
                  <span>Remove</span>
                </button>
              )}
            </div>
          ))}
        </div>

        {isOwner ? (
          <form className={styles.form} onSubmit={handleSubmit}>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="invite-email">
                Email address
              </label>
              <input
                id="invite-email"
                className={styles.input}
                type="email"
                required
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setInviteError(null);
                }}
                placeholder="teammate@company.com"
              />
              {inviteError && (
                <div style={{ fontSize: 12, color: 'var(--accent-terracotta)', marginTop: 4 }}>
                  {inviteError}
                </div>
              )}
            </div>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="invite-role">
                Role
              </label>
              <select
                id="invite-role"
                className={styles.select}
                value={role}
                onChange={(e) => setRole(e.target.value as 'member' | 'owner')}
              >
                <option value="member">Member — manage own entries &amp; shared goals</option>
                <option value="owner">Owner — manage group settings &amp; members</option>
              </select>
            </div>

            <div className={styles.footer}>
              <button type="button" className={shared.secondaryBtn} onClick={onClose}>
                Close
              </button>
              <button type="submit" className={shared.primaryBtn} disabled={sending}>
                {sending ? 'Sending...' : 'Send invite'}
              </button>
            </div>
          </form>
        ) : (
          <p style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
            Only the group owner can send invitations or remove members.
          </p>
        )}

        {lastSent && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              flexWrap: 'wrap',
              padding: '10px 12px',
              borderRadius: 10,
              background: 'var(--accent-forest-soft)',
              border: '1px solid var(--accent-forest-border)',
            }}
          >
            <div style={{ fontSize: 12.5, color: 'var(--text-primary)' }}>
              Invite sent to <strong>{lastSent.email}</strong>
            </div>
            <button
              type="button"
              className={shared.primaryBtn}
              style={{ padding: '6px 11px', fontSize: 12 }}
              onClick={() => void copyInviteUrl(lastSent.id)}
            >
              {copiedId === lastSent.id ? <Check size={13} /> : <Copy size={13} />}
              <span>{copiedId === lastSent.id ? 'Copied link!' : 'Copy invite link'}</span>
            </button>
          </div>
        )}

        {pendingInvitations.length > 0 && (
          <div style={{ borderTop: '1px solid var(--border-divider)', paddingTop: 12 }}>
            <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 8 }}>
              Pending invitations for {household.name}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {pendingInvitations.map((inv) => {
                const isSelfInvite = inv.email.toLowerCase() === currentUser.email.toLowerCase();
                const isCopied = copiedId === inv.id;
                const hasRegisteredAccount = knownAccounts.some(
                  (a) => a.email.toLowerCase() === inv.email.toLowerCase()
                );
                return (
                  <div
                    key={inv.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                      padding: '8px 10px',
                      borderRadius: 8,
                      background: 'var(--bg-inset)',
                      fontSize: 12.5,
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', fontWeight: 500 }}>
                        {inv.email}
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                        {hasRegisteredAccount ? 'Registered account' : 'Needs sign up via invite link'}
                      </div>
                    </div>
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
                      <button
                        type="button"
                        onClick={() => void copyInviteUrl(inv.id)}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                          fontSize: 12,
                          fontWeight: 600,
                          color: 'var(--text-secondary)',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {isCopied ? <Check size={12} color="var(--accent-forest)" /> : <Copy size={12} />}
                        <span>{isCopied ? 'Copied!' : 'Copy link'}</span>
                      </button>

                      {isSelfInvite ? (
                        <button
                          type="button"
                          onClick={() => onAcceptInvite(inv.id)}
                          style={{
                            fontSize: 12,
                            fontWeight: 600,
                            color: 'var(--accent-forest)',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          Accept invite
                        </button>
                      ) : isOwner && onRevokeInvite ? (
                        <button
                          type="button"
                          onClick={() => onRevokeInvite(inv.id)}
                          style={{
                            fontSize: 12,
                            fontWeight: 600,
                            color: 'var(--accent-terracotta)',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          Cancel
                        </button>
                      ) : (
                        <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>Pending</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

interface NewGoalModalProps {
  open: boolean;
  onClose: () => void;
  space: SpaceKind;
  households: Household[];
  activeHousehold: Household | null;
  currentUser: Member;
  currency: CurrencyCode;
  editingGoal?: SavingsGoal | null;
  onAddGoal: (goal: Omit<SavingsGoal, 'id'>) => void;
  onUpdateGoal?: (
    goalId: string,
    updates: { title: string; targetAmount: number; targetDate?: string }
  ) => void;
}

export function NewGoalModal({
  open,
  onClose,
  space,
  households,
  activeHousehold,
  currentUser,
  currency,
  editingGoal = null,
  onAddGoal,
  onUpdateGoal,
}: NewGoalModalProps) {
  const [title, setTitle] = useState(editingGoal?.title ?? '');
  const [target, setTarget] = useState(editingGoal ? String(editingGoal.targetAmount) : '');
  const [targetDate, setTargetDate] = useState(editingGoal?.targetDate ?? '');
  const [visibility, setVisibility] = useState<Visibility>(
    editingGoal
      ? editingGoal.scope === 'household'
        ? 'shared'
        : 'personal'
      : space === 'household' && activeHousehold
        ? 'shared'
        : 'personal'
  );
  const [targetHouseholdId, setTargetHouseholdId] = useState(
    editingGoal?.householdId ?? activeHousehold?.id ?? households[0]?.id ?? ''
  );

  if (!open) return null;

  const isEditing = Boolean(editingGoal);
  const hasHousehold = households.length > 0;
  const targetHousehold = households.find((h) => h.id === targetHouseholdId) ?? households[0];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const targetNum = Number(target);
    if (!title.trim() || !targetNum || targetNum <= 0) return;

    if (isEditing && editingGoal && onUpdateGoal) {
      onUpdateGoal(editingGoal.id, {
        title: title.trim(),
        targetAmount: roundCurrencyAmount(targetNum),
        targetDate: targetDate.trim() || undefined,
      });
      onClose();
      return;
    }

    if (visibility === 'shared' && !targetHousehold) return;

    onAddGoal({
      householdId: visibility === 'shared' ? targetHousehold?.id : undefined,
      ownerId: currentUser.id,
      scope: visibility === 'shared' ? 'household' : 'personal',
      title: title.trim(),
      targetAmount: roundCurrencyAmount(targetNum),
      timeframe: 'target_date',
      targetDate: targetDate.trim() || undefined,
      contributions: [],
    });

    setTitle('');
    setTarget('');
    setTargetDate('');
    onClose();
  };

  return (
    <div
      className={styles.overlay}
      role="dialog"
      aria-modal="true"
      aria-label={isEditing ? 'Edit goal' : 'Create a goal'}
    >
      <div className={styles.dialog}>
        <div className={styles.header}>
          <div>
            <h2 className={styles.title}>{isEditing ? 'Edit goal' : 'Create a goal'}</h2>
            <p className={styles.subtitle}>
              {isEditing
                ? `Update target details for this goal (${currency}).`
                : `Keep a goal private or share it with a group (${currency}).`}
            </p>
          </div>
          <button type="button" className={styles.closeBtn} onClick={onClose} aria-label="Close">
            <X size={17} />
          </button>
        </div>

        <form className={styles.form} onSubmit={handleSubmit}>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="goal-title">
              Goal name
            </label>
            <input
              id="goal-title"
              className={styles.input}
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Emergency fund, Japan trip, Laptop"
            />
          </div>

          <div className={styles.twoCol}>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="goal-target">
                Target amount ({getCurrencyPrefix(currency)})
              </label>
              <input
                id="goal-target"
                className={styles.input}
                type="number"
                min="0.01"
                step="0.01"
                inputMode="decimal"
                required
                value={target}
                onChange={(e) => setTarget(e.target.value)}
                placeholder="3500.00"
              />
            </div>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="goal-date">
                Target date (optional)
              </label>
              <input
                id="goal-date"
                className={styles.input}
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
              />
            </div>
          </div>

          {!isEditing && (
            <>
              <div className={styles.field}>
                <span className={styles.label}>Visibility</span>
                <div className={styles.visibilityRow}>
                  <button
                    type="button"
                    onClick={() => setVisibility('personal')}
                    className={`${styles.visibilityOption} ${
                      visibility === 'personal' ? styles.visibilityOptionActive : ''
                    }`}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600 }}>
                      <Lock size={14} color="var(--text-secondary)" />
                      <span>Private</span>
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 3 }}>
                      Visible only to {currentUser.firstName}
                    </div>
                  </button>

                  <button
                    type="button"
                    disabled={!hasHousehold}
                    onClick={() => hasHousehold && setVisibility('shared')}
                    className={`${styles.visibilityOption} ${
                      visibility === 'shared' ? styles.visibilityOptionActive : ''
                    }`}
                    style={!hasHousehold ? { opacity: 0.55, cursor: 'not-allowed' } : undefined}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600 }}>
                      <Users size={14} color="var(--accent-forest)" />
                      <span>Shared</span>
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 3 }}>
                      {hasHousehold ? 'Share with a group' : 'Create or join a group first'}
                    </div>
                  </button>
                </div>
              </div>

              {visibility === 'shared' && targetHousehold && households.length > 1 && (
                <div className={styles.field}>
                  <label className={styles.label} htmlFor="goal-hh">
                    Share with
                  </label>
                  <select
                    id="goal-hh"
                    className={styles.select}
                    value={targetHousehold.id}
                    onChange={(e) => setTargetHouseholdId(e.target.value)}
                  >
                    {households.map((h) => (
                      <option key={h.id} value={h.id}>
                        {h.name} ({h.currency})
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </>
          )}

          <div className={styles.footer}>
            <button type="button" className={shared.secondaryBtn} onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className={shared.primaryBtn}>
              {isEditing ? 'Save changes' : 'Create goal'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface ConfirmDialogModalProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmDialogModal({
  open,
  title,
  description,
  confirmLabel,
  onCancel,
  onConfirm,
}: ConfirmDialogModalProps) {
  if (!open) return null;

  return (
    <div className={styles.overlay} role="dialog" aria-modal="true" aria-label={title}>
      <div className={styles.dialog} style={{ maxWidth: 430 }}>
        <div className={styles.header}>
          <div>
            <h2 className={styles.title}>{title}</h2>
            <p className={styles.subtitle} style={{ marginTop: 6, lineHeight: 1.5 }}>
              {description}
            </p>
          </div>
          <button type="button" className={styles.closeBtn} onClick={onCancel} aria-label="Close">
            <X size={17} />
          </button>
        </div>

        <div className={styles.footer}>
          <button type="button" className={shared.secondaryBtn} onClick={onCancel}>
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              padding: '9px 15px',
              borderRadius: 9,
              background: 'var(--accent-terracotta)',
              color: '#FFFFFF',
              fontSize: 13,
              fontWeight: 600,
            }}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

const WIDGET_LABELS: Record<Exclude<OverviewWidgetId, 'splits_preview'>, { title: string; desc: string }> = {
  summary: {
    title: 'Key figures',
    desc: 'Income, expenses, and savings for the selected period',
  },
  expense_pie: {
    title: 'Category breakdown',
    desc: 'Expenses by category and goal contributions',
  },
  recent_tx: {
    title: 'Recent expenses',
    desc: 'Latest entries for the period, or filtered by clicked pie slice',
  },
  budget_preview: {
    title: 'Budget snapshot',
    desc: 'Compact preview of your top 2 budget categories',
  },
  goal_preview: {
    title: 'Goals snapshot',
    desc: 'Progress on your next goal',
  },
};

interface CustomizeOverviewModalProps {
  open: boolean;
  onClose: () => void;
  widgets: OverviewWidgetConfig[];
  onToggleWidget: (id: OverviewWidgetId) => void;
  onMoveWidget: (id: OverviewWidgetId, direction: 'up' | 'down') => void;
  onResetWidgets: () => void;
}

export function CustomizeOverviewModal({
  open,
  onClose,
  widgets,
  onToggleWidget,
  onMoveWidget,
  onResetWidgets,
}: CustomizeOverviewModalProps) {
  if (!open) return null;

  const available = widgets.filter((w) => w.id !== 'splits_preview');

  return (
    <div className={styles.overlay} role="dialog" aria-modal="true" aria-label="Customize overview">
      <div className={styles.dialog}>
        <div className={styles.header}>
          <div>
            <h2 className={styles.title}>Customize overview</h2>
            <p className={styles.subtitle}>
              Show, hide, or reorder sections on your Overview. Changes are easy to undo.
            </p>
          </div>
          <button type="button" className={styles.closeBtn} onClick={onClose} aria-label="Close">
            <X size={17} />
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {available.map((w, idx) => {
            if (w.id === 'splits_preview') return null;
            const meta = WIDGET_LABELS[w.id];
            return (
              <div
                key={w.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  padding: '10px 12px',
                  borderRadius: 10,
                  border: '1px solid var(--border-subtle)',
                  background: w.enabled ? 'var(--bg-field)' : 'var(--bg-inset)',
                  opacity: w.enabled ? 1 : 0.72,
                }}
              >
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 10,
                    cursor: 'pointer',
                    flex: 1,
                    minWidth: 0,
                  }}
                >
                  <input
                    type="checkbox"
                    checked={w.enabled}
                    onChange={() => onToggleWidget(w.id)}
                    style={{ marginTop: 3 }}
                  />
                  <div>
                    <div style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--text-primary)' }}>
                      {meta.title}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{meta.desc}</div>
                  </div>
                </label>

                <div style={{ display: 'inline-flex', gap: 4 }}>
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => onMoveWidget(w.id, 'up')}
                    aria-label={`Move ${meta.title} up`}
                    style={{
                      width: 26,
                      height: 26,
                      borderRadius: 6,
                      border: '1px solid var(--border-subtle)',
                      background: 'var(--bg-surface)',
                      display: 'grid',
                      placeItems: 'center',
                      color: idx === 0 ? 'var(--text-disabled)' : 'var(--text-secondary)',
                    }}
                  >
                    <ArrowUp size={13} />
                  </button>
                  <button
                    type="button"
                    disabled={idx === available.length - 1}
                    onClick={() => onMoveWidget(w.id, 'down')}
                    aria-label={`Move ${meta.title} down`}
                    style={{
                      width: 26,
                      height: 26,
                      borderRadius: 6,
                      border: '1px solid var(--border-subtle)',
                      background: 'var(--bg-surface)',
                      display: 'grid',
                      placeItems: 'center',
                      color:
                        idx === available.length - 1
                          ? 'var(--text-disabled)'
                          : 'var(--text-secondary)',
                    }}
                  >
                    <ArrowDown size={13} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className={styles.footer} style={{ justifyContent: 'space-between' }}>
          <button type="button" className={shared.secondaryBtn} onClick={onResetWidgets}>
            <RotateCcw size={13} />
            <span>Reset to default</span>
          </button>
          <button type="button" className={shared.primaryBtn} onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

interface ShareConfirmModalProps {
  transaction: Transaction | null;
  households: Household[];
  currency: CurrencyCode;
  onCancel: () => void;
  onConfirmShare: (txId: string, householdId: string) => void;
}

export function ShareConfirmModal({
  transaction,
  households,
  currency,
  onCancel,
  onConfirmShare,
}: ShareConfirmModalProps) {
  const [selectedHouseholdId, setSelectedHouseholdId] = useState(households[0]?.id ?? '');

  if (!transaction) return null;

  const targetHousehold = households.find((h) => h.id === selectedHouseholdId) ?? households[0];

  return (
    <div
      className={styles.overlay}
      role="dialog"
      aria-modal="true"
      aria-label="Confirm sharing transaction"
    >
      <div className={styles.dialog}>
        <div className={styles.header}>
          <div>
            <h2 className={styles.title}>Share transaction with household?</h2>
            <p className={styles.subtitle}>
              This entry is currently Personal and visible only to you.
            </p>
          </div>
          <button type="button" className={styles.closeBtn} onClick={onCancel} aria-label="Close">
            <X size={17} />
          </button>
        </div>

        <div
          style={{
            padding: '10px 12px',
            borderRadius: 10,
            background: 'var(--bg-inset)',
            border: '1px solid var(--border-subtle)',
            fontSize: 13,
          }}
        >
          <strong>{transaction.title}</strong> ·{' '}
          <span className="tabular-nums">{formatMoney(transaction.amount, currency)}</span>
        </div>

        {households.length > 1 && (
          <div className={styles.field}>
            <label className={styles.label} htmlFor="share-hh">
              Household
            </label>
            <select
              id="share-hh"
              className={styles.select}
              value={targetHousehold?.id ?? ''}
              onChange={(e) => setSelectedHouseholdId(e.target.value)}
            >
              {households.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.name} ({h.currency})
                </option>
              ))}
            </select>
          </div>
        )}

        {targetHousehold ? (
          <div
            style={{
              padding: '10px 12px',
              borderRadius: 9,
              background: 'var(--accent-forest-soft)',
              border: '1px solid var(--accent-forest-border)',
              display: 'flex',
              gap: 8,
              fontSize: 12.5,
              color: 'var(--text-primary)',
              lineHeight: 1.4,
            }}
          >
            <Info size={16} color="var(--accent-forest)" style={{ flexShrink: 0, marginTop: 1 }} />
            <span>
              All members of <strong>{targetHousehold.name}</strong> (
              {targetHousehold.members.map((m) => m.firstName).join(', ')}) will be able to see this
              transaction, and it will be included in household totals.
            </span>
          </div>
        ) : (
          <p style={{ fontSize: 12.5, color: 'var(--accent-terracotta)' }}>
            Set up or join a household first before sharing a transaction.
          </p>
        )}

        <div className={styles.footer}>
          <button type="button" className={shared.secondaryBtn} onClick={onCancel}>
            Keep Personal
          </button>
          {targetHousehold && (
            <button
              type="button"
              className={shared.primaryBtn}
              onClick={() => onConfirmShare(transaction.id, targetHousehold.id)}
            >
              Share with household
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

const BUDGET_ALERT_PRESETS = [75, 80, 90, 100];

interface BudgetDetailsModalProps {
  open: boolean;
  onClose: () => void;
  budget: BudgetCategory | null;
  budgetPlan: BudgetPlan | null;
  existingBudgetPlans?: BudgetPlan[];
  selectedMonth: MonthKey;
  onChangeMonth: (month: MonthKey) => void;
  space: SpaceKind;
  households: Household[];
  activeHousehold: Household | null;
  currentUser: Member;
  currency: CurrencyCode;
  suggestedCategories: string[];
  onSave: (updates: {
    category: string;
    limitAmount: number;
    alertThresholds: number[];
    scope: SpaceKind;
    householdId?: string;
  }) => void;
  onRequestDelete?: () => void;
}

export function BudgetDetailsModal({
  open,
  onClose,
  budget,
  budgetPlan,
  existingBudgetPlans = [],
  selectedMonth,
  onChangeMonth,
  space,
  households,
  activeHousehold,
  currentUser,
  currency,
  suggestedCategories,
  onSave,
  onRequestDelete,
}: BudgetDetailsModalProps) {
  const [categoryInput, setCategoryInput] = useState(budgetPlan?.category ?? budget?.category ?? '');
  const [limitInput, setLimitInput] = useState(
    budgetPlan
      ? String(budgetPlan.limitAmount)
      : budget && budget.limitCad > 0
        ? String(budget.limitCad)
        : ''
  );
  const [alertThresholds, setAlertThresholds] = useState<number[]>(
    budgetPlan?.alertThresholds && budgetPlan.alertThresholds.length > 0
      ? budgetPlan.alertThresholds
      : budget?.alertThresholds && budget.alertThresholds.length > 0
        ? budget.alertThresholds
        : [80, 90, 100]
  );
  const [visibility, setVisibility] = useState<Visibility>(
    budgetPlan
      ? budgetPlan.scope === 'household'
        ? 'shared'
        : 'personal'
      : space === 'household' && activeHousehold
        ? 'shared'
        : 'personal'
  );
  const [targetHouseholdId, setTargetHouseholdId] = useState(
    budgetPlan?.householdId ?? activeHousehold?.id ?? households[0]?.id ?? ''
  );
  const [formError, setFormError] = useState<string | null>(null);

  if (!open || !budget) return null;

  const isSavedBudget = Boolean(budgetPlan);
  const hasHousehold = households.length > 0;
  const canEdit = !budgetPlan?.ownerId || budgetPlan.ownerId === currentUser.id;
  const targetHousehold = households.find((h) => h.id === targetHouseholdId) ?? households[0];
  const remaining = budget.limitCad - budget.spentCad;
  const pct = budget.limitCad > 0 ? Math.round((budget.spentCad / budget.limitCad) * 100) : 0;

  const categoryChoices = Array.from(
    new Set([
      ...(budgetPlan?.category ? [budgetPlan.category] : []),
      ...(budget.category && !suggestedCategories.includes(budget.category) ? [budget.category] : []),
      ...suggestedCategories,
    ])
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedCategory = categoryInput.trim();
    const nextLimit = Number(limitInput);
    if (!trimmedCategory || !nextLimit || nextLimit <= 0) {
      setFormError('Choose a category and enter a positive budget limit.');
      return;
    }
    if (visibility === 'shared' && !targetHousehold) {
      setFormError('Select a household to share this budget with.');
      return;
    }

    const nextScope: SpaceKind = visibility === 'shared' ? 'household' : 'personal';
    const nextHouseholdId = nextScope === 'household' ? targetHousehold?.id : undefined;

    const duplicate = existingBudgetPlans.find(
      (bp) =>
        bp.id !== budgetPlan?.id &&
        bp.scope === nextScope &&
        (nextScope === 'personal' ? bp.ownerId === currentUser.id : bp.householdId === nextHouseholdId) &&
        bp.category.toLowerCase() === trimmedCategory.toLowerCase()
    );
    if (duplicate) {
      setFormError(`A budget for "${duplicate.category}" already exists in this space.`);
      return;
    }

    onSave({
      category: trimmedCategory,
      limitAmount: roundCurrencyAmount(nextLimit),
      alertThresholds,
      scope: nextScope,
      householdId: nextHouseholdId,
    });
    onClose();
  };

  return (
    <div
      className={styles.drawerOverlay}
      role="dialog"
      aria-modal="true"
      aria-label="Budget details"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={styles.drawerPanel}>
        <div className={styles.header}>
          <div>
            <h2 className={styles.title}>Budget details</h2>
            <p className={styles.subtitle}>
              {isSavedBudget
                ? `Manage category, period, spending limit, and sharing (${currency}).`
                : `Set a monthly spending limit for "${budget.category}" (${currency}).`}
            </p>
          </div>
          <button type="button" className={styles.closeBtn} onClick={onClose} aria-label="Close">
            <X size={17} />
          </button>
        </div>

        {/* Read-only snapshot */}
        <div
          style={{
            padding: '12px 14px',
            borderRadius: 12,
            background: 'var(--bg-inset)',
            border: '1px solid var(--border-subtle)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
          }}
        >
          <div>
            <div style={{ fontSize: 11.5, color: 'var(--text-muted)', fontWeight: 500 }}>
              Spent in {formatShortMonthYear(selectedMonth)}
            </div>
            <div className="tabular-nums" style={{ fontSize: 17, fontWeight: 700, marginTop: 2 }}>
              {formatMoney(budget.spentCad, currency)}
            </div>
          </div>
          <div className="tabular-nums" style={{ textAlign: 'right' }}>
            <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>
              {isSavedBudget ? `${pct}% of ${formatMoney(budget.limitCad, currency)}` : 'Unplanned spend'}
            </div>
            {isSavedBudget && (
              <div
                style={{
                  fontSize: 12,
                  fontWeight: 600,
                  marginTop: 2,
                  color: remaining < 0 ? 'var(--accent-terracotta)' : 'var(--accent-forest)',
                }}
              >
                {remaining < 0
                  ? `${formatMoney(Math.abs(remaining), currency)} over limit`
                  : `${formatMoney(remaining, currency)} remaining`}
              </div>
            )}
          </div>
        </div>

        <form className={styles.form} onSubmit={handleSubmit}>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="budget-detail-category">
              Expense category
            </label>
            <select
              id="budget-detail-category"
              className={styles.select}
              required
              disabled={!canEdit}
              value={categoryInput}
              onChange={(e) => {
                setCategoryInput(e.target.value);
                setFormError(null);
              }}
            >
              {categoryChoices.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </div>

          <div className={styles.twoCol}>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="budget-detail-period">
                Period
              </label>
              <select
                id="budget-detail-period"
                className={styles.select}
                value={selectedMonth}
                onChange={(e) => onChangeMonth(e.target.value)}
              >
                {getMonthOptions(getTodayLocalIso().slice(0, 7), 14).map((m) => (
                  <option key={m.key} value={m.key}>
                    Monthly · {formatShortMonthYear(m.key)}
                  </option>
                ))}
              </select>
            </div>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="budget-detail-limit">
                Monthly limit ({getCurrencyPrefix(currency)})
              </label>
              <input
                id="budget-detail-limit"
                className={styles.input}
                type="number"
                min="0.01"
                step="0.01"
                inputMode="decimal"
                required
                disabled={!canEdit}
                value={limitInput}
                onChange={(e) => setLimitInput(e.target.value)}
              />
            </div>
          </div>

          <div className={styles.field}>
            <span
              className={styles.label}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
            >
              <Bell size={13} color="var(--text-secondary)" />
              <span>Alert thresholds</span>
            </span>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {BUDGET_ALERT_PRESETS.map((pt) => {
                const enabled = alertThresholds.includes(pt);
                return (
                  <button
                    key={pt}
                    type="button"
                    disabled={!canEdit}
                    aria-pressed={enabled}
                    onClick={() =>
                      setAlertThresholds((prev) =>
                        prev.includes(pt)
                          ? prev.filter((x) => x !== pt)
                          : [...prev, pt].sort((a, b) => a - b)
                      )
                    }
                    style={{
                      padding: '5px 11px',
                      borderRadius: 8,
                      fontSize: 12,
                      fontWeight: 600,
                      border: enabled
                        ? '1.5px solid var(--accent-forest)'
                        : '1px solid var(--border-subtle)',
                      background: enabled ? 'var(--accent-forest-soft)' : 'var(--bg-field)',
                      color: enabled ? 'var(--accent-forest)' : 'var(--text-secondary)',
                    }}
                  >
                    {pt}%
                  </button>
                );
              })}
            </div>
          </div>

          <div className={styles.field}>
            <span className={styles.label}>Visibility</span>
            <div className={styles.visibilityRow}>
              <button
                type="button"
                disabled={!canEdit}
                onClick={() => setVisibility('personal')}
                className={`${styles.visibilityOption} ${
                  visibility === 'personal' ? styles.visibilityOptionActive : ''
                }`}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600 }}>
                  <Lock size={14} color="var(--text-secondary)" />
                  <span>Personal</span>
                </div>
                <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 3 }}>
                  Private to {currentUser.firstName}
                </div>
              </button>

              <button
                type="button"
                disabled={!canEdit || !hasHousehold}
                onClick={() => hasHousehold && setVisibility('shared')}
                className={`${styles.visibilityOption} ${
                  visibility === 'shared' ? styles.visibilityOptionActive : ''
                }`}
                style={!hasHousehold || !canEdit ? { opacity: 0.55, cursor: 'not-allowed' } : undefined}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600 }}>
                  <Users size={14} color="var(--accent-forest)" />
                  <span>Shared</span>
                </div>
                <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 3 }}>
                  {hasHousehold ? 'Visible to group members' : 'Create or join a group first'}
                </div>
              </button>
            </div>
          </div>

          {visibility === 'shared' && targetHousehold && households.length > 1 && (
            <div className={styles.field}>
              <label className={styles.label} htmlFor="budget-detail-hh">
                Shared group
              </label>
              <select
                id="budget-detail-hh"
                className={styles.select}
                disabled={!canEdit}
                value={targetHousehold.id}
                onChange={(e) => setTargetHouseholdId(e.target.value)}
              >
                {households.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.name} ({h.currency})
                  </option>
                ))}
              </select>
            </div>
          )}

          {formError && (
            <div style={{ fontSize: 12.5, color: 'var(--accent-terracotta)' }}>{formError}</div>
          )}

          <div className={styles.footer}>
            <button type="button" className={shared.secondaryBtn} onClick={onClose}>
              Cancel
            </button>
            {canEdit && (
              <button type="submit" className={shared.primaryBtn}>
                {isSavedBudget ? 'Save changes' : 'Save budget'}
              </button>
            )}
          </div>
        </form>

        {(isSavedBudget ? canEdit : true) && onRequestDelete && (
          <div className={styles.dangerSection}>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', flex: '1 1 200px' }}>
              {isSavedBudget
                ? 'Removing this budget deletes the spending limit only, not past transactions.'
                : 'Removing this unplanned card hides it from Budgets without deleting transactions.'}
            </div>
            <button type="button" className={styles.dangerBtn} onClick={onRequestDelete}>
              <Trash2 size={14} />
              <span>Delete budget</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

interface GoalDetailsModalProps {
  open: boolean;
  onClose: () => void;
  goal: SavingsGoal | null;
  households: Household[];
  activeHousehold: Household | null;
  currentUser: Member;
  currency: CurrencyCode;
  onAddSavings: (goalId: string) => void;
  onSave: (
    goalId: string,
    updates: {
      title: string;
      targetAmount: number;
      targetDate?: string;
      scope: SpaceKind;
      householdId?: string;
    }
  ) => void;
  onRequestDelete: (goal: SavingsGoal) => void;
}

export function GoalDetailsModal({
  open,
  onClose,
  goal,
  households,
  activeHousehold,
  currentUser,
  currency,
  onAddSavings,
  onSave,
  onRequestDelete,
}: GoalDetailsModalProps) {
  const [title, setTitle] = useState(goal?.title ?? '');
  const [target, setTarget] = useState(goal ? String(goal.targetAmount) : '');
  const [targetDate, setTargetDate] = useState(goal?.targetDate ?? '');
  const [visibility, setVisibility] = useState<Visibility>(
    goal?.scope === 'household' ? 'shared' : 'personal'
  );
  const [targetHouseholdId, setTargetHouseholdId] = useState(
    goal?.householdId ?? activeHousehold?.id ?? households[0]?.id ?? ''
  );

  if (!open || !goal) return null;

  const isOwn = goal.ownerId === currentUser.id;
  const canDeleteGoal =
    isOwn ||
    (goal.scope === 'household' &&
      households.some(
        (h) => h.id === goal.householdId && h.members.some((m) => m.id === currentUser.id)
      ));
  const hasHousehold = households.length > 0;
  const targetHousehold = households.find((h) => h.id === targetHouseholdId) ?? households[0];
  const progress = computeGoalProgressForPeriod(goal, getTodayLocalIso());

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOwn) return;
    const targetNum = Number(target);
    if (!title.trim() || !targetNum || targetNum <= 0) return;
    if (visibility === 'shared' && !targetHousehold) return;

    onSave(goal.id, {
      title: title.trim(),
      targetAmount: roundCurrencyAmount(targetNum),
      targetDate: targetDate.trim() || undefined,
      scope: visibility === 'shared' ? 'household' : 'personal',
      householdId: visibility === 'shared' ? targetHousehold?.id : undefined,
    });
    onClose();
  };

  return (
    <div
      className={styles.drawerOverlay}
      role="dialog"
      aria-modal="true"
      aria-label="Goal details"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={styles.drawerPanel}>
        <div className={styles.header}>
          <div>
            <h2 className={styles.title}>Goal details</h2>
            <p className={styles.subtitle}>
              Add savings or update target, date, and sharing ({currency}).
            </p>
          </div>
          <button type="button" className={styles.closeBtn} onClick={onClose} aria-label="Close">
            <X size={17} />
          </button>
        </div>

        {/* Progress + Add savings */}
        <div
          style={{
            padding: '14px 15px',
            borderRadius: 12,
            background: 'var(--bg-inset)',
            border: '1px solid var(--border-subtle)',
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
              <div
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 9,
                  background: progress.isReached
                    ? 'var(--accent-forest-soft)'
                    : 'var(--accent-ochre-soft)',
                  color: progress.isReached ? 'var(--accent-forest)' : 'var(--accent-ochre-deep)',
                  display: 'grid',
                  placeItems: 'center',
                }}
              >
                <PiggyBank size={16} />
              </div>
              <div>
                <div className="tabular-nums" style={{ fontSize: 15.5, fontWeight: 700, color: 'var(--accent-forest)' }}>
                  {formatMoney(progress.savedInPeriod, currency)}
                </div>
                <div className="tabular-nums" style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  of {formatMoney(goal.targetAmount, currency)} target · {progress.pct}%
                </div>
              </div>
            </div>

            <button
              type="button"
              className={shared.primaryBtn}
              onClick={() => {
                onClose();
                onAddSavings(goal.id);
              }}
            >
              <Plus size={14} />
              <span>Add savings</span>
            </button>
          </div>

          <div className={shared.progressTrack}>
            <div className={shared.progressFillForest} style={{ width: `${progress.pct}%` }} />
          </div>
        </div>

        <form className={styles.form} onSubmit={handleSubmit}>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="goal-detail-title">
              Goal name
            </label>
            <input
              id="goal-detail-title"
              className={styles.input}
              type="text"
              required
              disabled={!isOwn}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <div className={styles.twoCol}>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="goal-detail-target">
                Target amount ({getCurrencyPrefix(currency)})
              </label>
              <input
                id="goal-detail-target"
                className={styles.input}
                type="number"
                min="0.01"
                step="0.01"
                inputMode="decimal"
                required
                disabled={!isOwn}
                value={target}
                onChange={(e) => setTarget(e.target.value)}
              />
            </div>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="goal-detail-date">
                Target date (optional)
              </label>
              <input
                id="goal-detail-date"
                className={styles.input}
                type="date"
                disabled={!isOwn}
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
              />
            </div>
          </div>

          <div className={styles.field}>
            <span className={styles.label}>Visibility</span>
            <div className={styles.visibilityRow}>
              <button
                type="button"
                disabled={!isOwn}
                onClick={() => setVisibility('personal')}
                className={`${styles.visibilityOption} ${
                  visibility === 'personal' ? styles.visibilityOptionActive : ''
                }`}
                style={!isOwn ? { opacity: 0.6, cursor: 'not-allowed' } : undefined}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600 }}>
                  <Lock size={14} color="var(--text-secondary)" />
                  <span>Personal</span>
                </div>
                <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 3 }}>
                  Private to {currentUser.firstName}
                </div>
              </button>

              <button
                type="button"
                disabled={!isOwn || !hasHousehold}
                onClick={() => isOwn && hasHousehold && setVisibility('shared')}
                className={`${styles.visibilityOption} ${
                  visibility === 'shared' ? styles.visibilityOptionActive : ''
                }`}
                style={!isOwn || !hasHousehold ? { opacity: 0.55, cursor: 'not-allowed' } : undefined}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600 }}>
                  <Users size={14} color="var(--accent-forest)" />
                  <span>Shared</span>
                </div>
                <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 3 }}>
                  {hasHousehold ? 'Share with a group' : 'Create or join a group first'}
                </div>
              </button>
            </div>
            {!isOwn && (
              <p style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 3 }}>
                Only the goal creator can edit target settings, change visibility, or delete this goal.
              </p>
            )}
          </div>

          {visibility === 'shared' && targetHousehold && households.length > 1 && (
            <div className={styles.field}>
              <label className={styles.label} htmlFor="goal-detail-hh">
                Shared group
              </label>
              <select
                id="goal-detail-hh"
                className={styles.select}
                disabled={!isOwn}
                value={targetHousehold.id}
                onChange={(e) => setTargetHouseholdId(e.target.value)}
              >
                {households.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.name} ({h.currency})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className={styles.footer}>
            <button type="button" className={shared.secondaryBtn} onClick={onClose}>
              {isOwn ? 'Cancel' : 'Close'}
            </button>
            {isOwn && (
              <button type="submit" className={shared.primaryBtn}>
                Save changes
              </button>
            )}
          </div>
        </form>

        {canDeleteGoal && (
          <div className={styles.dangerSection}>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', flex: '1 1 200px' }}>
              Historical contributions stay recorded in Transactions.
            </div>
            <button
              type="button"
              className={styles.dangerBtn}
              onClick={() => onRequestDelete(goal)}
            >
              <Trash2 size={14} />
              <span>Delete goal</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
