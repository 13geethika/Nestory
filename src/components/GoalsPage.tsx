import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  MoreHorizontal,
  Pencil,
  PiggyBank,
  Plus,
  Trash2,
  Users,
} from 'lucide-react';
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
import { ConfirmDialogModal } from './Modals';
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
  onToggleGoalVisibility: (goalId: string, householdId?: string) => void;
  onOpenAddSavings: (goalId: string) => void;
  onOpenNewGoal: () => void;
  onOpenEditGoal: (goal: SavingsGoal) => void;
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
  onToggleGoalVisibility,
  onOpenAddSavings,
  onOpenNewGoal,
  onOpenEditGoal,
  onDeleteGoal,
}: GoalsPageProps) {
  const todayIso = getTodayLocalIso();
  const [sharingGoalId, setSharingGoalId] = useState<string | null>(null);
  const [selectedHouseholdId, setSelectedHouseholdId] = useState(
    activeHousehold?.id ?? households[0]?.id ?? ''
  );
  const [openMenuGoalId, setOpenMenuGoalId] = useState<string | null>(null);
  const [confirmDeleteGoal, setConfirmDeleteGoal] = useState<SavingsGoal | null>(null);
  const [page, setPage] = useState(1);
  const t = getTranslations(language);

  useEffect(() => {
    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (!target.closest('[data-goal-menu]')) {
        setOpenMenuGoalId(null);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpenMenuGoalId(null);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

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
              ? `Private and shared goals for ${currentUser.firstName}`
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
          gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
          gap: 16,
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
            const isShared = goal.scope === 'household';
            const isOwn = goal.ownerId === currentUser.id;
            const sharedGroupName = isShared
              ? households.find((h) => h.id === goal.householdId)?.name ??
                householdName ??
                'Shared group'
              : 'Personal';
            const isChoosingHousehold = sharingGoalId === goal.id;
            const isMenuOpen = openMenuGoalId === goal.id;

            return (
              <section
                key={goal.id}
                className={shared.card}
                style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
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
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                            padding: '1.5px 7px',
                            borderRadius: 999,
                            fontSize: 11,
                            fontWeight: 600,
                            background: isShared ? 'var(--accent-forest-soft)' : 'var(--bg-inset)',
                            color: isShared ? 'var(--accent-forest)' : 'var(--text-secondary)',
                            border: isShared
                              ? '1px solid var(--accent-forest-border)'
                              : '1px solid var(--border-subtle)',
                          }}
                        >
                          {isShared ? <Users size={10.5} /> : <Lock size={10.5} />}
                          <span>{sharedGroupName}</span>
                        </span>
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

                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, flexShrink: 0 }}>
                    <div className="tabular-nums" style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--accent-forest)' }}>
                        {formatMoney(progress.savedInPeriod, currency)}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        of {formatMoney(goal.targetAmount, currency)}
                      </div>
                    </div>

                    {isOwn && (
                      <div data-goal-menu style={{ position: 'relative' }}>
                        <button
                          type="button"
                          onClick={() => setOpenMenuGoalId(isMenuOpen ? null : goal.id)}
                          aria-label={`Actions for ${goal.title}`}
                          aria-expanded={isMenuOpen}
                          style={{
                            width: 26,
                            height: 26,
                            borderRadius: 7,
                            display: 'grid',
                            placeItems: 'center',
                            color: 'var(--text-secondary)',
                            background: isMenuOpen ? 'var(--bg-inset)' : 'transparent',
                          }}
                        >
                          <MoreHorizontal size={15} />
                        </button>

                        {isMenuOpen && (
                          <div
                            role="menu"
                            style={{
                              position: 'absolute',
                              right: 0,
                              top: 'calc(100% + 4px)',
                              minWidth: 132,
                              padding: 4,
                              borderRadius: 9,
                              background: 'var(--bg-surface)',
                              border: '1px solid var(--border-strong)',
                              boxShadow: 'var(--shadow-popover)',
                              zIndex: 25,
                              display: 'flex',
                              flexDirection: 'column',
                              gap: 2,
                            }}
                          >
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setOpenMenuGoalId(null);
                                onOpenEditGoal(goal);
                              }}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: 8,
                                padding: '7px 10px',
                                borderRadius: 6,
                                fontSize: 12.5,
                                fontWeight: 500,
                                color: 'var(--text-primary)',
                                textAlign: 'left',
                              }}
                            >
                              <Pencil size={13.5} color="var(--text-secondary)" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setOpenMenuGoalId(null);
                                setConfirmDeleteGoal(goal);
                              }}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: 8,
                                padding: '7px 10px',
                                borderRadius: 6,
                                fontSize: 12.5,
                                fontWeight: 500,
                                color: 'var(--accent-terracotta)',
                                textAlign: 'left',
                              }}
                            >
                              <Trash2 size={13.5} color="var(--accent-terracotta)" />
                              <span>Delete</span>
                            </button>
                          </div>
                        )}
                      </div>
                    )}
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

                {isChoosingHousehold && households.length > 0 && (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                      flexWrap: 'wrap',
                      padding: '8px 10px',
                      borderRadius: 8,
                      background: 'var(--bg-inset)',
                      border: '1px solid var(--border-strong)',
                    }}
                  >
                    <select
                      aria-label="Choose group to share with"
                      value={selectedHouseholdId}
                      onChange={(e) => setSelectedHouseholdId(e.target.value)}
                      style={{
                        flex: 1,
                        minWidth: 130,
                        padding: '5px 8px',
                        borderRadius: 6,
                        border: '1px solid var(--border-strong)',
                        background: 'var(--bg-surface)',
                        color: 'var(--text-primary)',
                        fontSize: 12,
                      }}
                    >
                      {households.map((h) => (
                        <option key={h.id} value={h.id}>
                          {h.name} ({h.currency})
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className={shared.primaryBtn}
                      style={{ padding: '5px 10px', fontSize: 12 }}
                      onClick={() => {
                        onToggleGoalVisibility(goal.id, selectedHouseholdId);
                        setSharingGoalId(null);
                      }}
                    >
                      Share
                    </button>
                    <button
                      type="button"
                      style={{ fontSize: 12, color: 'var(--text-secondary)', padding: '4px 6px' }}
                      onClick={() => setSharingGoalId(null)}
                    >
                      Cancel
                    </button>
                  </div>
                )}

                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    flexWrap: 'wrap',
                  }}
                >
                  <button
                    type="button"
                    className={shared.secondaryBtn}
                    onClick={() => onOpenAddSavings(goal.id)}
                  >
                    <Plus size={14} />
                    <span>Add to goal</span>
                  </button>

                  <button
                    type="button"
                    disabled={!isOwn || (!isShared && households.length === 0)}
                    onClick={() => {
                      if (!isOwn) return;
                      if (isShared) {
                        onToggleGoalVisibility(goal.id);
                        setSharingGoalId(null);
                      } else if (households.length === 1) {
                        onToggleGoalVisibility(goal.id, households[0].id);
                      } else if (households.length > 1) {
                        setSelectedHouseholdId(activeHousehold?.id ?? households[0].id);
                        setSharingGoalId(isChoosingHousehold ? null : goal.id);
                      }
                    }}
                    className={isShared ? shared.badgeShared : shared.badgePersonal}
                    title={
                      isOwn
                        ? isShared
                          ? 'Click to switch to Personal'
                          : 'Click to share with a group'
                        : `Shared by group member in ${sharedGroupName}`
                    }
                    style={{ cursor: isOwn ? 'pointer' : 'default' }}
                  >
                    {isShared ? <Users size={11} /> : <Lock size={11} />}
                    <span>{isShared ? 'Shared' : 'Private'}</span>
                    {isOwn && (
                      <span style={{ opacity: 0.7, marginLeft: 2 }}>
                        {isShared ? <Eye size={10} /> : <EyeOff size={10} />}
                      </span>
                    )}
                  </button>
                </div>
              </section>
            );
          })
        )}
      </div>

      <Pagination currentPage={safePage} totalItems={goals.length} onPageChange={setPage} />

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
          }
          setConfirmDeleteGoal(null);
        }}
      />
    </div>
  );
}
