import { useState } from 'react';
import {
  BarChart3,
  Check,
  ChevronDown,
  Home,
  LayoutGrid,
  PiggyBank,
  Plus,
  ReceiptText,
  Settings,
  Wallet,
  X,
} from 'lucide-react';
import { getTranslations } from '../lib/i18n';
import type {
  CurrencyCode,
  Household,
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
  onOpenCreateGroup: () => void;
  activePage: NavPage;
  onSelectPage: (page: NavPage) => void;
  currentUser: Member;
  currency: CurrencyCode;
  onOpenInviteModal: (householdId: string) => void;
  onOpenSettings: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  space,
  onSelectSpace,
  households,
  activeHousehold,
  onOpenCreateGroup,
  activePage,
  onSelectPage,
  currentUser,
  currency,
  onOpenInviteModal,
  onOpenSettings,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const [spaceMenuOpen, setSpaceMenuOpen] = useState(false);

  const t = getTranslations(currentUser.language);

  const navItems: { id: NavPage; label: string; icon: typeof LayoutGrid }[] = [
    { id: 'overview', label: t.navOverview, icon: LayoutGrid },
    { id: 'transactions', label: t.navTransactions, icon: ReceiptText },
    { id: 'budgets', label: t.navBudgets, icon: Wallet },
    { id: 'goals', label: t.navGoals, icon: PiggyBank },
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

          {/* Space / Group Switcher */}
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
                    background:
                      space === 'personal' ? 'var(--accent-forest)' : 'var(--accent-ochre)',
                    boxShadow:
                      space === 'personal'
                        ? '0 0 0 3px var(--accent-forest-soft)'
                        : '0 0 0 3px var(--accent-ochre-soft)',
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
              <ChevronDown size={15} color="var(--text-secondary)" />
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
                    <strong style={{ display: 'block', fontWeight: 600, color: 'var(--text-primary)' }}>
                      {t.personalSpace}
                    </strong>
                    <span style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
                      Private to {currentUser.firstName}
                    </span>
                  </span>
                  {space === 'personal' && <Check size={14} color="var(--accent-forest)" />}
                </button>

                {households.length > 0 && (
                  <>
                    <div
                      style={{
                        fontSize: '10.5px',
                        fontWeight: 600,
                        color: 'var(--text-muted)',
                        padding: '8px 10px 4px',
                        textTransform: 'uppercase',
                        letterSpacing: '0.06em',
                      }}
                    >
                      Groups
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                      {households.map((hh) => {
                        const active = space === 'household' && activeHousehold?.id === hh.id;
                        return (
                          <div key={hh.id} className={styles.groupRow}>
                            <button
                              type="button"
                              className={`${styles.groupSelectBtn} ${
                                active ? styles.householdOptionActive : ''
                              }`}
                              onClick={() => {
                                onSelectSpace('household', hh.id);
                                setSpaceMenuOpen(false);
                              }}
                            >
                              <span style={{ minWidth: 0 }}>
                                <strong
                                  style={{
                                    display: 'block',
                                    fontWeight: 600,
                                    color: 'var(--text-primary)',
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                    whiteSpace: 'nowrap',
                                  }}
                                >
                                  {hh.name}
                                </strong>
                                <span style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
                                  {hh.currency} · {hh.members.length} members
                                </span>
                              </span>
                              {active && (
                                <Check
                                  size={14}
                                  color="var(--accent-forest)"
                                  style={{ flexShrink: 0 }}
                                />
                              )}
                            </button>

                            <button
                              type="button"
                              className={styles.groupInviteBtn}
                              aria-label="Invite member"
                              title="Invite member"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSpaceMenuOpen(false);
                                onOpenInviteModal(hh.id);
                                onCloseMobile();
                              }}
                            >
                              <Plus size={13} strokeWidth={2.2} />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}

                <div style={{ height: 1, background: 'var(--border-divider)', margin: '6px 4px' }} />
                <button
                  type="button"
                  className={styles.householdOption}
                  style={{ color: 'var(--accent-forest)', fontWeight: 600 }}
                  onClick={() => {
                    setSpaceMenuOpen(false);
                    onOpenCreateGroup();
                    onCloseMobile();
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <Plus size={14} />
                    <span>Create group</span>
                  </span>
                </button>
              </div>
            )}
          </div>

          <div className={styles.sectionLabel}>
            {space === 'personal' ? t.personalSpace : activeHousehold?.name ?? t.householdSpace}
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
          <button
            type="button"
            className={styles.createGroupBtn}
            onClick={() => {
              onOpenCreateGroup();
              onCloseMobile();
            }}
          >
            <Plus size={15} strokeWidth={2.1} />
            <span>Create group</span>
          </button>

          <div className={styles.profileRow}>
            <div className={styles.profileInfo}>
              <div className={styles.avatar}>{currentUser.initials}</div>
              <div style={{ minWidth: 0 }}>
                <div className={styles.profileName}>{currentUser.name}</div>
                <div className={styles.profileSub}>{currency}</div>
              </div>
            </div>
            <button
              type="button"
              className={styles.moreBtn}
              aria-label="Settings"
              title="Settings"
              onClick={() => {
                onOpenSettings();
                onCloseMobile();
              }}
            >
              <Settings size={16} />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
