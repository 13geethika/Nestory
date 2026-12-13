import { useState } from 'react';
import { CheckCircle2, Pencil, PiggyBank, Plus, Trash2 } from 'lucide-react';
import { formatLocalizedDate, formatMoney, getTodayLocalIso } from '../lib/currency';
import { computeGoalProgressForPeriod } from '../lib/financeSelectors';
import { getTranslations } from '../lib/i18n';
import type {
  CountryCode,
  CurrencyCode,
  Household,
  LanguageCode,
  Member,
  SavingsGoal,
  SpaceKind,
} from '../types/finance';
import { ConfirmDialogModal, GoalDetailsModal } from './Modals';
import { Pagination } from './Pagination';
import shared from './SharedStyles.module.css';

interface GoalsPageProps {
  space: SpaceKind;
  householdName?: string;
  households: Household[];
  activeHousehold: Household | null;
  currency: CurrencyCode;
  country: CountryCode;
  language: LanguageCode;
  currentUser: Member;
  goals: SavingsGoal[];
  onOpenAddSavings: (goalId: string) => void;
  onOpenNewGoal: () => void;
  onUpdateGoal: (
    goalId: string,
    updates: {
      title: string;
      targetAmount: number;
      targetDate?: string;
      scope: SpaceKind;
      householdId?: string;
    }
  ) => void;
  onDeleteGoal: (goalId: string) => void;
}

export function GoalsPage({
  space,
  householdName,
  households,
  activeHousehold,
  currency,
  country,
  language,
  currentUser,
  goals,
  onOpenAddSavings,
  onOpenNewGoal,
  onUpdateGoal,
  onDeleteGoal,
}: GoalsPageProps) {
  const todayIso = getTodayLocalIso();
  const [detailsGoalId, setDetailsGoalId] = useState<string | null>(null);
  const [confirmDeleteGoal, setConfirmDeleteGoal] = useState<SavingsGoal | null>(null);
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

  const deleteContribCount = confirmDeleteGoal?.contributions.length ?? 0;
  const deleteContribTotal =
    confirmDeleteGoal?.contributions.reduce((sum, c) => sum + c.amount, 0) ?? 0;

  const selectedGoal = detailsGoalId ? goals.find((g) => g.id === detailsGoalId) ?? null : null;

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
          <p className="tabular-nums" style={{ fontSize: 13.5, color: 'var(--text-secondary)', marginTop: 4 }}>
            {space === 'personal'
              ? `Savings goals for ${currentUser.firstName}`
              : `Shared goals for ${householdName ?? 'your group'}`}{' '}
            · {formatMoney(totalSaved, currency)} saved of {formatMoney(totalTarget, currency)}{' '}
            in targets.
          </p>
          <p style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 3 }}>
            Goal contributions update your goals and appear in Transactions without counting as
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
          gridTemplateColumns: 'repeat(auto-fill, minmax(270px, 330px))',
          gap: 14,
          alignItems: 'start',
        }}
      >
        {goals.length === 0 ? (
          <section className={shared.card}>
            <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', marginBottom: 12 }}>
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
                style={{ padding: '15px 17px', display: 'flex', flexDirection: 'column', gap: 12 }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, minWidth: 0 }}>
                    <div
                      style={{
                        width: 36,
                        height: 36,
                        borderRadius: 10,
                        background: progress.isReached ? 'var(--accent-forest-soft)' : 'var(--accent-ochre-soft)',
                        color: progress.isReached ? 'var(--accent-forest)' : 'var(--accent-ochre-deep)',
                        display: 'grid',
                        placeItems: 'center',
                        flexShrink: 0,
                      }}
                    >
                      {progress.isReached ? <CheckCircle2 size={17} /> : <PiggyBank size={17} />}
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                        <span style={{ fontSize: 15, fontWeight: 600 }}>{goal.title}</span>
                        {progress.isReached && (
                          <span
                            style={{
                              padding: '2px 7px',
                              borderRadius: 999,
                              background: 'var(--accent-forest-soft)',
                              color: 'var(--accent-forest)',
                              border: '1px solid var(--accent-forest-border)',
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
                            color: isOverdue ? 'var(--accent-terracotta)' : 'var(--text-muted)',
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
                    <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--accent-forest)' }}>
                      {formatMoney(progress.savedInPeriod, currency)}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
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
                      color: 'var(--text-secondary)',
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

                <div
                  style={{
                    paddingTop: 10,
                    borderTop: '1px solid var(--border-divider)',
                    display: 'flex',
                    justifyContent: 'flex-end',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setDetailsGoalId(goal.id)}
                    aria-label={`Edit ${goal.title} goal`}
                    title="Edit goal details"
                    style={{
                      width: 30,
                      height: 30,
                      borderRadius: 8,
                      border: '1px solid var(--border-subtle)',
                      background: 'var(--bg-field)',
                      color: 'var(--text-secondary)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Pencil size={13.5} />
                  </button>
                  {(goal.ownerId === currentUser.id ||
                    (goal.scope === 'household' &&
                      households.some(
                        (h) =>
                          h.id === goal.householdId &&
                          h.members.some((m) => m.id === currentUser.id)
                      ))) && (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteGoal(goal)}
                      aria-label={`Delete ${goal.title} goal`}
                      title="Delete goal"
                      style={{
                        width: 30,
                        height: 30,
                        borderRadius: 8,
                        border: '1px solid var(--accent-terracotta-border)',
                        background: 'var(--accent-terracotta-soft)',
                        color: 'var(--accent-terracotta)',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Trash2 size={13.5} />
                    </button>
                  )}
                </div>
              </section>
            );
          })
        )}
      </div>

      <Pagination currentPage={safePage} totalItems={goals.length} onPageChange={setPage} />

      <GoalDetailsModal
        key={selectedGoal?.id ?? 'closed'}
        open={Boolean(selectedGoal)}
        onClose={() => setDetailsGoalId(null)}
        goal={selectedGoal}
        households={households}
        activeHousehold={activeHousehold}
        currentUser={currentUser}
        currency={currency}
        onAddSavings={onOpenAddSavings}
        onSave={onUpdateGoal}
        onRequestDelete={(goal) => setConfirmDeleteGoal(goal)}
      />

      <ConfirmDialogModal
        open={Boolean(confirmDeleteGoal)}
        title={confirmDeleteGoal ? `Delete "${confirmDeleteGoal.title}"?` : 'Delete goal?'}
        description={
          confirmDeleteGoal
            ? deleteContribCount > 0
              ? `This goal has ${deleteContribCount} contribution record${
                  deleteContribCount === 1 ? '' : 's'
                } totaling ${formatMoney(
                  deleteContribTotal,
                  currency
                )}. Deleting this goal removes the goal tracker, while all historical contribution transactions remain preserved in Transactions.`
              : 'Deleting this goal removes the goal tracker. No contribution transactions will be deleted.'
            : ''
        }
        confirmLabel="Delete goal"
        onCancel={() => setConfirmDeleteGoal(null)}
        onConfirm={() => {
          if (confirmDeleteGoal) {
            onDeleteGoal(confirmDeleteGoal.id);
            setDetailsGoalId(null);
          }
          setConfirmDeleteGoal(null);
        }}
      />
    </div>
  );
}
