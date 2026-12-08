import { useState } from 'react';
import { CheckCircle2, Eye, EyeOff, Lock, PiggyBank, Plus, Users } from 'lucide-react';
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
}: GoalsPageProps) {
  const todayIso = getTodayLocalIso();
  const [sharingGoalId, setSharingGoalId] = useState<string | null>(null);
  const [selectedHouseholdId, setSelectedHouseholdId] = useState(
    activeHousehold?.id ?? households[0]?.id ?? ''
  );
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
              ? `Private and shared goals for ${currentUser.firstName}`
              : `Shared goals for ${householdName ?? 'your household'}`}{' '}
            · {formatMoney(totalSaved, currency)} saved of {formatMoney(totalTarget, currency)}{' '}
            in targets.
          </p>
          <p style={{ fontSize: 12.5, color: '#7D8B84', marginTop: 3 }}>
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
            const isShared = goal.scope === 'household';
            const isOwn = goal.ownerId === currentUser.id;
            const sharedGroupName = isShared
              ? households.find((h) => h.id === goal.householdId)?.name
              : undefined;
            const isChoosingHousehold = sharingGoalId === goal.id;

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

                {isChoosingHousehold && households.length > 0 && (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                      flexWrap: 'wrap',
                      padding: '8px 10px',
                      borderRadius: 8,
                      background: '#F4F3EE',
                      border: '1px solid #E2DFD6',
                    }}
                  >
                    <select
                      aria-label="Choose household or group to share with"
                      value={selectedHouseholdId}
                      onChange={(e) => setSelectedHouseholdId(e.target.value)}
                      style={{
                        flex: 1,
                        minWidth: 130,
                        padding: '5px 8px',
                        borderRadius: 6,
                        border: '1px solid #D5D2C8',
                        background: '#FFFFFF',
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
                      style={{ fontSize: 12, color: '#56655E', padding: '4px 6px' }}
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
                          ? 'Click to make Private'
                          : 'Click to share with a household / group'
                        : 'Shared by household member'
                    }
                    style={{ cursor: isOwn ? 'pointer' : 'default' }}
                  >
                    {isShared ? <Users size={11} /> : <Lock size={11} />}
                    <span>
                      {isShared
                        ? sharedGroupName
                          ? `Shared · ${sharedGroupName}`
                          : 'Shared'
                        : 'Private'}
                    </span>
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
    </div>
  );
}
