import { useState } from 'react';
import {
  ArrowLeftRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  Clock,
  FileSpreadsheet,
  Globe,
  Home,
  LayoutGrid,
  MoreHorizontal,
  Plus,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { getTranslations, LANGUAGE_OPTIONS } from '../lib/i18n';
import type { CurrencyCode, Household, LanguageCode, Member, NavPage } from '../types/finance';
import styles from './Sidebar.module.css';

interface SidebarProps {
  households: Household[];
  activeHousehold: Household;
  onSelectHousehold: (id: string) => void;
  onOpenCreateHousehold: () => void;
  activePage: NavPage;
  onSelectPage: (page: NavPage) => void;
  currentUser: Member;
  onSwitchMember: (memberId: string) => void;
  onChangeMemberLanguage: (language: LanguageCode) => void;
  currency: CurrencyCode;
  onChangeCurrency: (currency: CurrencyCode) => void;
  onOpenInviteModal: () => void;
  pendingInviteCount: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  households,
  activeHousehold,
  onSelectHousehold,
  onOpenCreateHousehold,
  activePage,
  onSelectPage,
  currentUser,
  onSwitchMember,
  onChangeMemberLanguage,
  currency,
  onChangeCurrency,
  onOpenInviteModal,
  pendingInviteCount,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const [householdMenuOpen, setHouseholdMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  const t = getTranslations(currentUser.language);

  const navItems: { id: NavPage; label: string; icon: typeof LayoutGrid }[] = [
    { id: 'overview', label: t.navOverview, icon: LayoutGrid },
    { id: 'budgets', label: t.navBudgets, icon: FileSpreadsheet },
    { id: 'splits', label: t.navSplits, icon: ArrowLeftRight },
    { id: 'reports', label: t.navReports, icon: Clock },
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

          <div className={styles.householdWrapper}>
            <button
              type="button"
              className={styles.householdBtn}
              onClick={() => setHouseholdMenuOpen((prev) => !prev)}
              aria-expanded={householdMenuOpen}
            >
              <span className={styles.householdLeft}>
                <span className={styles.householdDot} aria-hidden="true" />
                <span>
                  <span className={styles.householdName} style={{ display: 'block' }}>
                    {activeHousehold.name}
                  </span>
                  <span className={styles.householdSub} style={{ display: 'block' }}>
                    {activeHousehold.country === 'IN' ? 'India' : 'Canada'} · {activeHousehold.currency} ·{' '}
                    {activeHousehold.members.length} members
                  </span>
                </span>
              </span>
              <ChevronDown size={15} color="#56655E" />
            </button>

            {householdMenuOpen && (
              <div className={styles.householdMenu} role="menu">
                {households.map((hh) => {
                  const active = hh.id === activeHousehold.id;
                  return (
                    <button
                      key={hh.id}
                      type="button"
                      className={`${styles.householdOption} ${active ? styles.householdOptionActive : ''}`}
                      onClick={() => {
                        onSelectHousehold(hh.id);
                        setHouseholdMenuOpen(false);
                      }}
                    >
                      <span>
                        <strong style={{ display: 'block', fontWeight: 600, color: '#1A2922' }}>
                          {hh.name}
                        </strong>
                        <span style={{ fontSize: '11.5px', color: '#7D8B84' }}>
                          {hh.country === 'IN' ? 'India' : 'Canada'} · {hh.currency}
                        </span>
                      </span>
                      {active && <Check size={14} color="#1F5744" />}
                    </button>
                  );
                })}
                <div style={{ height: 1, background: '#EEECE6', margin: '6px 4px' }} />
                <button
                  type="button"
                  className={styles.householdOption}
                  style={{ color: '#1F5744', fontWeight: 600 }}
                  onClick={() => {
                    setHouseholdMenuOpen(false);
                    onOpenCreateHousehold();
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <Plus size={14} />
                    <span>{t.createHousehold}</span>
                  </span>
                </button>
              </div>
            )}
          </div>

          <div className={styles.sectionLabel}>{t.workspace}</div>
          <nav className={styles.navList} aria-label="Workspace navigation">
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
          <section className={styles.inviteCard} aria-label="Household invitation">
            <h2 className={styles.inviteTitle}>{t.inviteTitle}</h2>
            <p className={styles.inviteDesc}>
              {t.inviteDesc}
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

          <div className={styles.profileRow}>
            <div className={styles.profileInfo}>
              <div className={styles.avatar}>{currentUser.initials}</div>
              <div style={{ minWidth: 0 }}>
                <div className={styles.profileName}>{currentUser.name}</div>
                <div className={styles.profileSub}>
                  {currentUser.role === 'owner' ? 'Owner' : 'Member'} ·{' '}
                  {LANGUAGE_OPTIONS.find((l) => l.code === currentUser.language)?.nativeLabel}
                </div>
              </div>
            </div>
            <button
              type="button"
              className={styles.moreBtn}
              aria-label="Member, language, and currency settings"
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
                  <span>Preview as member</span>
                </div>
                {activeHousehold.members.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    className={styles.profileMenuItem}
                    onClick={() => {
                      onSwitchMember(m.id);
                      setProfileMenuOpen(false);
                    }}
                  >
                    <span>
                      {m.name} ({m.role})
                    </span>
                    {m.id === currentUser.id && <Check size={14} color="#1F5744" />}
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
                      onChangeMemberLanguage(lang.code);
                      setProfileMenuOpen(false);
                    }}
                  >
                    <span>{lang.nativeLabel}</span>
                    {currentUser.language === lang.code && <Check size={14} color="#1F5744" />}
                  </button>
                ))}

                {currentUser.role === 'owner' && (
                  <>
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
                      Household currency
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
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </aside>
    </>
  );
}
