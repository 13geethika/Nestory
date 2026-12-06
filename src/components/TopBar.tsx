import { useState } from 'react';
import { Bell, ChevronLeft, ChevronRight, Lock, Menu, Plus, Users } from 'lucide-react';
import { MONTH_OPTIONS, WEEK_OPTIONS, YEAR_OPTIONS } from '../data/sampleData';
import { getTranslations } from '../lib/i18n';
import type {
  CurrencyCode,
  LanguageCode,
  MonthKey,
  NavPage,
  NotificationItem,
  PeriodGranularity,
  SpaceKind,
  WeekKey,
  YearKey,
} from '../types/finance';
import styles from './TopBar.module.css';

interface TopBarProps {
  space: SpaceKind;
  householdName?: string;
  activePage: NavPage;
  period: PeriodGranularity;
  onChangePeriod: (period: PeriodGranularity) => void;
  selectedWeek: WeekKey;
  onChangeWeek: (week: WeekKey) => void;
  selectedMonth: MonthKey;
  onChangeMonth: (month: MonthKey) => void;
  selectedYear: YearKey;
  onChangeYear: (year: YearKey) => void;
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
  period,
  onChangePeriod,
  selectedWeek,
  onChangeWeek,
  selectedMonth,
  onChangeMonth,
  selectedYear,
  onChangeYear,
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

  const showUnifiedPeriodControl = activePage === 'overview' || activePage === 'reports';
  const showMonthOnlyControl = activePage === 'transactions' || activePage === 'budgets';

  const effectivePeriod: PeriodGranularity = showUnifiedPeriodControl ? period : 'monthly';

  const activeList =
    effectivePeriod === 'weekly'
      ? WEEK_OPTIONS
      : effectivePeriod === 'yearly'
        ? YEAR_OPTIONS
        : MONTH_OPTIONS;

  const activeValue =
    effectivePeriod === 'weekly'
      ? selectedWeek
      : effectivePeriod === 'yearly'
        ? selectedYear
        : selectedMonth;

  const currentIdx = activeList.findIndex((item) => item.key === activeValue);

  const handlePrev = () => {
    if (currentIdx < activeList.length - 1) {
      const nextKey = activeList[currentIdx + 1].key;
      if (effectivePeriod === 'weekly') onChangeWeek(nextKey as WeekKey);
      else if (effectivePeriod === 'yearly') onChangeYear(nextKey as YearKey);
      else onChangeMonth(nextKey as MonthKey);
    }
  };

  const handleNext = () => {
    if (currentIdx > 0) {
      const nextKey = activeList[currentIdx - 1].key;
      if (effectivePeriod === 'weekly') onChangeWeek(nextKey as WeekKey);
      else if (effectivePeriod === 'yearly') onChangeYear(nextKey as YearKey);
      else onChangeMonth(nextKey as MonthKey);
    }
  };

  const handleSelectValue = (val: string) => {
    if (effectivePeriod === 'weekly') onChangeWeek(val as WeekKey);
    else if (effectivePeriod === 'yearly') onChangeYear(val as YearKey);
    else onChangeMonth(val as MonthKey);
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

        {showUnifiedPeriodControl && (
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              background: '#EFEDE6',
              border: '1px solid #E7E5DE',
              borderRadius: 9,
              padding: 2.5,
            }}
            role="group"
            aria-label="Period granularity"
          >
            {(['weekly', 'monthly', 'yearly'] as PeriodGranularity[]).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => onChangePeriod(p)}
                style={{
                  padding: '4px 9px',
                  borderRadius: 6.5,
                  fontSize: 12,
                  fontWeight: period === p ? 600 : 500,
                  background: period === p ? '#FFFFFF' : 'transparent',
                  color: period === p ? '#1A2922' : '#56655E',
                  boxShadow: period === p ? '0 1px 2px rgba(26,41,34,0.06)' : 'none',
                }}
              >
                {p === 'weekly' ? t.weekly : p === 'monthly' ? t.monthly : t.yearly}
              </button>
            ))}
          </div>
        )}

        {(showUnifiedPeriodControl || showMonthOnlyControl) && (
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 3,
              background: '#FFFFFF',
              border: '1px solid #E7E5DE',
              borderRadius: 9,
              padding: '3px 6px',
            }}
          >
            <button
              type="button"
              onClick={handlePrev}
              disabled={currentIdx >= activeList.length - 1}
              aria-label="Previous period"
              style={{
                width: 24,
                height: 24,
                borderRadius: 6,
                display: 'grid',
                placeItems: 'center',
                color: currentIdx >= activeList.length - 1 ? '#C7C4BA' : '#56655E',
              }}
            >
              <ChevronLeft size={15} />
            </button>
            <select
              value={activeValue}
              onChange={(e) => handleSelectValue(e.target.value)}
              aria-label="Select period"
              style={{
                appearance: 'none',
                border: 'none',
                background: 'transparent',
                fontSize: 12.5,
                fontWeight: 600,
                color: '#1A2922',
                padding: '2px 6px',
                cursor: 'pointer',
                textAlign: 'center',
              }}
            >
              {activeList.map((item) => (
                <option key={item.key} value={item.key}>
                  {item.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleNext}
              disabled={currentIdx <= 0}
              aria-label="Next period"
              style={{
                width: 24,
                height: 24,
                borderRadius: 6,
                display: 'grid',
                placeItems: 'center',
                color: currentIdx <= 0 ? '#C7C4BA' : '#56655E',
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
