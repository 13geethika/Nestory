import { useState } from 'react';
import { CheckCircle2, Plus } from 'lucide-react';
import { convertToCad, formatAmount, getCurrencyPrefix } from '../lib/currency';
import type { CurrencyCode, SplitBalance } from '../types/finance';
import shared from './SharedStyles.module.css';

interface SplitExpensesPageProps {
  splits: SplitBalance[];
  currency: CurrencyCode;
  onSettleSplit: (splitId: string) => void;
  onAddSplit: (split: Omit<SplitBalance, 'id' | 'settled'>) => void;
}

export function SplitExpensesPage({
  splits,
  currency,
  onSettleSplit,
  onAddSplit,
}: SplitExpensesPageProps) {
  const [title, setTitle] = useState('');
  const [groupLabel, setGroupLabel] = useState('Household');
  const [counterpartyName, setCounterpartyName] = useState('Maya');
  const [direction, setDirection] = useState<'you_owe' | 'you_are_owed'>('you_are_owed');
  const [amountInput, setAmountInput] = useState('');

  const totalOwedToYou = splits
    .filter((s) => !s.settled && s.direction === 'you_are_owed')
    .reduce((sum, s) => sum + s.amountCad, 0);

  const totalYouOwe = splits
    .filter((s) => !s.settled && s.direction === 'you_owe')
    .reduce((sum, s) => sum + s.amountCad, 0);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(amountInput);
    if (!title.trim() || !numeric || numeric <= 0) return;

    const initials = counterpartyName
      .split(' ')
      .map((p) => p[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();

    onAddSplit({
      title: title.trim(),
      groupLabel,
      counterpartyName: counterpartyName.trim() || 'Maya',
      counterpartyInitials: initials || 'MP',
      dateLabel: 'Nov 29',
      direction,
      amountCad: convertToCad(numeric, currency),
    });

    setTitle('');
    setAmountInput('');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div>
        <h1 style={{ fontSize: 24, fontWeight: 700, letterSpacing: '-0.025em' }}>
          Split Expenses
        </h1>
        <p style={{ fontSize: 13.5, color: '#56655E', marginTop: 4 }}>
          Keep shared household costs and friend-group tabs clear without awkward spreadsheets.
        </p>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: 14,
        }}
      >
        <div className={shared.card} style={{ padding: '16px 18px' }}>
          <div style={{ fontSize: 12.5, color: '#56655E' }}>You are owed</div>
          <div
            className="tabular-nums"
            style={{ fontSize: 22, fontWeight: 700, color: '#1F5744', marginTop: 4 }}
          >
            {formatAmount(totalOwedToYou, currency)}
          </div>
        </div>
        <div className={shared.card} style={{ padding: '16px 18px' }}>
          <div style={{ fontSize: 12.5, color: '#56655E' }}>You owe</div>
          <div
            className="tabular-nums"
            style={{ fontSize: 22, fontWeight: 700, color: '#A75848', marginTop: 4 }}
          >
            {formatAmount(totalYouOwe, currency)}
          </div>
        </div>
        <div className={shared.card} style={{ padding: '16px 18px' }}>
          <div style={{ fontSize: 12.5, color: '#56655E' }}>Net position</div>
          <div
            className="tabular-nums"
            style={{ fontSize: 22, fontWeight: 700, color: '#1A2922', marginTop: 4 }}
          >
            {totalOwedToYou >= totalYouOwe ? '+' : '-'}
            {formatAmount(Math.abs(totalOwedToYou - totalYouOwe), currency)}
          </div>
        </div>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1.45fr) minmax(0, 1fr)',
          gap: 16,
          alignItems: 'start',
        }}
      >
        <section className={shared.card}>
          <div className={shared.cardHeader}>
            <div>
              <h2 className={shared.cardTitle}>Active &amp; settled splits</h2>
              <p className={shared.cardSubtitle}>Mark items settled when reimbursed</p>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {splits.map((split) => (
              <div
                key={split.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  padding: '12px 14px',
                  borderRadius: 11,
                  background: split.settled ? '#F4F3EE' : '#FCFCFA',
                  border: '1px solid #EFEDE7',
                  opacity: split.settled ? 0.72 : 1,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div
                    style={{
                      width: 34,
                      height: 34,
                      borderRadius: '50%',
                      background: '#ECE8DC',
                      display: 'grid',
                      placeItems: 'center',
                      fontSize: 12,
                      fontWeight: 600,
                    }}
                  >
                    {split.counterpartyInitials}
                  </div>
                  <div>
                    <div style={{ fontSize: 13.5, fontWeight: 600 }}>{split.title}</div>
                    <div style={{ fontSize: 12, color: '#7D8B84' }}>
                      {split.groupLabel} · {split.dateLabel}
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <span
                    className="tabular-nums"
                    style={{
                      fontSize: 13,
                      fontWeight: 600,
                      color: split.settled
                        ? '#7D8B84'
                        : split.direction === 'you_owe'
                          ? '#A75848'
                          : '#1F5744',
                    }}
                  >
                    {split.settled
                      ? `Settled (${formatAmount(split.amountCad, currency)})`
                      : `${split.direction === 'you_owe' ? 'You owe' : 'You are owed'} ${formatAmount(
                          split.amountCad,
                          currency
                        )}`}
                  </span>

                  {!split.settled ? (
                    <button
                      type="button"
                      className={shared.secondaryBtn}
                      onClick={() => onSettleSplit(split.id)}
                    >
                      Settle up
                    </button>
                  ) : (
                    <CheckCircle2 size={17} color="#1F5744" />
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className={shared.card}>
          <div className={shared.cardHeader}>
            <div>
              <h2 className={shared.cardTitle}>Record a split</h2>
              <p className={shared.cardSubtitle}>Log an expense shared with household or friends</p>
            </div>
          </div>

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 12.5 }}>
              <span style={{ fontWeight: 600, color: '#56655E' }}>Description</span>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Weekend grocery run"
                style={{
                  padding: '9px 11px',
                  borderRadius: 9,
                  border: '1px solid #E7E5DE',
                  background: '#FAFAF7',
                }}
              />
            </label>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 12.5 }}>
                <span style={{ fontWeight: 600, color: '#56655E' }}>Person / group</span>
                <input
                  type="text"
                  value={counterpartyName}
                  onChange={(e) => setCounterpartyName(e.target.value)}
                  style={{
                    padding: '9px 11px',
                    borderRadius: 9,
                    border: '1px solid #E7E5DE',
                    background: '#FAFAF7',
                  }}
                />
              </label>

              <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 12.5 }}>
                <span style={{ fontWeight: 600, color: '#56655E' }}>Space</span>
                <select
                  value={groupLabel}
                  onChange={(e) => setGroupLabel(e.target.value)}
                  style={{
                    padding: '9px 11px',
                    borderRadius: 9,
                    border: '1px solid #E7E5DE',
                    background: '#FAFAF7',
                  }}
                >
                  <option value="Household">Household</option>
                  <option value="Friends group">Friends group</option>
                  <option value="Family trip">Family trip</option>
                </select>
              </label>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 12.5 }}>
                <span style={{ fontWeight: 600, color: '#56655E' }}>
                  Share ({getCurrencyPrefix(currency)})
                </span>
                <input
                  type="number"
                  min={1}
                  required
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  placeholder="45"
                  style={{
                    padding: '9px 11px',
                    borderRadius: 9,
                    border: '1px solid #E7E5DE',
                    background: '#FAFAF7',
                  }}
                />
              </label>

              <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 12.5 }}>
                <span style={{ fontWeight: 600, color: '#56655E' }}>Direction</span>
                <select
                  value={direction}
                  onChange={(e) => setDirection(e.target.value as 'you_owe' | 'you_are_owed')}
                  style={{
                    padding: '9px 11px',
                    borderRadius: 9,
                    border: '1px solid #E7E5DE',
                    background: '#FAFAF7',
                  }}
                >
                  <option value="you_are_owed">You are owed</option>
                  <option value="you_owe">You owe</option>
                </select>
              </label>
            </div>

            <button type="submit" className={shared.primaryBtn} style={{ marginTop: 4 }}>
              <Plus size={15} />
              <span>Add split balance</span>
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
