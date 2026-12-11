import { useMemo, useState } from 'react';
import { CheckCircle2, Plus, Users } from 'lucide-react';
import { formatLocalizedDate, formatMoney, getCurrencyPrefix } from '../lib/currency';
import { calculateSplitAllocations, computeGroupBalances } from '../lib/financeSelectors';
import type {
  CountryCode,
  CurrencyCode,
  ExpenseGroup,
  LanguageCode,
  PaymentMethod,
  SplitMethod,
} from '../types/finance';
import { Pagination } from './Pagination';
import shared from './SharedStyles.module.css';

interface SplitExpensesPageProps {
  groups: ExpenseGroup[];
  activeGroupId: string;
  onSelectGroup: (groupId: string) => void;
  currentUserId: string;
  country: CountryCode;
  language: LanguageCode;
  onCreateGroup: (name: string, currency: CurrencyCode, memberNames: string[]) => void;
  onAddGroupExpense: (params: {
    groupId: string;
    title: string;
    paidById: string;
    totalAmount: number;
    splitMethod: SplitMethod;
    allocations: { memberId: string; shareAmount: number; percentage?: number }[];
    paymentMethod: PaymentMethod;
  }) => void;
  onRecordSettlement: (params: {
    groupId: string;
    fromMemberId: string;
    toMemberId: string;
    amount: number;
    note?: string;
  }) => void;
}

