import { useState } from 'react';
import {
  ArrowLeftRight,
  ArrowUpRight,
  BarChart3,
  Check,
  ChevronDown,
  Globe,
  Home,
  LayoutGrid,
  ListOrdered,
  MoreHorizontal,
  PiggyBank,
  Plus,
  UserPlus,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { getTranslations, LANGUAGE_OPTIONS } from '../lib/i18n';
import type {
  CurrencyCode,
  Household,
  LanguageCode,
  Member,
  NavPage,
  SpaceKind,
} from '../types/finance';
import styles from './Sidebar.module.css';

interface SidebarProps {
  space: SpaceKind;
  onSelectSpace: (space: SpaceKind, householdId?: string) => void;
  households: Household[];
  activeHousehold: Household | null;
  onOpenHouseholdAction: () => void;
  activePage: NavPage;
  onSelectPage: (page: NavPage) => void;
  currentUser: Member;
  allUsers: Member[];
  onSwitchUser: (userId: string) => void;
  onChangeLanguage: (language: LanguageCode) => void;
  currency: CurrencyCode;
  onChangeCurrency: (currency: CurrencyCode) => void;
  onOpenInviteModal: () => void;
  pendingInviteCount: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  space,
  onSelectSpace,
  households,
  activeHousehold,
  onOpenHouseholdAction,
  activePage,
  onSelectPage,
  currentUser,
  allUsers,
  onSwitchUser,
  onChangeLanguage,
  currency,
  onChangeCurrency,
  onOpenInviteModal,
  pendingInviteCount,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const [spaceMenuOpen, setSpaceMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  const t = getTranslations(currentUser.language);

  const navItems: { id: NavPage; label: string; icon: typeof LayoutGrid }[] =
    space === 'personal'
      ? [
          { id: 'overview', label: t.navOverview, icon: LayoutGrid },
          { id: 'transactions', label: t.navTransactions, icon: ListOrdered },
          { id: 'budgets', label: t.navBudgets, icon: Wallet },
          { id: 'goals', label: t.navGoals, icon: PiggyBank },
          { id: 'reports', label: t.navReports, icon: BarChart3 },
        ]
      : [
          { id: 'overview', label: t.navOverview, icon: LayoutGrid },
          { id: 'transactions', label: t.navTransactions, icon: ListOrdered },
          { id: 'budgets', label: t.navBudgets, icon: Wallet },
          { id: 'goals', label: t.navGoals, icon: PiggyBank },
          { id: 'splits', label: t.navSplits, icon: ArrowLeftRight },
          { id: 'reports', label: t.navReports, icon: BarChart3 },
        ];

  return (
    <>
      {mobileOpen && <div className={styles.backdrop} onClick={onCloseMobile} aria-hidden="true" />}
      <aside
        className={`${styles.sidebar} ${mobileOpen ? styles.sidebarOpen : ''}`}
        aria-label="Primary sidebar"
      >
        <div className={styles.topGroup}>
          <div className={styles.brandRow}>
            <div className={styles.brandLockup}>
              <div className={styles.logoMark} aria-hidden="true">
                <Home size={16} strokeWidth={2} />
              </div>
              <span className={styles.brandName}>Nestwise</span>
            </div>
            <button
              type="button"
              className={styles.mobileClose}
              onClick={onCloseMobile}
              aria-label="Close navigation"
            >
              <X size={18} />
            </button>
          </div>

          {/* Space Switcher: Personal space (default) vs optional Households */}
          <div className={styles.householdWrapper}>
            <button
              type="button"
              className={styles.householdBtn}
              onClick={() => setSpaceMenuOpen((prev) => !prev)}
              aria-expanded={spaceMenuOpen}
            >
              <span className={styles.householdLeft}>
                <span
                  className={styles.householdDot}
                  style={{
                    background: space === 'personal' ? '#1F5744' : '#C7983E',
                    boxShadow:
                      space === 'personal' ? '0 0 0 3px #E8F1EC' : '0 0 0 3px #F7F1E2',
                  }}
                  aria-hidden="true"
                />
                <span>
                  <span className={styles.householdName} style={{ display: 'block' }}>
                    {space === 'personal' ? t.personalSpace : activeHousehold?.name}
                  </span>
                  <span className={styles.householdSub} style={{ display: 'block' }}>
                    {space === 'personal'
                      ? `${currentUser.firstName} · Private`
                      : `${activeHousehold?.currency ?? 'CAD'} · ${
                          activeHousehold?.members.length ?? 0
                        } members`}
                  </span>
                </span>
              </span>
              <ChevronDown size={15} color="#56655E" />
            </button>

            {spaceMenuOpen && (
              <div className={styles.householdMenu} role="menu">
                <button
                  type="button"
                  className={`${styles.householdOption} ${
                    space === 'personal' ? styles.householdOptionActive : ''
                  }`}
                  onClick={() => {
                    onSelectSpace('personal');
                    setSpaceMenuOpen(false);
                  }}
                >
                  <span>
                    <strong style={{ display: 'block', fontWeight: 600, color: '#1A2922' }}>
                      {t.personalSpace}
                    </strong>
                    <span style={{ fontSize: '11.5px', color: '#7D8B84' }}>
                      Private to {currentUser.firstName}
                    </span>
                  </span>
                  {space === 'personal' && <Check size={14} color="#1F5744" />}
                </button>

                {households.length > 0 && (
                  <>
                    <div
                      style={{
                        fontSize: '10.5px',
                        fontWeight: 600,
                        color: '#7D8B84',
                        padding: '8px 10px 4px',
                        textTransform: 'uppercase',
                        letterSpacing: '0.06em',
                      }}
                    >
                      Households
                    </div>
                    {households.map((hh) => {
                      const active = space === 'household' && activeHousehold?.id === hh.id;
                      return (
                        <button
                          key={hh.id}
                          type="button"
                          className={`${styles.householdOption} ${
                            active ? styles.householdOptionActive : ''
                          }`}
                          onClick={() => {
                            onSelectSpace('household', hh.id);
                            setSpaceMenuOpen(false);
                          }}
                        >
                          <span>
                            <strong style={{ display: 'block', fontWeight: 600, color: '#1A2922' }}>
                              {hh.name}
                            </strong>
                            <span style={{ fontSize: '11.5px', color: '#7D8B84' }}>
                              Shared space · {hh.currency}
                            </span>
                          </span>
                          {active && <Check size={14} color="#1F5744" />}
                        </button>
                      );
                    })}
                  </>
                )}

                <div style={{ height: 1, background: '#EEECE6', margin: '6px 4px' }} />
                <button
                  type="button"
                  className={styles.householdOption}
                  style={{ color: '#1F5744', fontWeight: 600 }}
                  onClick={() => {
                    setSpaceMenuOpen(false);
                    onOpenHouseholdAction();
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <Plus size={14} />
                    <span>{t.createOrJoinHousehold}</span>
                  </span>
                </button>
              </div>
            )}
          </div>

          <div className={styles.sectionLabel}>
            {space === 'personal' ? t.personalSpace : t.householdSpace}
          </div>
          <nav className={styles.navList} aria-label="Space navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activePage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`${styles.navItem} ${isActive ? styles.navItemActive : ''}`}
                  onClick={() => {
                    onSelectPage(item.id);
                    onCloseMobile();
                  }}
                >
                  <Icon size={16} strokeWidth={1.8} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className={styles.bottomGroup}>
          {space === 'personal' ? (
            <div style={{ padding: '4px 4px 2px' }}>
              <button
                type="button"
                onClick={() => {
                  onOpenHouseholdAction();
                  onCloseMobile();
                }}
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  padding: '8px 10px',
                  borderRadius: 8,
                  fontSize: 12.5,
                  fontWeight: 500,
                  color: '#56655E',
                  textAlign: 'left',
                }}
                className={styles.navItem}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                  <Users size={15} strokeWidth={1.75} />
                  <span>{t.createOrJoinHousehold}</span>
                </span>
                <ArrowUpRight size={13} />
              </button>
            </div>
          ) : (
            <section className={styles.inviteCard} aria-label="Household invitation">
              <h2 className={styles.inviteTitle}>Household members</h2>
              <p className={styles.inviteDesc}>
                Only entries marked Shared appear here.
                {pendingInviteCount > 0 ? ` (${pendingInviteCount} pending)` : ''}
              </p>
              <button
                type="button"
                className={styles.inviteButton}
                onClick={() => {
                  onOpenInviteModal();
                  onCloseMobile();
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                  <UserPlus size={14} strokeWidth={2} />
                  <span>{t.inviteMember}</span>
                </span>
                <ArrowUpRight size={14} strokeWidth={2} />
              </button>
            </section>
          )}

          <div className={styles.profileRow}>
            <div className={styles.profileInfo}>
              <div className={styles.avatar}>{currentUser.initials}</div>
              <div style={{ minWidth: 0 }}>
                <div className={styles.profileName}>{currentUser.name}</div>
                <div className={styles.profileSub}>
                  {LANGUAGE_OPTIONS.find((l) => l.code === currentUser.language)?.nativeLabel} ·{' '}
                  {currency}
                </div>
              </div>
            </div>
            <button
              type="button"
              className={styles.moreBtn}
              aria-label="Account, language, and currency settings"
              onClick={() => setProfileMenuOpen((prev) => !prev)}
            >
              <MoreHorizontal size={16} />
            </button>

            {profileMenuOpen && (
              <div className={styles.profileMenu} style={{ width: 236 }}>
                <div
                  style={{
                    fontSize: '10.5px',
                    fontWeight: 600,
                    color: '#7D8B84',
                    padding: '4px 10px 4px',
                    textTransform: 'uppercase',
                    letterSpacing: '0.06em',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 5,
                  }}
                >
                  <Users size={11} />
                  <span>Preview user</span>
                </div>
                {allUsers.map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    className={styles.profileMenuItem}
                    onClick={() => {
                      onSwitchUser(u.id);
                      setProfileMenuOpen(false);
                    }}
                  >
                    <span>{u.name}</span>
                    {u.id === currentUser.id && <Check size={14} color="#1F5744" />}
                  </button>
                ))}

                <div style={{ height: 1, background: '#EEECE6', margin: '6px 4px' }} />
                <div
                  style={{
                    fontSize: '10.5px',
                    fontWeight: 600,
                    color: '#7D8B84',
                    padding: '4px 10px 4px',
                    textTransform: 'uppercase',
                    letterSpacing: '0.06em',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 5,
                  }}
                >
                  <Globe size={11} />
                  <span>{t.languageLabel}</span>
                </div>
                {LANGUAGE_OPTIONS.map((lang) => (
                  <button
                    key={lang.code}
                    type="button"
                    className={styles.profileMenuItem}
                    onClick={() => {
                      onChangeLanguage(lang.code);
                      setProfileMenuOpen(false);
                    }}
                  >
                    <span>{lang.nativeLabel}</span>
                    {currentUser.language === lang.code && <Check size={14} color="#1F5744" />}
                  </button>
                ))}

                <div style={{ height: 1, background: '#EEECE6', margin: '6px 4px' }} />
                <div
                  style={{
                    fontSize: '10.5px',
                    fontWeight: 600,
                    color: '#7D8B84',
                    padding: '4px 10px 4px',
                    textTransform: 'uppercase',
                    letterSpacing: '0.06em',
                  }}
                >
                  Currency
                </div>
                <button
                  type="button"
                  className={styles.profileMenuItem}
                  onClick={() => {
                    onChangeCurrency('CAD');
                    setProfileMenuOpen(false);
                  }}
                >
                  <span>Canadian Dollar (CA$)</span>
                  {currency === 'CAD' && <Check size={14} color="#1F5744" />}
                </button>
                <button
                  type="button"
                  className={styles.profileMenuItem}
                  onClick={() => {
                    onChangeCurrency('INR');
                    setProfileMenuOpen(false);
                  }}
                >
                  <span>Indian Rupee (₹)</span>
                  {currency === 'INR' && <Check size={14} color="#1F5744" />}
                </button>
              </div>
            )}
          </div>
        </div>
      </aside>
    </>
  );
}
