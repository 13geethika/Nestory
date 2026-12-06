import { useState } from 'react';
import { Bell, ChevronLeft, ChevronRight, Lock, Menu, Plus, Users } from 'lucide-react';
import { MONTH_OPTIONS } from '../data/sampleData';
import { getTranslations } from '../lib/i18n';
import type {
  CurrencyCode,
  LanguageCode,
  MonthKey,
  NavPage,
  NotificationItem,
  SpaceKind,
} from '../types/finance';
import styles from './TopBar.module.css';

interface TopBarProps {
  space: SpaceKind;
  householdName?: string;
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
  space,
  householdName,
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
    goals: t.navGoals,
    reports: t.navReports,
    splits: t.navSplits,
  };

  const currentMonthIdx = MONTH_OPTIONS.findIndex((m) => m.key === selectedMonth);

  const handlePrevMonth = () => {
    if (currentMonthIdx < MONTH_OPTIONS.length - 1) {
      onChangeMonth(MONTH_OPTIONS[currentMonthIdx + 1].key);
    }
  };

  const handleNextMonth = () => {
    if (currentMonthIdx > 0) {
      onChangeMonth(MONTH_OPTIONS[currentMonthIdx - 1].key);
    }
  };

  const showMonthControl =
    activePage === 'overview' ||
    activePage === 'transactions' ||
    activePage === 'budgets' ||
    activePage === 'reports';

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
            background: space === 'personal' ? '#E8F1EC' : '#F7F1E2',
            color: space === 'personal' ? '#1F5744' : '#9C7222',
            border: space === 'personal' ? '1px solid #CDE0D5' : '1px solid #E8D9B5',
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

        {showMonthControl && (
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              background: '#FFFFFF',
              border: '1px solid #E7E5DE',
              borderRadius: 9,
              padding: '3px 6px',
            }}
          >
            <button
              type="button"
              onClick={handlePrevMonth}
              disabled={currentMonthIdx >= MONTH_OPTIONS.length - 1}
              aria-label="Previous month"
              style={{
                width: 24,
                height: 24,
                borderRadius: 6,
                display: 'grid',
                placeItems: 'center',
                color: currentMonthIdx >= MONTH_OPTIONS.length - 1 ? '#C7C4BA' : '#56655E',
              }}
            >
              <ChevronLeft size={15} />
            </button>
            <select
              value={selectedMonth}
              onChange={(e) => onChangeMonth(e.target.value as MonthKey)}
              aria-label="Select month"
              style={{
                appearance: 'none',
                border: 'none',
                background: 'transparent',
                fontSize: 13,
                fontWeight: 600,
                color: '#1A2922',
                padding: '2px 6px',
                cursor: 'pointer',
                textAlign: 'center',
              }}
            >
              {MONTH_OPTIONS.map((m) => (
                <option key={m.key} value={m.key}>
                  {m.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleNextMonth}
              disabled={currentMonthIdx <= 0}
              aria-label="Next month"
              style={{
                width: 24,
                height: 24,
                borderRadius: 6,
                display: 'grid',
                placeItems: 'center',
                color: currentMonthIdx <= 0 ? '#C7C4BA' : '#56655E',
              }}
            >
              <ChevronRight size={15} />
            </button>
          </div>
        )}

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