export function SplitExpensesPage({
  groups,
  activeGroupId,
  onSelectGroup,
  currentUserId,
  country,
  language,
  onCreateGroup,
  onAddGroupExpense,
  onRecordSettlement,
}: SplitExpensesPageProps) {
  const activeGroup = groups.find((g) => g.id === activeGroupId) ?? groups[0];

  const [creatingGroup, setCreatingGroup] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupCurrency, setNewGroupCurrency] = useState<CurrencyCode>('CAD');
  const [newGroupParticipants, setNewGroupParticipants] = useState('Maya Patel, Sam Nair');

  const [title, setTitle] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [paidById, setPaidById] = useState(activeGroup?.members[0]?.id ?? currentUserId);
  const [splitMethod, setSplitMethod] = useState<SplitMethod>('equal');
  const [selectedIds, setSelectedIds] = useState<string[]>(
    activeGroup?.members.map((m) => m.id) ?? []
  );
  const [percentages, setPercentages] = useState<Record<string, number>>({});
  const [customAmounts, setCustomAmounts] = useState<Record<string, number>>({});
  const [splitError, setSplitError] = useState<string | null>(null);
  const [historyPage, setHistoryPage] = useState(1);

  const handleGroupSwitch = (id: string) => {
    onSelectGroup(id);
    setHistoryPage(1);
    const next = groups.find((g) => g.id === id);
    if (next) {
      setPaidById(next.members[0]?.id ?? currentUserId);
      setSelectedIds(next.members.map((m) => m.id));
      setPercentages({});
      setCustomAmounts({});
      setSplitError(null);
    }
  };

  const { memberBalances, debts, totalSpent } = useMemo(
    () => computeGroupBalances(activeGroup),
    [activeGroup]
  );

  const myBalance = memberBalances.find((m) => m.memberId === currentUserId)?.netBalance ?? 0;

  type HistoryItem =
    | { kind: 'expense'; dateIso: string; exp: (typeof activeGroup.expenses)[number] }
    | { kind: 'settlement'; dateIso: string; stl: (typeof activeGroup.settlements)[number] };

  const allHistoryItems: HistoryItem[] = [
    ...activeGroup.expenses.map((exp) => ({ kind: 'expense' as const, dateIso: exp.dateIso, exp })),
    ...activeGroup.settlements.map((stl) => ({ kind: 'settlement' as const, dateIso: stl.dateIso, stl })),
  ].sort((a, b) => b.dateIso.localeCompare(a.dateIso));

  const pageSize = 10;
  const totalHistoryPages = Math.max(1, Math.ceil(allHistoryItems.length / pageSize));
  const safeHistoryPage = Math.min(historyPage, totalHistoryPages);
  const pagedHistoryItems = allHistoryItems.slice(
    (safeHistoryPage - 1) * pageSize,
    safeHistoryPage * pageSize
  );

  const totalNum = Number(amountInput) || 0;
  const previewAlloc = calculateSplitAllocations({
    totalAmount: totalNum,
    participantIds: selectedIds,
    method: splitMethod,
    percentages,
    customAmounts,
  });

  const handleCreateGroupSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGroupName.trim()) return;
    const names = newGroupParticipants
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    onCreateGroup(newGroupName.trim(), newGroupCurrency, names);
    setNewGroupName('');
    setCreatingGroup(false);
  };

  const handleAddExpenseSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setSplitError('Enter an expense description.');
      return;
    }
    if (previewAlloc.error) {
      setSplitError(previewAlloc.error);
      return;
    }

    onAddGroupExpense({
      groupId: activeGroup.id,
      title: title.trim(),
      paidById,
      totalAmount: Math.round(totalNum),
      splitMethod,
      allocations: previewAlloc.allocations,
      paymentMethod: activeGroup.currency === 'INR' ? 'UPI' : 'Interac e-Transfer',
    });

    setTitle('');
    setAmountInput('');
    setPercentages({});
    setCustomAmounts({});
    setSplitError(null);
  };

  const toggleParticipant = (memberId: string) => {
    setSelectedIds((prev) =>
      prev.includes(memberId) ? prev.filter((id) => id !== memberId) : [...prev, memberId]
    );
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-end',
          justifyContent: 'space-between',
          gap: 16,
          flexWrap: 'wrap',
        }}
      >
        <div>
          <h1 style={{ fontSize: 24, fontWeight: 700, letterSpacing: '-0.025em' }}>
            Split Expenses
          </h1>
          <p style={{ fontSize: 13.5, color: '#56655E', marginTop: 4 }}>
            Separate expense groups with independent currencies ({activeGroup.currency} selected) —
            kept separate from household totals.
          </p>
        </div>

        <button
          type="button"
          className={shared.primaryBtn}
          onClick={() => setCreatingGroup((prev) => !prev)}
        >
          <Plus size={15} />
          <span>New group</span>
        </button>
      </div>

      {/* Group selector tabs */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {groups.map((grp) => {
          const active = grp.id === activeGroup.id;
          return (
            <button
              key={grp.id}
              type="button"
              onClick={() => handleGroupSwitch(grp.id)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                padding: '8px 13px',
                borderRadius: 10,
                border: active ? '1px solid #1F5744' : '1px solid #E7E5DE',
                background: active ? '#E8F1EC' : '#FFFFFF',
                color: active ? '#1F5744' : '#1A2922',
                fontSize: 13,
                fontWeight: 600,
              }}
            >
              <Users size={14} />
              <span>{grp.name}</span>
              <span
                style={{
                  fontSize: 11,
                  padding: '1px 6px',
                  borderRadius: 999,
                  background: active ? '#FFFFFF' : '#F4F3EE',
                  color: '#56655E',
                }}
              >
                {grp.currency}
              </span>
            </button>
          );
        })}
      </div>

      {creatingGroup && (
        <form
          onSubmit={handleCreateGroupSubmit}
          className={shared.card}
          style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12, alignItems: 'end' }}
        >
          <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 12.5 }}>
            <span style={{ fontWeight: 600, color: '#56655E' }}>Group name</span>
            <input
              type="text"
              required
              value={newGroupName}
              onChange={(e) => setNewGroupName(e.target.value)}
              placeholder="e.g. Montreal Trip"
              style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid #E7E5DE', background: '#FAFAF7' }}
            />
          </label>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 12.5 }}>
            <span style={{ fontWeight: 600, color: '#56655E' }}>Currency</span>
            <select
              value={newGroupCurrency}
              onChange={(e) => setNewGroupCurrency(e.target.value as CurrencyCode)}
              style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid #E7E5DE', background: '#FAFAF7' }}
            >
              <option value="CAD">CAD (CA$)</option>
              <option value="INR">INR (₹)</option>
            </select>
          </label>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 12.5 }}>
            <span style={{ fontWeight: 600, color: '#56655E' }}>Other members (comma separated)</span>
            <input
              type="text"
              value={newGroupParticipants}
              onChange={(e) => setNewGroupParticipants(e.target.value)}
              style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid #E7E5DE', background: '#FAFAF7' }}
            />
          </label>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="submit" className={shared.primaryBtn}>
              Create group
            </button>
            <button type="button" className={shared.secondaryBtn} onClick={() => setCreatingGroup(false)}>
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Group summary strip */}
      <section
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
          background: '#FFFFFF',
          border: '1px solid #E7E5DE',
          borderRadius: 14,
          overflow: 'hidden',
        }}
      >
        <div style={{ padding: '14px 18px', borderRight: '1px solid #EFEDE7' }}>
          <div style={{ fontSize: 12, color: '#56655E' }}>Group currency</div>
          <div style={{ fontSize: 20, fontWeight: 700, marginTop: 3 }}>{activeGroup.currency}</div>
          <div style={{ fontSize: 11.5, color: '#7D8B84' }}>
            {activeGroup.members.length} participants
          </div>
        </div>
        <div style={{ padding: '14px 18px', borderRight: '1px solid #EFEDE7' }}>
          <div style={{ fontSize: 12, color: '#56655E' }}>Total group spend</div>
          <div className="tabular-nums" style={{ fontSize: 20, fontWeight: 700, marginTop: 3 }}>
            {formatMoney(totalSpent, activeGroup.currency)}
          </div>
          <div style={{ fontSize: 11.5, color: '#7D8B84' }}>
            {activeGroup.expenses.length} recorded expenses
          </div>
        </div>
        <div style={{ padding: '14px 18px' }}>
          <div style={{ fontSize: 12, color: '#56655E' }}>Your net group balance</div>
          <div
            className="tabular-nums"
            style={{
              fontSize: 20,
              fontWeight: 700,
              marginTop: 3,
              color: myBalance < 0 ? '#A75848' : myBalance > 0 ? '#1F5744' : '#1A2922',
            }}
          >
            {myBalance === 0
              ? 'Settled'
              : myBalance < 0
                ? `You owe ${formatMoney(Math.abs(myBalance), activeGroup.currency)}`
                : `You are owed ${formatMoney(myBalance, activeGroup.currency)}`}
          </div>
          <div style={{ fontSize: 11.5, color: '#7D8B84' }}>Manual settlement tracking</div>
        </div>
      </section>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1.35fr) minmax(0, 1fr)',
          gap: 16,
          alignItems: 'start',
        }}
      >
        {/* Left: Group balances + Expense & Settlement history */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <section className={shared.card}>
            <div className={shared.cardHeader}>
              <div>
                <h2 className={shared.cardTitle}>Balances to settle ({activeGroup.currency})</h2>
                <p className={shared.cardSubtitle}>
                  Recording a settlement updates balances manually — no payment is processed
                </p>
              </div>
            </div>

            {debts.length === 0 ? (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  fontSize: 13,
                  color: '#1F5744',
                  padding: '8px 0',
                }}
              >
                <CheckCircle2 size={16} />
                <span>Everyone in {activeGroup.name} is settled up.</span>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                {debts.map((debt, i) => (
                  <div
                    key={`${debt.fromMemberId}-${debt.toMemberId}`}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 12,
                      padding: '11px 0',
                      borderBottom: i < debts.length - 1 ? '1px solid #EFEDE7' : 'none',
                    }}
                  >
                    <div style={{ fontSize: 13.5 }}>
                      <strong>{debt.fromName}</strong> owes <strong>{debt.toName}</strong>{' '}
                      <span
                        className="tabular-nums"
                        style={{ fontWeight: 700, color: '#A75848', marginLeft: 4 }}
                      >
                        {formatMoney(debt.amount, activeGroup.currency)}
                      </span>
                    </div>
                    <button
                      type="button"
                      className={shared.secondaryBtn}
                      onClick={() =>
                        onRecordSettlement({
                          groupId: activeGroup.id,
                          fromMemberId: debt.fromMemberId,
                          toMemberId: debt.toMemberId,
                          amount: debt.amount,
                          note: `Manual settlement (${activeGroup.currency})`,
                        })
                      }
                    >
                      Record settlement
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className={shared.card}>
            <div className={shared.cardHeader}>
              <div>
                <h2 className={shared.cardTitle}>Group history</h2>
                <p className={shared.cardSubtitle}>Expenses and manual settlements</p>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column' }}>
              {pagedHistoryItems.map((entry) => {
                if (entry.kind === 'expense') {
                  const { exp } = entry;
                  const payer = activeGroup.members.find((m) => m.id === exp.paidById);
                  const yourAlloc = exp.allocations.find((a) => a.memberId === currentUserId);
                  const otherOwes = exp.allocations
                    .filter((a) => a.memberId !== exp.paidById && a.shareAmount > 0)
                    .map((a) => {
                      const m = activeGroup.members.find((mem) => mem.id === a.memberId);
                      const label = m?.id === currentUserId ? 'You owe' : `${m?.name.split(' ')[0] ?? 'Member'} owes`;
                      return `${label} ${formatMoney(a.shareAmount, activeGroup.currency)}`;
                    });
                  return (
                    <div
                      key={exp.id}
                      style={{
                        padding: '11px 0',
                        borderBottom: '1px solid #EFEDE7',
                        display: 'flex',
                        justifyContent: 'space-between',
                        gap: 12,
                      }}
                    >
                      <div>
                        <div style={{ fontSize: 13.5, fontWeight: 600 }}>{exp.title}</div>
                        <div style={{ fontSize: 12, color: '#56655E', marginTop: 2 }}>
                          Household expense {formatMoney(exp.totalAmount, activeGroup.currency)}
                          {yourAlloc
                            ? ` · Your share ${formatMoney(yourAlloc.shareAmount, activeGroup.currency)}`
                            : ''}
                          {otherOwes.length > 0 ? ` · ${otherOwes.join(' · ')}` : ''}
                        </div>
                        <div style={{ fontSize: 11.5, color: '#7D8B84', marginTop: 2 }}>
                          {formatLocalizedDate(exp.dateIso, language, country)} · Paid by{' '}
                          {payer?.name ?? 'Member'} · {exp.splitMethod} split
                        </div>
                      </div>
                      <div className="tabular-nums" style={{ fontSize: 13.5, fontWeight: 600, flexShrink: 0 }}>
                        {formatMoney(exp.totalAmount, activeGroup.currency)}
                      </div>
                    </div>
                  );
                }

                const { stl } = entry;
                const from = activeGroup.members.find((m) => m.id === stl.fromMemberId);
                const to = activeGroup.members.find((m) => m.id === stl.toMemberId);
                return (
                  <div
                    key={stl.id}
                    style={{
                      padding: '11px 0',
                      borderBottom: '1px solid #EFEDE7',
                      display: 'flex',
                      justifyContent: 'space-between',
                      gap: 12,
                      color: '#1F5744',
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 600 }}>
                        Settlement: {from?.name} → {to?.name}
                      </div>
                      <div style={{ fontSize: 12, color: '#7D8B84', marginTop: 2 }}>
                        {formatLocalizedDate(stl.dateIso, language, country)}
                        {stl.note ? ` · ${stl.note}` : ''}
                      </div>
                    </div>
                    <div className="tabular-nums" style={{ fontSize: 13, fontWeight: 600 }}>
                      {formatMoney(stl.amount, activeGroup.currency)}
                    </div>
                  </div>
                );
              })}
            </div>

            <Pagination
              currentPage={safeHistoryPage}
              totalItems={allHistoryItems.length}
              onPageChange={setHistoryPage}
            />
          </section>
        </div>

        {/* Right: Add group expense with Equal / Percentage / Custom splits */}
        <section className={shared.card}>
          <div className={shared.cardHeader}>
            <div>
              <h2 className={shared.cardTitle}>Add group expense</h2>
              <p className={shared.cardSubtitle}>
                Split equally, by percentage, or by custom amounts ({activeGroup.currency})
              </p>
            </div>
          </div>

          <form onSubmit={handleAddExpenseSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 12.5 }}>
              <span style={{ fontWeight: 600, color: '#56655E' }}>Description</span>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Ferry tickets or dinner"
                style={{ padding: '8.5px 10px', borderRadius: 8, border: '1px solid #E7E5DE', background: '#FAFAF7' }}
              />
            </label>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 12.5 }}>
                <span style={{ fontWeight: 600, color: '#56655E' }}>
                  Total ({getCurrencyPrefix(activeGroup.currency)})
                </span>
                <input
                  type="number"
                  min={1}
                  required
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  placeholder="120"
                  style={{ padding: '8.5px 10px', borderRadius: 8, border: '1px solid #E7E5DE', background: '#FAFAF7' }}
                />
              </label>

              <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 12.5 }}>
                <span style={{ fontWeight: 600, color: '#56655E' }}>Paid by</span>
                <select
                  value={paidById}
                  onChange={(e) => setPaidById(e.target.value)}
                  style={{ padding: '8.5px 10px', borderRadius: 8, border: '1px solid #E7E5DE', background: '#FAFAF7' }}
                >
                  {activeGroup.members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              <span style={{ fontSize: 12.5, fontWeight: 600, color: '#56655E' }}>Split method</span>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
                {(['equal', 'percentage', 'custom'] as SplitMethod[]).map((method) => (
                  <button
                    key={method}
                    type="button"
                    onClick={() => {
                      setSplitMethod(method);
                      setSplitError(null);
                    }}
                    style={{
                      padding: '7px 8px',
                      borderRadius: 8,
                      border: splitMethod === method ? '1px solid #1F5744' : '1px solid #E7E5DE',
                      background: splitMethod === method ? '#E8F1EC' : '#FAFAF7',
                      color: splitMethod === method ? '#1F5744' : '#56655E',
                      fontSize: 12,
                      fontWeight: 600,
                      textTransform: 'capitalize',
                    }}
                  >
                    {method}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <span style={{ fontSize: 12.5, fontWeight: 600, color: '#56655E' }}>
                Who shares this expense
              </span>
              {activeGroup.members.map((m) => {
                const checked = selectedIds.includes(m.id);
                const computedShare = previewAlloc.allocations.find((a) => a.memberId === m.id)?.shareAmount;
                return (
                  <div
                    key={m.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      padding: '7px 10px',
                      borderRadius: 8,
                      background: '#F4F3EE',
                      fontSize: 12.5,
                    }}
                  >
                    <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleParticipant(m.id)}
                      />
                      <span>{m.name}</span>
                    </label>

                    {checked && splitMethod === 'equal' && (
                      <span className="tabular-nums" style={{ fontWeight: 600, color: '#1F5744' }}>
                        {totalNum > 0 && computedShare !== undefined
                          ? formatMoney(computedShare, activeGroup.currency)
                          : 'Equal share'}
                      </span>
                    )}

                    {checked && splitMethod === 'percentage' && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={percentages[m.id] ?? ''}
                          onChange={(e) =>
                            setPercentages((prev) => ({
                              ...prev,
                              [m.id]: Number(e.target.value),
                            }))
                          }
                          placeholder="0"
                          style={{
                            width: 60,
                            padding: '4px 6px',
                            borderRadius: 6,
                            border: '1px solid #E7E5DE',
                            background: '#FFFFFF',
                            textAlign: 'right',
                          }}
                        />
                        <span>%</span>
                      </div>
                    )}

                    {checked && splitMethod === 'custom' && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                        <span>{getCurrencyPrefix(activeGroup.currency)}</span>
                        <input
                          type="number"
                          min={0}
                          value={customAmounts[m.id] ?? ''}
                          onChange={(e) =>
                            setCustomAmounts((prev) => ({
                              ...prev,
                              [m.id]: Number(e.target.value),
                            }))
                          }
                          placeholder="0"
                          style={{
                            width: 72,
                            padding: '4px 6px',
                            borderRadius: 6,
                            border: '1px solid #E7E5DE',
                            background: '#FFFFFF',
                            textAlign: 'right',
                          }}
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {splitError && <div style={{ fontSize: 12.5, color: '#A75848' }}>{splitError}</div>}

            <button type="submit" className={shared.primaryBtn}>
              <Plus size={15} />
              <span>Save group expense</span>
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
