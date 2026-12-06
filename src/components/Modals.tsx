import { useState } from 'react';
import { ArrowDown, ArrowUp, Check, Copy, Info, Lock, RotateCcw, Trash2, Users, X } from 'lucide-react';
import { formatMoney, getCurrencyPrefix, getTodayLocalIso } from '../lib/currency';
import type {
  CountryCode,
  CurrencyCode,
  GoalContribution,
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
  if (isoDate.startsWith('2026-12')) return '2026-12';
  if (isoDate.startsWith('2026-10')) return '2026-10';
  if (isoDate.startsWith('2026-09')) return '2026-09';
  if (isoDate.startsWith('2026-11')) return '2026-11';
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
  onSave,
}: TransactionModalProps) {
  const defaultDate = getTodayLocalIso();

  const defaultVisibility: Visibility =
    editingTx?.visibility ?? (space === 'household' && activeHousehold ? 'shared' : 'personal');

  const [title, setTitle] = useState(editingTx?.title ?? '');
  const [amount, setAmount] = useState(editingTx ? String(editingTx.amount) : '');
  const [kind, setKind] = useState<TransactionKind>(editingTx?.kind ?? 'expense');
  const [category, setCategory] = useState(editingTx ? editingTx.category : 'Groceries');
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

  if (!open) return null;

  const targetHousehold = households.find((h) => h.id === targetHouseholdId) ?? households[0];
  const hasHousehold = households.length > 0;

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
        title: title.trim(),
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
              Personal by default. Share with a household only when you choose.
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
                placeholder="0.00"
              />
            </div>
          </div>

          <div className={styles.field}>
            <span className={styles.label}>Category</span>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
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
                    {c}
                  </button>
                );
              })}
            </div>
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
  householdId?: string;
  currentUser: Member;
  currency: CurrencyCode;
  onAddGoal: (goal: Omit<SavingsGoal, 'id'>) => void;
}

export function NewGoalModal({
  open,
  onClose,
  space,
  householdId,
  currentUser,
  currency,
  onAddGoal,
}: NewGoalModalProps) {
  const [title, setTitle] = useState('');
  const [target, setTarget] = useState('');
  const [initialAmount, setInitialAmount] = useState('0');
  const [targetDate, setTargetDate] = useState('2027-06-30');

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
      householdId: space === 'household' ? householdId : undefined,
      ownerId: currentUser.id,
      scope: space,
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
              {space === 'personal'
                ? `Private goal in ${currency}. Only visible to you.`
                : `Shared household goal in ${currency}.`}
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
              placeholder="e.g. Emergency reserve"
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
    desc: 'Income, spending, and money left to plan',
  },
  expense_pie: {
    title: 'Expense breakdown',
    desc: 'Compact category donut chart with top categories',
  },
  recent_tx: {
    title: 'Recent transactions',
    desc: 'Latest 3 entries with Personal / Shared labels',
  },
  budget_preview: {
    title: 'Budget snapshot',
    desc: 'Compact preview of your top 2 budget categories',
  },
  goal_preview: {
    title: 'Savings goal snapshot',
    desc: 'Progress on your next savings goal',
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
