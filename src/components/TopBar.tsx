import { useState } from 'react';
import { Bell, ChevronDown, Menu, Plus } from 'lucide-react';
import { getTranslations } from '../lib/i18n';
import type {
  CurrencyCode,
  LanguageCode,
  MonthKey,
  NavPage,
  NotificationItem,
} from '../types/finance';
import { MONTH_OPTIONS } from '../data/sampleData';
import styles from './TopBar.module.css';

interface TopBarProps {
  activePage: NavPage;
  selectedMonth: MonthKey;
  onChangeMonth: (month: MonthKey) => void;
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
  activePage,
  selectedMonth,
  onChangeMonth,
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
  const unreadCount = notifications.filter((n) => n.unread).length;
  const t = getTranslations(language);

  const pageLabels: Record<NavPage, string> = {
    overview: t.navOverview,
    transactions: t.navTransactions,
    budgets: t.navBudgets,
    splits: t.navSplits,
    reports: t.navReports,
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
          <span className={styles.breadcrumbRoot}>{t.workspace}</span>
          <span className={styles.breadcrumbSep}>/</span>
          <span className={styles.breadcrumbCurrent}>{pageLabels[activePage]}</span>
        </div>
      </div>

      <div className={styles.right}>
        <div
          className={styles.currencySwitch}
          role="group"
          aria-label="Currency selector"
          title={canChangeCurrency ? 'Change household currency' : 'Managed by household owner'}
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

        <div className={styles.monthSelectWrap}>
          <select
            className={styles.monthSelect}
            value={selectedMonth}
            onChange={(e) => onChangeMonth(e.target.value as MonthKey)}
            aria-label="Select month"
          >
            {MONTH_OPTIONS.map((m) => (
              <option key={m.key} value={m.key}>
                {m.label}
              </option>
            ))}
          </select>
          <ChevronDown size={14} className={styles.monthChevron} />
        </div>

        <div className={styles.notifWrap}>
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
                  style={{ fontSize: '12px', color: '#1F5744', fontWeight: 600 }}
                  onClick={onMarkAllRead}
                >
                  Mark all read
                </button>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {notifications.length === 0 ? (
                  <p style={{ fontSize: 12, color: '#7D8B84', padding: '8px 4px' }}>
                    No notifications for this household.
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
                          color: '#1A2922',
                        }}
                      >
                        <span>{n.title}</span>
                        <span style={{ fontSize: '11px', color: '#7D8B84', fontWeight: 500 }}>
                          {n.timeLabel}
                        </span>
                      </div>
                      <p style={{ fontSize: '12px', color: '#56655E', marginTop: 2 }}>{n.detail}</p>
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
