import { useState } from 'react';
import {
  Archive,
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  Info,
  Lock,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  BUILTIN_EXPENSE_CATEGORIES,
  BUILTIN_INCOME_CATEGORIES,
  CATEGORY_COLOR_SWATCHES,
  CATEGORY_ICON_OPTIONS,
  getIconComponent,
  GOAL_CONTRIBUTION_CATEGORY_NAME,
} from '../lib/categoryRegistry';
import { formatMoney, getCurrencyPrefix, getTodayLocalIso } from '../lib/currency';
import type {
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
  scopedGoals: SavingsGoal[];
  onCreateQuickGoal?: (draft: {
    title: string;
    targetAmount: number;
    targetDate?: string;
    scope: SpaceKind;
    householdId?: string;
  }) => SavingsGoal;
  onSaveCustomCategory: (
    draft: Omit<UserCategory, 'id'>,
    existingId?: string
  ) => { error?: string; saved?: UserCategory };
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

  const handleSaveCategoryForm = () => {
    const trimmed = catNameInput.trim();
    if (!trimmed) {
      setCatError('Enter a category name.');
      return;
    }
    const result = onSaveCustomCategory(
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

  const handleCreateInlineGoal = () => {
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
      const created = onCreateQuickGoal({
        title: trimmed,
        targetAmount: Math.round(targetNum),
        targetDate: quickGoalDate.trim() || undefined,
        scope: quickGoalScope,
        householdId: quickGoalScope === 'household' ? targetQuickHh : undefined,
      });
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
          amount: Math.round(num),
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
        amount: Math.round(num),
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
            background: '#F4F3EE',
            padding: 4,
            borderRadius: 10,
            border: '1px solid #E7E5DE',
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
              background: kind === 'expense' ? '#FFFFFF' : 'transparent',
              color: kind === 'expense' ? '#A75848' : '#56655E',
              boxShadow: kind === 'expense' ? '0 1px 2px rgba(26,41,34,0.06)' : 'none',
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
              background: kind === 'income' ? '#FFFFFF' : 'transparent',
              color: kind === 'income' ? '#1F5744' : '#56655E',
              boxShadow: kind === 'income' ? '0 1px 2px rgba(26,41,34,0.06)' : 'none',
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
              background: kind === 'goal_contribution' ? '#FFFFFF' : 'transparent',
              color: kind === 'goal_contribution' ? '#2B8073' : '#56655E',
              boxShadow: kind === 'goal_contribution' ? '0 1px 2px rgba(26,41,34,0.06)' : 'none',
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
                    min={1}
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="0"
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
                        color: '#1F5744',
                        padding: '2px 7px',
                        borderRadius: 6,
                        background: '#E8F1EC',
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
                  <div style={{ fontSize: 12.5, color: '#56655E' }}>
                    No goals yet. Create one below to set money aside.
                  </div>
                )}

                {quickGoalOpen && onCreateQuickGoal && (
                  <div
                    style={{
                      marginTop: 8,
                      padding: 12,
                      borderRadius: 10,
                      background: '#F4F3EE',
                      border: '1px solid #D5D2C8',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 8,
                    }}
                  >
                    <div style={{ fontSize: 12.5, fontWeight: 700, color: '#1A2922' }}>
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
                        min={1}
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
                              ? '1px solid #1F5744'
                              : '1px solid #D5D2C8',
                          background: quickGoalScope === 'personal' ? '#E8F1EC' : '#FFFFFF',
                          color: quickGoalScope === 'personal' ? '#1F5744' : '#56655E',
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
                              ? '1px solid #C7983E'
                              : '1px solid #D5D2C8',
                          background: quickGoalScope === 'household' ? '#F7F1E2' : '#FFFFFF',
                          color: quickGoalScope === 'household' ? '#8A651D' : '#56655E',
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
                      <div style={{ fontSize: 12, color: '#A75848' }}>{quickGoalError}</div>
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
                    min={1}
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
                    color: '#1F5744',
                    padding: '2px 6px',
                    borderRadius: 6,
                    background: '#E8F1EC',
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
                        border: selected ? '1px solid #1F5744' : '1px solid #E7E5DE',
                        background: selected ? '#E8F1EC' : '#FAFAF7',
                        color: selected ? '#1F5744' : '#1A2922',
                        fontSize: 12,
                        fontWeight: selected ? 600 : 500,
                        textAlign: 'left',
                        lineHeight: 1.25,
                        whiteSpace: 'normal',
                      }}
                    >
                      <IconComp size={14} color={c.color} style={{ flexShrink: 0 }} />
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
                        border: selected ? '1px solid #1F5744' : '1px solid #E7E5DE',
                        background: selected ? '#E8F1EC' : '#FAFAF7',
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
                          color: selected ? '#1F5744' : '#1A2922',
                          fontSize: 12,
                          fontWeight: selected ? 600 : 500,
                          textAlign: 'left',
                          lineHeight: 1.25,
                          whiteSpace: 'normal',
                          minWidth: 0,
                        }}
                      >
                        <IconComp size={14} color={c.color} style={{ flexShrink: 0 }} />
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
                          style={{ padding: 3, color: '#56655E', borderRadius: 4 }}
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
                            style={{ padding: 3, color: '#7D8B84', borderRadius: 4 }}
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
                    border: '1px dashed #1F5744',
                    background: 'transparent',
                    color: '#1F5744',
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
                    background: '#F4F3EE',
                    border: '1px solid #D5D2C8',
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
                      color: '#1A2922',
                    }}
                  >
                    <span>{editingCatId ? 'Edit custom category' : 'New custom category'}</span>
                    <button
                      type="button"
                      onClick={() => setCatFormOpen(false)}
                      aria-label="Close category form"
                      style={{ color: '#56655E', padding: 2 }}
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
                              border: active ? '1.5px solid #1F5744' : '1px solid #D5D2C8',
                              background: active ? '#E8F1EC' : '#FFFFFF',
                              color: active ? catColorInput : '#1A2922',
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
                              background: sw.hex,
                              border: active ? '2px solid #1A2922' : '2px solid #FFFFFF',
                              boxShadow: active ? '0 0 0 1px #1A2922' : '0 0 0 1px #D5D2C8',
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

                  {catError && <div style={{ fontSize: 12, color: '#A75848' }}>{catError}</div>}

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
                  <Lock size={14} color="#56655E" />
                  <span>Personal</span>
                </div>
                <div style={{ fontSize: 11.5, color: '#56655E', marginTop: 3 }}>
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
                  <Users size={14} color="#1F5744" />
                  <span>Shared</span>
                </div>
                <div style={{ fontSize: 11.5, color: '#56655E', marginTop: 3 }}>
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
                  background: '#E8F1EC',
                  border: '1px solid #CDE0D5',
                  display: 'flex',
                  gap: 8,
                  fontSize: 12,
                  color: '#1A2922',
                  lineHeight: 1.4,
                }}
              >
                <Info size={15} color="#1F5744" style={{ flexShrink: 0, marginTop: 1 }} />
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

          {error && <div style={{ fontSize: 12.5, color: '#A75848' }}>{error}</div>}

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

