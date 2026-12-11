import { useEffect, useRef, useState } from 'react';
import { Bell, Lock, Menu, Plus, Users } from 'lucide-react';
import { getTranslations } from '../lib/i18n';
import type {
  CurrencyCode,
  LanguageCode,
  NavPage,
  NotificationItem,
  SpaceKind,
} from '../types/finance';
import styles from './TopBar.module.css';

interface TopBarProps {
  space: SpaceKind;
  householdName?: string;
  activePage: NavPage;
  currency: CurrencyCode;
  onChangeCurrency: (currency: CurrencyCode) => void;
  canChangeCurrency: boolean;
  language: LanguageCode;
  notifications: NotificationItem[];
  onMarkAllRead: () => void;
  onOpenAddTransaction: () => void;
  onOpenMobileSidebar: () => void;
}

export function TopBar({
  space,
  householdName,
  activePage,
  currency,
  onChangeCurrency,
  canChangeCurrency,
  language,
  notifications,
  onMarkAllRead,
  onOpenAddTransaction,
  onOpenMobileSidebar,
}: TopBarProps) {
  const [notifOpen, setNotifOpen] = useState(false);
  const notifWrapRef = useRef<HTMLDivElement>(null);

  const unreadCount = notifications.filter((n) => n.unread).length;
  const t = getTranslations(language);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      const target = event.target as Node;
      if (notifWrapRef.current && !notifWrapRef.current.contains(target)) {
        setNotifOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const pageLabels: Record<NavPage, string> = {
    overview: t.navOverview,
    transactions: t.navTransactions,
    budgets: t.navBudgets,
    goals: t.navGoals,
    reports: t.navReports,
    splits: t.navSplits,
  };

  return (
    <header className={styles.topbar}>
      <div className={styles.left}>
        <button
          type="button"
          className={styles.menuBtn}
          onClick={onOpenMobileSidebar}
          aria-label="Open navigation"
        >
          <Menu size={17} />
        </button>

        <div className={styles.breadcrumb}>
          <span className={styles.breadcrumbRoot}>
            {space === 'personal' ? t.personalSpace : householdName ?? t.householdSpace}
          </span>
          <span className={styles.breadcrumbSep}>/</span>
          <span className={styles.breadcrumbCurrent}>{pageLabels[activePage]}</span>
        </div>

        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 5,
            padding: '3px 9px',
            borderRadius: 999,
            fontSize: 11.5,
            fontWeight: 600,
            background: space === 'personal' ? 'var(--accent-forest-soft)' : 'var(--accent-ochre-soft)',
            color: space === 'personal' ? 'var(--accent-forest)' : 'var(--accent-ochre-deep)',
            border:
              space === 'personal'
                ? '1px solid var(--accent-forest-border)'
                : '1px solid var(--accent-ochre-border)',
            whiteSpace: 'nowrap',
          }}
        >
          {space === 'personal' ? <Lock size={11} /> : <Users size={11} />}
          <span>{space === 'personal' ? 'Private' : 'Shared space'}</span>
        </span>
      </div>

      <div className={styles.right}>
        <div
          className={styles.currencySwitch}
          role="group"
          aria-label="Currency selector"
          title={canChangeCurrency ? 'Switch currency' : 'Managed by household owner'}
        >
          <button
            type="button"
            disabled={!canChangeCurrency}
            className={`${styles.currencyBtn} ${currency === 'CAD' ? styles.currencyBtnActive : ''}`}
            onClick={() => onChangeCurrency('CAD')}
          >
            CA$
          </button>
          <button
            type="button"
            disabled={!canChangeCurrency}
            className={`${styles.currencyBtn} ${currency === 'INR' ? styles.currencyBtnActive : ''}`}
            onClick={() => onChangeCurrency('INR')}
          >
            ₹ INR
          </button>
        </div>

        <div className={styles.notifWrap} ref={notifWrapRef}>
          <button
            type="button"
            className={styles.notifBtn}
            onClick={() => setNotifOpen((prev) => !prev)}
            aria-label="Notifications"
            aria-expanded={notifOpen}
          >
            <Bell size={15} strokeWidth={1.8} />
            {unreadCount > 0 && <span className={styles.unreadDot} />}
          </button>

          {notifOpen && (
            <div className={styles.notifPopover}>
              <div className={styles.notifHeader}>
                <span style={{ fontWeight: 600, fontSize: '13px' }}>Notifications</span>
                <button
                  type="button"
                  style={{ fontSize: '12px', color: 'var(--accent-forest)', fontWeight: 600 }}
                  onClick={onMarkAllRead}
                >
                  Mark all read
                </button>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {notifications.length === 0 ? (
                  <p style={{ fontSize: 12, color: 'var(--text-muted)', padding: '8px 4px' }}>
                    No notifications in this space.
                  </p>
                ) : (
                  notifications.map((n) => (
                    <div
                      key={n.id}
                      className={`${styles.notifItem} ${n.unread ? styles.notifItemUnread : ''}`}
                    >
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          gap: 8,
                          fontSize: '12.5px',
                          fontWeight: 600,
                          color: 'var(--text-primary)',
                        }}
                      >
                        <span>{n.title}</span>
                        <span style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: 500 }}>
                          {n.timeLabel}
                        </span>
                      </div>
                      <p style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: 2 }}>{n.detail}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        <button type="button" className={styles.addBtn} onClick={onOpenAddTransaction}>
          <Plus size={15} strokeWidth={2.2} />
          <span className={styles.addBtnText}>{t.addTransaction}</span>
        </button>
      </div>
    </header>
  );
}
