import { useState } from 'react';
import { Check, Copy, Lock, ShieldCheck, Users, X } from 'lucide-react';
import { convertToCad, getCurrencyPrefix } from '../lib/currency';
import type {
  CurrencyCode,
  Household,
  Invitation,
  Member,
  MonthKey,
  SavingsGoal,
  Transaction,
  TransactionKind,
  ViewMode,
  Visibility,
} from '../types/finance';
import shared from './SharedStyles.module.css';
import styles from './Modals.module.css';

interface AddTransactionModalProps {
  open: boolean;
  onClose: () => void;
  household: Household;
  currentUser: Member;
  currency: CurrencyCode;
  selectedMonth: MonthKey;
  onAdd: (tx: Omit<Transaction, 'id'>) => void;
}

export function AddTransactionModal({
  open,
  onClose,
  household,
  currentUser,
  currency,
  selectedMonth,
  onAdd,
}: AddTransactionModalProps) {
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [kind, setKind] = useState<TransactionKind>('expense');
  const [category, setCategory] = useState('Groceries');
  const [visibility, setVisibility] = useState<Visibility>('shared');
  const [note, setNote] = useState('');

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(amount);
    if (!title.trim() || !num || num <= 0) return;

    const monthDayMap: Record<MonthKey, { dateLabel: string; occurredOn: string }> = {
      '2026-11': { dateLabel: 'Nov 29', occurredOn: '2026-11-29' },
      '2026-10': { dateLabel: 'Oct 30', occurredOn: '2026-10-30' },
      '2026-09': { dateLabel: 'Sep 28', occurredOn: '2026-09-28' },
    };
    const dateInfo = monthDayMap[selectedMonth];

    onAdd({
      householdId: household.id,
      monthKey: selectedMonth,
      dateLabel: dateInfo.dateLabel,
      occurredOn: dateInfo.occurredOn,
      title: title.trim(),
      category: kind === 'income' ? 'Income' : category,
      kind,
      visibility,
      payerId: currentUser.id,
      payerName: currentUser.firstName,
      amountCad: convertToCad(num, currency),
      note: note.trim() || undefined,
    });

    setTitle('');
    setAmount('');
    setNote('');
    onClose();
  };

  return (
    <div className={styles.overlay} role="dialog" aria-modal="true" aria-label="Add transaction">
      <div className={styles.dialog}>
        <div className={styles.header}>
          <div>
            <h2 className={styles.title}>Add transaction</h2>
            <p className={styles.subtitle}>
              Choose whether this entry stays personal or appears in {household.name}.
            </p>
          </div>
          <button type="button" className={styles.closeBtn} onClick={onClose} aria-label="Close">
            <X size={17} />
          </button>
        </div>

        <form className={styles.form} onSubmit={handleSubmit}>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="tx-title">
              Description
            </label>
            <input
              id="tx-title"
              className={styles.input}
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Whole Foods market or Freelance invoice"
            />
          </div>

          <div className={styles.twoCol}>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="tx-kind">
                Type
              </label>
              <select
                id="tx-kind"
                className={styles.select}
                value={kind}
                onChange={(e) => setKind(e.target.value as TransactionKind)}
              >
                <option value="expense">Expense</option>
                <option value="income">Income</option>
              </select>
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

          {kind === 'expense' && (
            <div className={styles.field}>
              <label className={styles.label} htmlFor="tx-cat">
                Category
              </label>
              <select
                id="tx-cat"
                className={styles.select}
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                <option value="Home & bills">Home &amp; bills</option>
                <option value="Groceries">Groceries</option>
                <option value="Transport">Transport</option>
                <option value="Eating out">Eating out</option>
                <option value="Household & wellness">Household &amp; wellness</option>
              </select>
            </div>
          )}

          <div className={styles.field}>
            <span className={styles.label}>Visibility</span>
            <div className={styles.visibilityRow}>
              <button
                type="button"
                onClick={() => setVisibility('shared')}
                className={`${styles.visibilityOption} ${
                  visibility === 'shared' ? styles.visibilityOptionActive : ''
                }`}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600 }}>
                  <Users size={14} color="#1F5744" />
                  <span>Shared</span>
                </div>
                <div style={{ fontSize: 11.5, color: '#56655E', marginTop: 3 }}>
                  Visible in {household.name}
                </div>
              </button>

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
            </div>
          </div>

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
              placeholder="Optional context for you or your partner"
            />
          </div>

          <div className={styles.footer}>
            <button type="button" className={shared.secondaryBtn} onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className={shared.primaryBtn}>
              Save transaction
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
  invitations: Invitation[];
  onSendInvite: (email: string, role: 'member' | 'owner') => void;
}

