import { useState } from 'react';
import {
  ArrowLeftRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  Clock,
  FileSpreadsheet,
  Home,
  LayoutGrid,
  MoreHorizontal,
  TrendingUp,
  UserPlus,
  X,
} from 'lucide-react';
import type { CurrencyCode, Household, Member, NavPage } from '../types/finance';
import styles from './Sidebar.module.css';

interface SidebarProps {
  households: Household[];
  activeHousehold: Household;
  onSelectHousehold: (id: string) => void;
  activePage: NavPage;
  onSelectPage: (page: NavPage) => void;
  currentUser: Member;
  currency: CurrencyCode;
  onChangeCurrency: (currency: CurrencyCode) => void;
  onOpenInviteModal: () => void;
  onOpenAccountModal: () => void;
  pendingInviteCount: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: { id: NavPage; label: string; icon: typeof LayoutGrid }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutGrid },
  { id: 'transactions', label: 'Transactions', icon: TrendingUp },
  { id: 'budgets', label: 'Budgets & Goals', icon: FileSpreadsheet },
  { id: 'splits', label: 'Split Expenses', icon: ArrowLeftRight },
  { id: 'reports', label: 'Reports', icon: Clock },
];

export function Sidebar({
  households,
  activeHousehold,
  onSelectHousehold,
  activePage,
  onSelectPage,
  currentUser,
  currency,
  onChangeCurrency,
  onOpenInviteModal,
  onOpenAccountModal,
  pendingInviteCount,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const [householdMenuOpen, setHouseholdMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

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
                    {activeHousehold.spaceLabel} · {activeHousehold.members.length} members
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
                        <span style={{ fontSize: '11.5px', color: '#7D8B84' }}>{hh.spaceLabel}</span>
                      </span>
                      {active && <Check size={14} color="#1F5744" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className={styles.sectionLabel}>Workspace</div>
          <nav className={styles.navList} aria-label="Workspace navigation">
            {NAV_ITEMS.map((item) => {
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
            <h2 className={styles.inviteTitle}>Money works better together</h2>
            <p className={styles.inviteDesc}>
              Bring your household into one clear view.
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
                <span>Invite member</span>
              </span>
              <ArrowUpRight size={14} strokeWidth={2} />
            </button>
          </section>

          <div className={styles.profileRow}>
            <div className={styles.profileInfo}>
              <div className={styles.avatar}>{currentUser.initials}</div>
              <div style={{ minWidth: 0 }}>
                <div className={styles.profileName}>{currentUser.name}</div>
                <div className={styles.profileSub}>{currentUser.accountLabel}</div>
              </div>
            </div>
            <button
              type="button"
              className={styles.moreBtn}
              aria-label="Account and currency settings"
              onClick={() => setProfileMenuOpen((prev) => !prev)}
            >
              <MoreHorizontal size={16} />
            </button>

            {profileMenuOpen && (
              <div className={styles.profileMenu}>
                <div
                  style={{
                    fontSize: '11px',
                    fontWeight: 600,
                    color: '#7D8B84',
                    padding: '4px 10px 6px',
                    textTransform: 'uppercase',
                    letterSpacing: '0.06em',
                  }}
                >
                  Display currency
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
                <div style={{ height: 1, background: '#EEECE6', margin: '6px 4px' }} />
                <button
                  type="button"
                  className={styles.profileMenuItem}
                  onClick={() => {
                    setProfileMenuOpen(false);
                    onOpenAccountModal();
                  }}
                >
                  <span>Supabase &amp; Privacy</span>
                  <ArrowUpRight size={13} color="#56655E" />
                </button>
              </div>
            )}
          </div>
        </div>
      </aside>
    </>
  );
}