interface HouseholdActionModalProps {
  open: boolean;
  onClose: () => void;
  onCreate: (name: string, country: CountryCode, currency: CurrencyCode) => void;
  onJoinByCode: (inviteCode: string) => string | null;
}

export function HouseholdActionModal({
  open,
  onClose,
  onCreate,
  onJoinByCode,
}: HouseholdActionModalProps) {
  const [mode, setMode] = useState<'create' | 'join'>('create');
  const [name, setName] = useState('');
  const [country, setCountry] = useState<CountryCode>('CA');
  const [currency, setCurrency] = useState<CurrencyCode>('CAD');
  const [inviteCode, setInviteCode] = useState('');
  const [joinError, setJoinError] = useState<string | null>(null);

  if (!open) return null;

  const handleCountryChange = (nextCountry: CountryCode) => {
    setCountry(nextCountry);
    setCurrency(nextCountry === 'IN' ? 'INR' : 'CAD');
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onCreate(name.trim(), country, currency);
    setName('');
    onClose();
  };

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteCode.trim()) return;
    const err = onJoinByCode(inviteCode.trim());
    if (err) {
      setJoinError(err);
      return;
    }
    setInviteCode('');
    setJoinError(null);
    onClose();
  };

  return (
    <div className={styles.overlay} role="dialog" aria-modal="true" aria-label="Create or join a household">
      <div className={styles.dialog}>
        <div className={styles.header}>
          <div>
            <h2 className={styles.title}>Create or join a household</h2>
            <p className={styles.subtitle}>
              Households are optional shared spaces. Your personal transactions stay private unless
              you share them.
            </p>
          </div>
          <button type="button" className={styles.closeBtn} onClick={onClose} aria-label="Close">
            <X size={17} />
          </button>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: 8,
            background: '#F4F3EE',
            padding: 4,
            borderRadius: 10,
            border: '1px solid #E7E5DE',
          }}
        >
          <button
            type="button"
            onClick={() => setMode('create')}
            style={{
              padding: '7px 10px',
              borderRadius: 7.5,
              fontSize: 13,
              fontWeight: 600,
              background: mode === 'create' ? '#FFFFFF' : 'transparent',
              color: mode === 'create' ? '#1F5744' : '#56655E',
            }}
          >
            Create household
          </button>
          <button
            type="button"
            onClick={() => setMode('join')}
            style={{
              padding: '7px 10px',
              borderRadius: 7.5,
              fontSize: 13,
              fontWeight: 600,
              background: mode === 'join' ? '#FFFFFF' : 'transparent',
              color: mode === 'join' ? '#1F5744' : '#56655E',
            }}
          >
            Join with invite
          </button>
        </div>

        {mode === 'create' ? (
          <form className={styles.form} onSubmit={handleCreateSubmit}>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="hh-name">
                Household name
              </label>
              <input
                id="hh-name"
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
                  Household currency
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

            <div className={styles.footer}>
              <button type="button" className={shared.secondaryBtn} onClick={onClose}>
                Cancel
              </button>
              <button type="submit" className={shared.primaryBtn}>
                Create household
              </button>
            </div>
          </form>
        ) : (
          <form className={styles.form} onSubmit={handleJoinSubmit}>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="hh-invite-code">
                Invitation link or household name
              </label>
              <input
                id="hh-invite-code"
                className={styles.input}
                type="text"
                required
                value={inviteCode}
                onChange={(e) => {
                  setInviteCode(e.target.value);
                  setJoinError(null);
                }}
                placeholder="e.g. hh-patel or https://nestwise.app/join/..."
              />
            </div>
            {joinError && <div style={{ fontSize: 12.5, color: '#A75848' }}>{joinError}</div>}
            <div className={styles.footer}>
              <button type="button" className={shared.secondaryBtn} onClick={onClose}>
                Cancel
              </button>
              <button type="submit" className={shared.primaryBtn}>
                Join household
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

interface InviteMemberModalProps {
  open: boolean;
  onClose: () => void;
  household: Household;
  currentUser: Member;
  invitations: Invitation[];
  onSendInvite: (email: string, role: 'member' | 'owner') => void;
  onAcceptInvite: (invitationId: string) => void;
  onRemoveMember: (memberId: string) => void;
}

export function InviteMemberModal({
  open,
  onClose,
  household,
  currentUser,
  invitations,
  onSendInvite,
  onAcceptInvite,
  onRemoveMember,
}: InviteMemberModalProps) {
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'member' | 'owner'>('member');
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const myMemberRecord = household.members.find((m) => m.id === currentUser.id);
  const isOwner = myMemberRecord?.role === 'owner';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !isOwner) return;
    onSendInvite(email.trim(), role);
    setEmail('');
  };

  const handleCopy = () => {
    navigator.clipboard?.writeText(`https://nestwise.app/join/${household.id}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className={styles.overlay} role="dialog" aria-modal="true" aria-label="Household members and invites">
      <div className={styles.dialog}>
        <div className={styles.header}>
          <div>
            <h2 className={styles.title}>Members &amp; invitations</h2>
            <p className={styles.subtitle}>
              Invitees must accept before seeing {household.name}’s shared finances. Personal
              transactions remain private.
            </p>
          </div>
          <button type="button" className={styles.closeBtn} onClick={onClose} aria-label="Close">
            <X size={17} />
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: '#56655E' }}>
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
                background: '#F4F3EE',
                fontSize: 12.5,
              }}
            >
              <div>
                <strong style={{ color: '#1A2922' }}>{m.name}</strong>
                <span style={{ color: '#7D8B84', marginLeft: 6 }}>({m.role})</span>
              </div>
              {isOwner && m.id !== currentUser.id && (
                <button
                  type="button"
                  onClick={() => onRemoveMember(m.id)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    color: '#A75848',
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
                Invite by email
              </label>
              <input
                id="invite-email"
                className={styles.input}
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="partner@example.com"
              />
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
                <option value="owner">Owner — manage household settings &amp; members</option>
              </select>
            </div>

            <div className={styles.footer} style={{ justifyContent: 'space-between' }}>
              <button type="button" className={shared.secondaryBtn} onClick={handleCopy}>
                {copied ? <Check size={14} color="#1F5744" /> : <Copy size={14} />}
                <span>{copied ? 'Invite link copied' : 'Copy invite link'}</span>
              </button>
              <button type="submit" className={shared.primaryBtn}>
                Send invite
              </button>
            </div>
          </form>
        ) : (
          <p style={{ fontSize: 12.5, color: '#56655E' }}>
            Only the household owner can send invitations or remove members.
          </p>
        )}

        {invitations.length > 0 && (
          <div style={{ borderTop: '1px solid #EFEDE7', paddingTop: 12 }}>
            <div style={{ fontSize: 12, fontWeight: 600, color: '#56655E', marginBottom: 8 }}>
              Pending invitations
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {invitations.map((inv) => (
                <div
                  key={inv.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    padding: '8px 10px',
                    borderRadius: 8,
                    background: '#F4F3EE',
                    fontSize: 12.5,
                  }}
                >
                  <div style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {inv.email}
                  </div>
                  <button
                    type="button"
                    onClick={() => onAcceptInvite(inv.id)}
                    style={{
                      fontSize: 12,
                      fontWeight: 600,
                      color: '#1F5744',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    Accept invite
                  </button>
                </div>
              ))}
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
  onAddGoal: (goal: Omit<SavingsGoal, 'id'>) => void;
}

export function NewGoalModal({
  open,
  onClose,
  space,
  households,
  activeHousehold,
  currentUser,
  currency,
  onAddGoal,
}: NewGoalModalProps) {
  const [title, setTitle] = useState('');
  const [target, setTarget] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [visibility, setVisibility] = useState<Visibility>(
    space === 'household' && activeHousehold ? 'shared' : 'personal'
  );
  const [targetHouseholdId, setTargetHouseholdId] = useState(
    activeHousehold?.id ?? households[0]?.id ?? ''
  );

  if (!open) return null;

  const hasHousehold = households.length > 0;
  const targetHousehold = households.find((h) => h.id === targetHouseholdId) ?? households[0];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const targetNum = Number(target);
    if (!title.trim() || !targetNum || targetNum <= 0) return;
    if (visibility === 'shared' && !targetHousehold) return;

    onAddGoal({
      householdId: visibility === 'shared' ? targetHousehold?.id : undefined,
      ownerId: currentUser.id,
      scope: visibility === 'shared' ? 'household' : 'personal',
      title: title.trim(),
      targetAmount: Math.round(targetNum),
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
    <div className={styles.overlay} role="dialog" aria-modal="true" aria-label="Create a goal">
      <div className={styles.dialog}>
        <div className={styles.header}>
          <div>
            <h2 className={styles.title}>Create a goal</h2>
            <p className={styles.subtitle}>
              Keep a goal private or share it with a household or group ({currency}).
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
                min={1}
                required
                value={target}
                onChange={(e) => setTarget(e.target.value)}
                placeholder="3500"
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
                  <Lock size={14} color="#56655E" />
                  <span>Private</span>
                </div>
                <div style={{ fontSize: 11.5, color: '#56655E', marginTop: 3 }}>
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
                  <Users size={14} color="#1F5744" />
                  <span>Shared</span>
                </div>
                <div style={{ fontSize: 11.5, color: '#56655E', marginTop: 3 }}>
                  {hasHousehold ? 'Share with household / group' : 'Join a household first'}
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

          <div className={styles.footer}>
            <button type="button" className={shared.secondaryBtn} onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className={shared.primaryBtn}>
              Create goal
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

const WIDGET_LABELS: Record<OverviewWidgetId, { title: string; desc: string }> = {
  summary: {
    title: 'Key figures',
    desc: 'Income, expenses, and savings for the selected period',
  },
  expense_pie: {
    title: 'Category breakdown',
    desc: 'Expenses by category and goal contributions',
  },
  recent_tx: {
    title: 'Recent expenses & goals',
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
  splits_preview: {
    title: 'Shared split balances',
    desc: 'Net balances across household expense groups',
  },
};

interface CustomizeOverviewModalProps {
  open: boolean;
  onClose: () => void;
  space: SpaceKind;
  widgets: OverviewWidgetConfig[];
  onToggleWidget: (id: OverviewWidgetId) => void;
  onMoveWidget: (id: OverviewWidgetId, direction: 'up' | 'down') => void;
  onResetWidgets: () => void;
}

export function CustomizeOverviewModal({
  open,
  onClose,
  space,
  widgets,
  onToggleWidget,
  onMoveWidget,
  onResetWidgets,
}: CustomizeOverviewModalProps) {
  if (!open) return null;

  const available = widgets.filter((w) => space === 'household' || w.id !== 'splits_preview');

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
                  border: '1px solid #E7E5DE',
                  background: w.enabled ? '#FAFAF7' : '#F4F3EE',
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
                    <div style={{ fontSize: 13.5, fontWeight: 600, color: '#1A2922' }}>
                      {meta.title}
                    </div>
                    <div style={{ fontSize: 12, color: '#7D8B84' }}>{meta.desc}</div>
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
                      border: '1px solid #E7E5DE',
                      background: '#FFFFFF',
                      display: 'grid',
                      placeItems: 'center',
                      color: idx === 0 ? '#C7C4BA' : '#56655E',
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
                      border: '1px solid #E7E5DE',
                      background: '#FFFFFF',
                      display: 'grid',
                      placeItems: 'center',
                      color: idx === available.length - 1 ? '#C7C4BA' : '#56655E',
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
            background: '#F4F3EE',
            border: '1px solid #E7E5DE',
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
              background: '#E8F1EC',
              border: '1px solid #CDE0D5',
              display: 'flex',
              gap: 8,
              fontSize: 12.5,
              color: '#1A2922',
              lineHeight: 1.4,
            }}
          >
            <Info size={16} color="#1F5744" style={{ flexShrink: 0, marginTop: 1 }} />
            <span>
              All members of <strong>{targetHousehold.name}</strong> (
              {targetHousehold.members.map((m) => m.firstName).join(', ')}) will be able to see this
              transaction, and it will be included in household totals.
            </span>
          </div>
        ) : (
          <p style={{ fontSize: 12.5, color: '#A75848' }}>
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