export function InviteMemberModal({
  open,
  onClose,
  household,
  invitations,
  onSendInvite,
}: InviteMemberModalProps) {
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'member' | 'owner'>('member');
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    onSendInvite(email.trim(), role);
    setEmail('');
  };

  const handleCopy = () => {
    navigator.clipboard?.writeText(`https://nestwise.app/join/${household.id}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className={styles.overlay} role="dialog" aria-modal="true" aria-label="Invite member">
      <div className={styles.dialog}>
        <div className={styles.header}>
          <div>
            <h2 className={styles.title}>Invite a member</h2>
            <p className={styles.subtitle}>
              Add someone to {household.name}. Personal items stay private unless shared.
            </p>
          </div>
          <button type="button" className={styles.closeBtn} onClick={onClose} aria-label="Close">
            <X size={17} />
          </button>
        </div>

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
              onChange={(e) => setEmail(e.target.value)}
              placeholder="partner@example.com"
            />
          </div>

          <div className={styles.field}>
            <label className={styles.label} htmlFor="invite-role">
              Access level
            </label>
            <select
              id="invite-role"
              className={styles.select}
              value={role}
              onChange={(e) => setRole(e.target.value as 'member' | 'owner')}
            >
              <option value="member">Member — view shared space &amp; add transactions</option>
              <option value="owner">Co-owner — manage budgets, goals &amp; invites</option>
            </select>
          </div>

          <div className={styles.footer} style={{ justifyContent: 'space-between' }}>
            <button type="button" className={shared.secondaryBtn} onClick={handleCopy}>
              {copied ? <Check size={14} color="#1F5744" /> : <Copy size={14} />}
              <span>{copied ? 'Link copied' : 'Copy invite link'}</span>
            </button>
            <button type="submit" className={shared.primaryBtn}>
              Send invite
            </button>
          </div>
        </form>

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
                    padding: '8px 10px',
                    borderRadius: 8,
                    background: '#F4F3EE',
                    fontSize: 12.5,
                  }}
                >
                  <span>{inv.email}</span>
                  <span style={{ color: '#7D8B84', fontSize: 11.5 }}>{inv.sentAtLabel}</span>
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
  currency: CurrencyCode;
  viewMode: ViewMode;
  onAddGoal: (goal: Omit<SavingsGoal, 'id'>) => void;
}

export function NewGoalModal({ open, onClose, currency, viewMode, onAddGoal }: NewGoalModalProps) {
  const [title, setTitle] = useState('');
  const [target, setTarget] = useState('');
  const [current, setCurrent] = useState('0');
  const [dueLabel, setDueLabel] = useState('due in 6 months');

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const targetNum = Number(target);
    const currentNum = Number(current) || 0;
    if (!title.trim() || !targetNum || targetNum <= 0) return;

    onAddGoal({
      title: title.trim(),
      targetCad: convertToCad(targetNum, currency),
      currentCad: convertToCad(currentNum, currency),
      dueLabel: dueLabel.trim() || 'due in 6 months',
      scope: viewMode,
      monthlyContributionCad: Math.max(50, Math.round(convertToCad(targetNum, currency) / 12)),
    });

    setTitle('');
    setTarget('');
    setCurrent('0');
    onClose();
  };

  return (
    <div className={styles.overlay} role="dialog" aria-modal="true" aria-label="New savings goal">
      <div className={styles.dialog}>
        <div className={styles.header}>
          <div>
            <h2 className={styles.title}>New savings goal</h2>
            <p className={styles.subtitle}>
              Adding to {viewMode === 'household' ? 'shared household' : 'personal'} milestones.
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
                Starting balance ({getCurrencyPrefix(currency)})
              </label>
              <input
                id="goal-current"
                className={styles.input}
                type="number"
                min={0}
                value={current}
                onChange={(e) => setCurrent(e.target.value)}
              />
            </div>
          </div>

          <div className={styles.field}>
            <label className={styles.label} htmlFor="goal-due">
              Timeline
            </label>
            <input
              id="goal-due"
              className={styles.input}
              type="text"
              value={dueLabel}
              onChange={(e) => setDueLabel(e.target.value)}
              placeholder="due in 6 months"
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

interface AccountPrivacyModalProps {
  open: boolean;
  onClose: () => void;
  supabaseConfigured: boolean;
  authenticatedEmail: string | null;
  onSignIn: (email: string, password: string) => Promise<string | null>;
  onSignOut: () => Promise<void>;
}

export function AccountPrivacyModal({
  open,
  onClose,
  supabaseConfigured,
  authenticatedEmail,
  onSignIn,
  onSignOut,
}: AccountPrivacyModalProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    const err = await onSignIn(email, password);
    setSubmitting(false);
    if (err) setError(err);
  };

  return (
    <div className={styles.overlay} role="dialog" aria-modal="true" aria-label="Supabase and privacy">
      <div className={styles.dialog}>
        <div className={styles.header}>
          <div>
            <h2 className={styles.title}>Supabase &amp; Privacy</h2>
            <p className={styles.subtitle}>
              PostgreSQL Row Level Security enforces Personal vs. Shared visibility.
            </p>
          </div>
          <button type="button" className={styles.closeBtn} onClick={onClose} aria-label="Close">
            <X size={17} />
          </button>
        </div>

        <div
          style={{
            padding: 12,
            borderRadius: 10,
            background: '#F4F3EE',
            border: '1px solid #E7E5DE',
            display: 'flex',
            gap: 10,
            fontSize: 12.5,
            color: '#56655E',
          }}
        >
          <ShieldCheck size={18} color="#1F5744" style={{ flexShrink: 0, marginTop: 1 }} />
          <div>
            <strong style={{ color: '#1A2922' }}>
              {supabaseConfigured
                ? authenticatedEmail
                  ? `Connected as ${authenticatedEmail}`
                  : 'Supabase configured — ready to sign in'
                : 'Sample data mode active'}
            </strong>
            <div style={{ marginTop: 3 }}>
              {supabaseConfigured
                ? 'Transactions with visibility = personal are isolated to your auth.uid().'
                : 'Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY from .env.example and apply supabase/schema.sql to sync with PostgreSQL.'}
            </div>
          </div>
        </div>

        {supabaseConfigured && !authenticatedEmail && (
          <form className={styles.form} onSubmit={handleLogin}>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="sb-email">
                Email
              </label>
              <input
                id="sb-email"
                className={styles.input}
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="sb-pass">
                Password
              </label>
              <input
                id="sb-pass"
                className={styles.input}
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            {error && <div style={{ fontSize: 12.5, color: '#A75848' }}>{error}</div>}
            <div className={styles.footer}>
              <button type="submit" className={shared.primaryBtn} disabled={submitting}>
                {submitting ? 'Signing in...' : 'Sign in to Supabase'}
              </button>
            </div>
          </form>
        )}

        {supabaseConfigured && authenticatedEmail && (
          <div className={styles.footer}>
            <button type="button" className={shared.secondaryBtn} onClick={onSignOut}>
              Sign out
            </button>
          </div>
        )}

        {!supabaseConfigured && (
          <div className={styles.footer}>
            <button type="button" className={shared.primaryBtn} onClick={onClose}>
              Done
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
