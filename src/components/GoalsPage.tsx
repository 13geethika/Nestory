import { useState } from 'react';
import { CheckCircle2, PiggyBank, Plus } from 'lucide-react';
import { formatLocalizedDate, formatMoney, getTodayLocalIso } from '../lib/currency';
import { computeGoalProgressForPeriod } from '../lib/financeSelectors';
import { getTranslations } from '../lib/i18n';
import type {
  CountryCode,
  CurrencyCode,
  LanguageCode,
  Member,
  SavingsGoal,
  SpaceKind,
} from '../types/finance';
import { Pagination } from './Pagination';
import shared from './SharedStyles.module.css';

interface GoalsPageProps {
  space: SpaceKind;
  householdName?: string;
  currency: CurrencyCode;
  country: CountryCode;
  language: LanguageCode;
  currentUser: Member;
  goals: SavingsGoal[];
  onOpenAddSavings: (goalId: string) => void;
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
  onOpenAddSavings,
  onOpenNewGoal,
}: GoalsPageProps) {
  const todayIso = getTodayLocalIso();
  const [page, setPage] = useState(1);
  const t = getTranslations(language);

  const pageSize = 10;
  const totalPages = Math.max(1, Math.ceil(goals.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedGoals = goals.slice((safePage - 1) * pageSize, safePage * pageSize);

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
          <p className="tabular-nums" style={{ fontSize: 13.5, color: '#56655E', marginTop: 4 }}>
            {space === 'personal'
              ? `Private goals for ${currentUser.firstName}`
              : `Shared goals for ${householdName ?? 'your household'}`}{' '}
            · {formatMoney(totalSaved, currency)} saved of {formatMoney(totalTarget, currency)}{' '}
            in targets.
          </p>
          <p style={{ fontSize: 12.5, color: '#7D8B84', marginTop: 3 }}>
            Savings contributions update your goals and appear in Transactions without counting as
            Expenses.
          </p>
        </div>

        <button type="button" className={shared.primaryBtn} onClick={onOpenNewGoal}>
          <Plus size={15} />
          <span>Create a goal</span>
        </button>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
          gap: 16,
          alignItems: 'start',
        }}
      >
        {goals.length === 0 ? (
          <section className={shared.card}>
            <p style={{ fontSize: 13.5, color: '#56655E', marginBottom: 12 }}>
              No goals yet. Create a goal for an Emergency fund, Japan trip, or Laptop.
            </p>
            <button type="button" className={shared.primaryBtn} onClick={onOpenNewGoal}>
              <Plus size={15} />
              <span>Create a goal</span>
            </button>
          </section>
        ) : (
          pagedGoals.map((goal) => {
            const progress = computeGoalProgressForPeriod(goal, todayIso);
            const isOverdue =
              Boolean(goal.targetDate) &&
              (goal.targetDate ?? '') < todayIso &&
              !progress.isReached;

            return (
              <section
                key={goal.id}
                className={shared.card}
                style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <div
                      style={{
                        width: 36,
                        height: 36,
                        borderRadius: 10,
                        background: progress.isReached ? '#E8F1EC' : '#F7F1E2',
                        color: progress.isReached ? '#1F5744' : '#9C7222',
                        display: 'grid',
                        placeItems: 'center',
                        flexShrink: 0,
                      }}
                    >
                      {progress.isReached ? <CheckCircle2 size={17} /> : <PiggyBank size={17} />}
                    </div>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                        <span style={{ fontSize: 15, fontWeight: 600 }}>{goal.title}</span>
                        {progress.isReached && (
                          <span
                            style={{
                              padding: '2px 7px',
                              borderRadius: 999,
                              background: '#E8F1EC',
                              color: '#1F5744',
                              border: '1px solid #CDE0D5',
                              fontSize: 11,
                              fontWeight: 600,
                            }}
                          >
                            Target reached
                          </span>
                        )}
                      </div>
                      {goal.targetDate && (
                        <div
                          className="tabular-nums"
                          style={{
                            fontSize: 12,
                            color: isOverdue ? '#A75848' : '#7D8B84',
                            fontWeight: isOverdue ? 600 : 400,
                            marginTop: 2,
                          }}
                        >
                          {isOverdue ? 'Overdue' : 'Target date'}{' '}
                          {formatLocalizedDate(goal.targetDate, language, country, {
                            includeYear: true,
                          })}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="tabular-nums" style={{ textAlign: 'right', flexShrink: 0 }}>
                    <div style={{ fontSize: 15, fontWeight: 700, color: '#1F5744' }}>
                      {formatMoney(progress.savedInPeriod, currency)}
                    </div>
                    <div style={{ fontSize: 12, color: '#7D8B84' }}>
                      of {formatMoney(goal.targetAmount, currency)}
                    </div>
                  </div>
                </div>

                <div>
                  <div className={shared.progressTrack}>
                    <div className={shared.progressFillForest} style={{ width: `${progress.pct}%` }} />
                  </div>
                  <div
                    className="tabular-nums"
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontSize: 12,
                      color: '#56655E',
                      fontWeight: 500,
                      marginTop: 6,
                    }}
                  >
                    <span>{progress.pct}% complete</span>
                    <span>
                      {progress.isReached
                        ? 'Target reached'
                        : `${formatMoney(progress.remaining, currency)} remaining`}
                    </span>
                  </div>
                </div>

                <div>
                  <button
                    type="button"
                    className={shared.secondaryBtn}
                    onClick={() => onOpenAddSavings(goal.id)}
                  >
                    <Plus size={14} />
                    <span>Add savings</span>
                  </button>
                </div>
              </section>
            );
          })
        )}
      </div>

      <Pagination currentPage={safePage} totalItems={goals.length} onPageChange={setPage} />
    </div>
  );
}
