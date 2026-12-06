import { useState } from 'react';
import { PiggyBank, Plus } from 'lucide-react';
import { formatLocalizedDate, formatMoney, getCurrencyPrefix } from '../lib/currency';
import { getTranslations } from '../lib/i18n';
import type {
  CountryCode,
  CurrencyCode,
  LanguageCode,
  Member,
  SavingsGoal,
  SpaceKind,
} from '../types/finance';
import shared from './SharedStyles.module.css';

interface GoalsPageProps {
  space: SpaceKind;
  householdName?: string;
  currency: CurrencyCode;
  country: CountryCode;
  language: LanguageCode;
  currentUser: Member;
  goals: SavingsGoal[];
  onAddContribution: (goalId: string, amount: number, note?: string) => void;
  onOpenNewGoal: () => void;
}

export function GoalsPage({
  space,
  householdName,
  currency,
  country,
  language,
  currentUser,
  goals,
  onAddContribution,
  onOpenNewGoal,
}: GoalsPageProps) {
  const [contribAmounts, setContribAmounts] = useState<Record<string, string>>({});
  const t = getTranslations(language);

  const totalSaved = goals.reduce(
    (sum, g) => sum + g.contributions.reduce((s, c) => s + c.amount, 0),
    0
  );
  const totalTarget = goals.reduce((sum, g) => sum + g.targetAmount, 0);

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
          <h1 style={{ fontSize: 24, fontWeight: 700, letterSpacing: '-0.025em' }}>{t.navGoals}</h1>
          <p style={{ fontSize: 13.5, color: '#56655E', marginTop: 4 }}>
            {space === 'personal'
              ? `Private savings goals for ${currentUser.firstName} (${currency}).`
              : `Shared savings goals for ${householdName ?? 'your household'} (${currency}).`}{' '}
            Tracking only — Nestwise does not hold or transfer funds.
          </p>
        </div>

        <button type="button" className={shared.primaryBtn} onClick={onOpenNewGoal}>
          <Plus size={15} />
          <span>New goal</span>
        </button>
      </div>

      <section
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
          background: '#FFFFFF',
          border: '1px solid #E7E5DE',
          borderRadius: 14,
          overflow: 'hidden',
        }}
      >
        <div style={{ padding: '14px 20px', borderRight: '1px solid #EFEDE7' }}>
          <div style={{ fontSize: 12, color: '#56655E' }}>Total recorded</div>
          <div
            className="tabular-nums"
            style={{ fontSize: 20, fontWeight: 700, color: '#1F5744', marginTop: 3 }}
          >
            {formatMoney(totalSaved, currency)}
          </div>
        </div>
        <div style={{ padding: '14px 20px', borderRight: '1px solid #EFEDE7' }}>
          <div style={{ fontSize: 12, color: '#56655E' }}>Total target</div>
          <div className="tabular-nums" style={{ fontSize: 20, fontWeight: 700, marginTop: 3 }}>
            {formatMoney(totalTarget, currency)}
          </div>
        </div>
        <div style={{ padding: '14px 20px' }}>
          <div style={{ fontSize: 12, color: '#56655E' }}>Active goals</div>
          <div className="tabular-nums" style={{ fontSize: 20, fontWeight: 700, marginTop: 3 }}>
            {goals.length}
          </div>
        </div>
      </section>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
          gap: 16,
          alignItems: 'start',
        }}
      >
        {goals.length === 0 ? (
          <section className={shared.card}>
            <p style={{ fontSize: 13.5, color: '#56655E' }}>
              No goals yet in this space. Create a goal to track your progress.
            </p>
          </section>
        ) : (
          goals.map((goal) => {
            const totalRecorded = goal.contributions.reduce((s, c) => s + c.amount, 0);
            const remaining = Math.max(0, goal.targetAmount - totalRecorded);
            const pct = Math.min(100, Math.round((totalRecorded / goal.targetAmount) * 100));
            const inputVal = contribAmounts[goal.id] ?? '';

            return (
              <section
                key={goal.id}
                className={shared.card}
                style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <div
                      style={{
                        width: 36,
                        height: 36,
                        borderRadius: 10,
                        background: '#F7F1E2',
                        color: '#9C7222',
                        display: 'grid',
                        placeItems: 'center',
                      }}
                    >
                      <PiggyBank size={17} />
                    </div>
                    <div>
                      <div style={{ fontSize: 15, fontWeight: 600 }}>{goal.title}</div>
                      <div className="tabular-nums" style={{ fontSize: 12, color: '#7D8B84' }}>
                        Target {formatMoney(goal.targetAmount, currency)} · due{' '}
                        {formatLocalizedDate(goal.targetDate, language, country)}
                      </div>
                    </div>
                  </div>

                  <div className="tabular-nums" style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: 15, fontWeight: 700 }}>
                      {formatMoney(totalRecorded, currency)}
                    </div>
                    <div style={{ fontSize: 12, color: '#1F5744', fontWeight: 600 }}>
                      {pct}% · {formatMoney(remaining, currency)} left
                    </div>
                  </div>
                </div>

                <div className={shared.progressTrack}>
                  <div className={shared.progressFillOchre} style={{ width: `${pct}%` }} />
                </div>

                {goal.contributions.length > 0 && (
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 5,
                      borderTop: '1px solid #EFEDE7',
                      paddingTop: 10,
                    }}
                  >
                    <div style={{ fontSize: 11.5, fontWeight: 600, color: '#7D8B84' }}>
                      Contributions
                    </div>
                    {goal.contributions.slice(-4).map((c) => (
                      <div
                        key={c.id}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          fontSize: 12.5,
                          color: '#56655E',
                        }}
                      >
                        <span>
                          {c.memberName} · {formatLocalizedDate(c.dateIso, language, country)}
                          {c.note ? ` (${c.note})` : ''}
                        </span>
                        <span className="tabular-nums" style={{ fontWeight: 600, color: '#1A2922' }}>
                          +{formatMoney(c.amount, currency)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const num = Number(inputVal);
                    if (!num || num <= 0) return;
                    onAddContribution(goal.id, Math.round(num));
                    setContribAmounts((prev) => ({ ...prev, [goal.id]: '' }));
                  }}
                  style={{ display: 'flex', gap: 8, marginTop: 2 }}
                >
                  <input
                    type="number"
                    min={1}
                    value={inputVal}
                    onChange={(e) =>
                      setContribAmounts((prev) => ({ ...prev, [goal.id]: e.target.value }))
                    }
                    placeholder={`Record contribution (${getCurrencyPrefix(currency)})`}
                    style={{
                      flex: 1,
                      padding: '8px 10px',
                      borderRadius: 8,
                      border: '1px solid #E7E5DE',
                      background: '#FAFAF7',
                      fontSize: 12.5,
                    }}
                  />
                  <button type="submit" className={shared.secondaryBtn}>
                    Record
                  </button>
                </form>
              </section>
            );
          })
        )}
      </div>
    </div>
  );
}
