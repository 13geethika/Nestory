import { useState } from 'react';
import { Check, Copy, Info, Lock, Trash2, Users, X } from 'lucide-react';
import { getCurrencyPrefix } from '../lib/currency';
import type {
  CountryCode,
  CurrencyCode,
  GoalContribution,
  Household,
  Invitation,
  Member,
  MonthKey,
  PaymentMethod,
  SavingsGoal,
  Transaction,
  TransactionKind,
  ViewMode,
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

const EXPENSE_CATEGORIES = [
  'Home & bills',
  'Groceries',
  'Subscriptions & utilities',
  'Transport',
  'Eating out',
  'Household & wellness',
  'Personal & gear',
  'Other',
];

const INCOME_CATEGORIES = ['Salary', 'Consulting', 'Freelance', 'Gift', 'Other'];

function inferMonthKey(isoDate: string, fallback: MonthKey): MonthKey {
  if (isoDate.startsWith('2026-10')) return '2026-10';
  if (isoDate.startsWith('2026-09')) return '2026-09';
  if (isoDate.startsWith('2026-11')) return '2026-11';
  return fallback;
}

interface TransactionModalProps {
  open: boolean;
  onClose: () => void;
  household: Household;
  currentUser: Member;
  currency: CurrencyCode;
  selectedMonth: MonthKey;
  editingTx: Transaction | null;
  onSave: (tx: Omit<Transaction, 'id'>, existingId?: string) => void;
}

export function TransactionModal({
  open,
  onClose,
  household,
  currentUser,
  currency,
  selectedMonth,
  editingTx,
  onSave,
}: TransactionModalProps) {
  const defaultDate =
    selectedMonth === '2026-10'
      ? '2026-10-28'
      : selectedMonth === '2026-09'
        ? '2026-09-25'
        : '2026-11-29';

  const [title, setTitle] = useState(editingTx?.title ?? '');
  const [amount, setAmount] = useState(editingTx ? String(editingTx.amount) : '');
  const [kind, setKind] = useState<TransactionKind>(editingTx?.kind ?? 'expense');
  const [category, setCategory] = useState(
    editingTx
      ? editingTx.category
      : 'Groceries'
  );
  const [occurredOn, setOccurredOn] = useState(editingTx?.occurredOn ?? defaultDate);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    editingTx?.paymentMethod ?? (currency === 'INR' ? 'UPI' : 'Debit or credit card')
  );
  // PERSONAL-07: Personal entries are private by default
  const [visibility, setVisibility] = useState<Visibility>(editingTx?.visibility ?? 'private');
  const [note, setNote] = useState(editingTx?.note ?? '');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    const num = Number(amount);
    if (!title.trim()) {
      setError('Please enter a title or description.');
      return;
    }
    if (!num || num <= 0) {
      setError('Please enter an amount greater than 0.');
      return;
    }

    setSubmitting(true);
    onSave(
      {
        householdId: household.id,
        monthKey: inferMonthKey(occurredOn, selectedMonth),
        occurredOn,
        title: title.trim(),
        category: kind === 'income' ? 'Income' : category,
        kind,
        visibility,
        payerId: editingTx ? editingTx.payerId : currentUser.id,
        payerName: editingTx ? editingTx.payerName : currentUser.firstName,
        amount: Math.round(num),
        paymentMethod,
        note: note.trim() || undefined,
      },
      editingTx?.id
    );
    setSubmitting(false);
    onClose();
  };

  const coMembers = household.members.map((m) => m.firstName).join(', ');

  return (
    <div className={styles.overlay} role="dialog" aria-modal="true" aria-label="Transaction form">
      <div className={styles.dialog}>
        <div className={styles.header}>
          <div>
            <h2 className={styles.title}>
              {editingTx ? 'Edit entry' : kind === 'income' ? 'Income' : 'Expense'}
            </h2>
            <p className={styles.subtitle}>
              Manual tracking only. Private by default unless shared with {household.name}.
            </p>
          </div>
          <button type="button" className={styles.closeBtn} onClick={onClose} aria-label="Close">
            <X size={17} />
          </button>
        </div>

        {/* Income | Expense segmented switcher matching mobile Image 3 */}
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
            onClick={() => {
              setKind('income');
              setCategory('Salary');
            }}
            style={{
              padding: '7px 10px',
              borderRadius: 7.5,
              fontSize: 13,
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
              setKind('expense');
              setCategory('Groceries');
            }}
            style={{
              padding: '7px 10px',
              borderRadius: 7.5,
              fontSize: 13,
              fontWeight: 600,
              background: kind === 'expense' ? '#FFFFFF' : 'transparent',
              color: kind === 'expense' ? '#A75848' : '#56655E',
              boxShadow: kind === 'expense' ? '0 1px 2px rgba(26,41,34,0.06)' : 'none',
            }}
          >
            Expense
          </button>
        </div>

        <form className={styles.form} onSubmit={handleSubmit}>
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
                placeholder="125"
              />
            </div>
          </div>

          <div className={styles.field}>
            <span className={styles.label}>Category</span>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                gap: 6,
              }}
            >
              {(kind === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES).map((c) => {
                const selected = category === c;
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCategory(c)}
                    style={{
                      padding: '7px 6px',
                      borderRadius: 8,
                      border: selected ? '1px solid #1F5744' : '1px solid #E7E5DE',
                      background: selected ? '#E8F1EC' : '#FAFAF7',
                      color: selected ? '#1F5744' : '#1A2922',
                      fontSize: 11.5,
                      fontWeight: selected ? 600 : 500,
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                    title={c}
                  >
                    {c}
                  </button>
                );
              })}
            </div>
          </div>

          <div className={styles.twoCol}>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="tx-method">
                Account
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
                placeholder="e.g. Farm Boy groceries"
              />
            </div>
          </div>

          <div className={styles.field}>
            <span className={styles.label}>Visibility (Private by default)</span>
            <div className={styles.visibilityRow}>
              <button
                type="button"
                onClick={() => setVisibility('private')}
                className={`${styles.visibilityOption} ${
                  visibility === 'private' ? styles.visibilityOptionActive : ''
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
                onClick={() => setVisibility('shared')}
                className={`${styles.visibilityOption} ${
                  visibility === 'shared' ? styles.visibilityOptionActive : ''
                }`}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600 }}>
                  <Users size={14} color="#1F5744" />
                  <span>Shared with household</span>
                </div>
                <div style={{ fontSize: 11.5, color: '#56655E', marginTop: 3 }}>
                  Included in {household.name}
                </div>
              </button>
            </div>
          </div>

          {visibility === 'shared' && (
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
                All members of <strong>{household.name}</strong> ({coMembers}) will be able to see
                this {kind} and it will update shared household totals.
              </span>
            </div>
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
              placeholder="Optional note (kept in the language you enter)"
            />
          </div>

          {error && <div style={{ fontSize: 12.5, color: '#A75848' }}>{error}</div>}

          <div className={styles.footer}>
            <button type="button" className={shared.secondaryBtn} onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className={shared.primaryBtn} disabled={submitting}>
              {submitting ? 'Saving...' : editingTx ? 'Update entry' : 'Save entry'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface CreateHouseholdModalProps {
  open: boolean;
  onClose: () => void;
  onCreate: (name: string, country: CountryCode, currency: CurrencyCode) => void;
}

export function CreateHouseholdModal({ open, onClose, onCreate }: CreateHouseholdModalProps) {
  const [name, setName] = useState('');
  const [country, setCountry] = useState<CountryCode>('CA');
  const [currency, setCurrency] = useState<CurrencyCode>('CAD');

  if (!open) return null;

  const handleCountryChange = (nextCountry: CountryCode) => {
    setCountry(nextCountry);
    setCurrency(nextCountry === 'IN' ? 'INR' : 'CAD');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onCreate(name.trim(), country, currency);
    setName('');
    onClose();
  };

  return (
    <div className={styles.overlay} role="dialog" aria-modal="true" aria-label="Create household">
      <div className={styles.dialog}>
        <div className={styles.header}>
          <div>
            <h2 className={styles.title}>Create a household</h2>
            <p className={styles.subtitle}>
              Country sets the suggested currency, which you can customize anytime.
            </p>
          </div>
          <button type="button" className={styles.closeBtn} onClick={onClose} aria-label="Close">
            <X size={17} />
          </button>
        </div>

        <form className={styles.form} onSubmit={handleSubmit}>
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
                Primary currency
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

  const isOwner = currentUser.role === 'owner';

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
              Invitees must accept before seeing {household.name}’s shared totals. Private items
              stay private.
            </p>
          </div>
          <button type="button" className={styles.closeBtn} onClick={onClose} aria-label="Close">
            <X size={17} />
          </button>
        </div>

        {/* Current members */}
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
  householdId: string;
  currentUser: Member;
  currency: CurrencyCode;
  viewMode: ViewMode;
  onAddGoal: (goal: Omit<SavingsGoal, 'id'>) => void;
}

export function NewGoalModal({
  open,
  onClose,
  householdId,
  currentUser,
  currency,
  viewMode,
  onAddGoal,
}: NewGoalModalProps) {
  const [title, setTitle] = useState('');
  const [target, setTarget] = useState('');
  const [initialAmount, setInitialAmount] = useState('0');
  const [targetDate, setTargetDate] = useState('2027-06-30');
  const [scope, setScope] = useState<ViewMode>(viewMode);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const targetNum = Number(target);
    const startNum = Number(initialAmount) || 0;
    if (!title.trim() || !targetNum || targetNum <= 0) return;

    const contributions: GoalContribution[] =
      startNum > 0
        ? [
            {
              id: `gc-${Date.now()}`,
              memberId: currentUser.id,
              memberName: currentUser.firstName,
              amount: Math.round(startNum),
              dateIso: '2026-11-29',
              note: 'Initial contribution',
            },
          ]
        : [];

    onAddGoal({
      householdId,
      ownerId: currentUser.id,
      scope,
      title: title.trim(),
      targetAmount: Math.round(targetNum),
      targetDate,
      contributions,
    });

    setTitle('');
    setTarget('');
    setInitialAmount('0');
    onClose();
  };

  return (
    <div className={styles.overlay} role="dialog" aria-modal="true" aria-label="New savings goal">
      <div className={styles.dialog}>
        <div className={styles.header}>
          <div>
            <h2 className={styles.title}>New savings goal</h2>
            <p className={styles.subtitle}>
              Tracking goal in {currency}. Nestwise does not hold or transfer money.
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
              placeholder="e.g. Family vacation fund"
            />
          </div>

          <div className={styles.twoCol}>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="goal-target">
                Target ({getCurrencyPrefix(currency)})
              </label>
              <input
                id="goal-target"
                className={styles.input}
                type="number"
                min={1}
                required
                value={target}
                onChange={(e) => setTarget(e.target.value)}
                placeholder="4000"
              />
            </div>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="goal-current">
                Starting amount ({getCurrencyPrefix(currency)})
              </label>
              <input
                id="goal-current"
                className={styles.input}
                type="number"
                min={0}
                value={initialAmount}
                onChange={(e) => setInitialAmount(e.target.value)}
              />
            </div>
          </div>

          <div className={styles.twoCol}>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="goal-date">
                Target date
              </label>
              <input
                id="goal-date"
                className={styles.input}
                type="date"
                required
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
              />
            </div>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="goal-scope">
                Visibility
              </label>
              <select
                id="goal-scope"
                className={styles.select}
                value={scope}
                onChange={(e) => setScope(e.target.value as ViewMode)}
              >
                <option value="household">Shared with household</option>
                <option value="personal">Private personal goal</option>
              </select>
            </div>
          </div>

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
