import { useState } from 'react';
import {
  Check,
  LogOut,
  Monitor,
  Moon,
  Sun,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { LANGUAGE_OPTIONS } from '../lib/i18n';
import type {
  CurrencyCode,
  Household,
  LanguageCode,
  Member,
  SpaceKind,
  ThemePreference,
} from '../types/finance';
import shared from './SharedStyles.module.css';
import styles from './Modals.module.css';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  space: SpaceKind;
  activeHousehold: Household | null;
  currentUser: Member;
  themePreference: ThemePreference;
  personalCurrency: CurrencyCode;
  onChangeTheme: (theme: ThemePreference) => void;
  onSaveAccountSettings: (updates: {
    name: string;
    language: LanguageCode;
    currency: CurrencyCode;
    theme: ThemePreference;
  }) => void;
  onLogout: () => void;
  onRenameGroup: (householdId: string, nextName: string) => void;
  onOpenInviteForGroup: (householdId: string) => void;
  onRemoveGroupMember: (householdId: string, memberId: string) => void;
  onLeaveGroup: (householdId: string) => void;
  onDeleteGroup: (householdId: string) => void;
}

export function SettingsModal({
  open,
  onClose,
  space,
  activeHousehold,
  currentUser,
  themePreference,
  personalCurrency,
  onChangeTheme,
  onSaveAccountSettings,
  onLogout,
  onRenameGroup,
  onOpenInviteForGroup,
  onRemoveGroupMember,
  onLeaveGroup,
  onDeleteGroup,
}: SettingsModalProps) {
  const canShowGroupTab = space === 'household' && activeHousehold !== null;
  const [activeTab, setActiveTab] = useState<'account' | 'group'>('account');

  // Account settings state
  const [nameInput, setNameInput] = useState(currentUser.name);
  const [languageInput, setLanguageInput] = useState<LanguageCode>(currentUser.language);
  const [currencyInput, setCurrencyInput] = useState<CurrencyCode>(personalCurrency);
  const [themeInput, setThemeInput] = useState<ThemePreference>(themePreference);
  const [accountSaved, setAccountSaved] = useState(false);

  // Group settings state (scoped strictly to activeHousehold)
  const [groupNameInput, setGroupNameInput] = useState(activeHousehold?.name ?? '');
  const [groupRenamedSaved, setGroupRenamedSaved] = useState(false);
  const [pendingRemoveMember, setPendingRemoveMember] = useState<Member | null>(null);
  const [confirmLeaveOpen, setConfirmLeaveOpen] = useState(false);
  const [confirmDeleteGroupOpen, setConfirmDeleteGroupOpen] = useState(false);

  if (!open) return null;

  const effectiveTab = canShowGroupTab ? activeTab : 'account';
  const myGroupMembership = activeHousehold?.members.find((m) => m.id === currentUser.id);
  const isGroupOwner = myGroupMembership?.role === 'owner';

  const accountDirty =
    nameInput.trim() !== currentUser.name ||
    languageInput !== currentUser.language ||
    currencyInput !== personalCurrency ||
    themeInput !== themePreference;

  const handleAccountSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = nameInput.trim();
    if (!trimmedName) return;
    onSaveAccountSettings({
      name: trimmedName,
      language: languageInput,
      currency: currencyInput,
      theme: themeInput,
    });
    setAccountSaved(true);
  };

  const handleRenameSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeHousehold || !isGroupOwner) return;
    const trimmed = groupNameInput.trim();
    if (!trimmed || trimmed === activeHousehold.name) return;
    onRenameGroup(activeHousehold.id, trimmed);
    setGroupRenamedSaved(true);
  };

  return (
    <div className={styles.overlay} role="dialog" aria-modal="true" aria-label="Settings">
      <div className={styles.dialog} style={{ maxWidth: 500 }}>
        <div className={styles.header}>
          <div>
            <h2 className={styles.title}>Settings</h2>
            <p className={styles.subtitle}>
              {canShowGroupTab
                ? `Manage your personal account or ${activeHousehold.name}.`
                : 'Manage your account, appearance, language, and currency preferences.'}
            </p>
          </div>
          <button type="button" className={styles.closeBtn} onClick={onClose} aria-label="Close">
            <X size={17} />
          </button>
        </div>

        {canShowGroupTab && (
          <div
            role="tablist"
            aria-label="Settings sections"
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: 4,
              background: 'var(--bg-segmented)',
              padding: 4,
              borderRadius: 10,
              border: '1px solid var(--border-subtle)',
            }}
          >
            <button
              type="button"
              role="tab"
              aria-selected={effectiveTab === 'account'}
              onClick={() => setActiveTab('account')}
              style={{
                padding: '7px 10px',
                borderRadius: 7.5,
                fontSize: 12.5,
                fontWeight: 600,
                background: effectiveTab === 'account' ? 'var(--bg-surface)' : 'transparent',
                color: effectiveTab === 'account' ? 'var(--text-primary)' : 'var(--text-secondary)',
                boxShadow: effectiveTab === 'account' ? 'var(--shadow-card)' : 'none',
              }}
            >
              Account settings
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={effectiveTab === 'group'}
              onClick={() => {
                setActiveTab('group');
                setGroupNameInput(activeHousehold?.name ?? '');
                setGroupRenamedSaved(false);
                setPendingRemoveMember(null);
                setConfirmLeaveOpen(false);
                setConfirmDeleteGroupOpen(false);
              }}
              style={{
                padding: '7px 10px',
                borderRadius: 7.5,
                fontSize: 12.5,
                fontWeight: 600,
                background: effectiveTab === 'group' ? 'var(--bg-surface)' : 'transparent',
                color: effectiveTab === 'group' ? 'var(--text-primary)' : 'var(--text-secondary)',
                boxShadow: effectiveTab === 'group' ? 'var(--shadow-card)' : 'none',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              Group · {activeHousehold.name}
            </button>
          </div>
        )}

        {effectiveTab === 'account' ? (
          <form className={styles.form} onSubmit={handleAccountSubmit}>
            <div style={{ fontSize: 11.5, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-muted)' }}>
              Profile
            </div>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="settings-name">
                Name
              </label>
              <input
                id="settings-name"
                className={styles.input}
                type="text"
                required
                value={nameInput}
                onChange={(e) => {
                  setNameInput(e.target.value);
                  setAccountSaved(false);
                }}
              />
            </div>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="settings-email">
                Email
              </label>
              <input
                id="settings-email"
                className={styles.input}
                type="email"
                value={currentUser.email}
                readOnly
                aria-readonly="true"
                style={{
                  background: 'var(--bg-inset)',
                  color: 'var(--text-secondary)',
                  cursor: 'default',
                }}
              />
              <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                Your email address cannot be changed here.
              </span>
            </div>

            <div
              style={{
                borderTop: '1px solid var(--border-divider)',
                paddingTop: 12,
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
              }}
            >
              <div style={{ fontSize: 11.5, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-muted)' }}>
                Preferences
              </div>

              <div className={styles.field}>
                <span className={styles.label}>Theme</span>
                <div
                  role="group"
                  aria-label="Theme preference"
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(3, 1fr)',
                    gap: 6,
                  }}
                >
                  {(
                    [
                      { id: 'system', label: 'System', Icon: Monitor },
                      { id: 'light', label: 'Light', Icon: Sun },
                      { id: 'dark', label: 'Dark', Icon: Moon },
                    ] as const
                  ).map(({ id, label, Icon }) => {
                    const selected = themeInput === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => {
                          setThemeInput(id);
                          onChangeTheme(id);
                          setAccountSaved(false);
                        }}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: 6,
                          padding: '8px 10px',
                          borderRadius: 8,
                          fontSize: 12.5,
                          fontWeight: 600,
                          border: selected
                            ? '1px solid var(--accent-forest)'
                            : '1px solid var(--border-subtle)',
                          background: selected ? 'var(--accent-forest-soft)' : 'var(--bg-field)',
                          color: selected ? 'var(--accent-forest)' : 'var(--text-secondary)',
                        }}
                      >
                        <Icon size={14} />
                        <span>{label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className={styles.twoCol}>
                <div className={styles.field}>
                  <label className={styles.label} htmlFor="settings-language">
                    Language
                  </label>
                  <select
                    id="settings-language"
                    className={styles.select}
                    value={languageInput}
                    onChange={(e) => {
                      setLanguageInput(e.target.value as LanguageCode);
                      setAccountSaved(false);
                    }}
                  >
                    {LANGUAGE_OPTIONS.map((lang) => (
                      <option key={lang.code} value={lang.code}>
                        {lang.nativeLabel}
                      </option>
                    ))}
                  </select>
                </div>

                <div className={styles.field}>
                  <label className={styles.label} htmlFor="settings-currency">
                    Preferred currency
                  </label>
                  <select
                    id="settings-currency"
                    className={styles.select}
                    value={currencyInput}
                    onChange={(e) => {
                      setCurrencyInput(e.target.value as CurrencyCode);
                      setAccountSaved(false);
                    }}
                  >
                    <option value="CAD">Canadian Dollar (CA$)</option>
                    <option value="INR">Indian Rupee (₹)</option>
                  </select>
                </div>
              </div>
              <p style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: -4 }}>
                Preferred currency updates Personal display formatting without altering saved
                transaction amounts.
              </p>
            </div>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                flexWrap: 'wrap',
              }}
            >
              {accountSaved ? (
                <span
                  role="status"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    fontSize: 12.5,
                    fontWeight: 600,
                    color: 'var(--accent-forest)',
                  }}
                >
                  <Check size={14} />
                  <span>Account settings saved</span>
                </span>
              ) : (
                <span />
              )}

              <div style={{ display: 'inline-flex', gap: 8 }}>
                <button type="button" className={shared.secondaryBtn} onClick={onClose}>
                  Close
                </button>
                <button
                  type="submit"
                  className={shared.primaryBtn}
                  disabled={!nameInput.trim() || (!accountDirty && accountSaved)}
                >
                  Save changes
                </button>
              </div>
            </div>

            <div
              style={{
                borderTop: '1px solid var(--border-divider)',
                paddingTop: 14,
                marginTop: 4,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
              }}
            >
              <div>
                <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-primary)' }}>
                  Session
                </div>
                <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                  Signed in as {currentUser.firstName}
                </div>
              </div>
              <button
                type="button"
                className={shared.secondaryBtn}
                onClick={() => {
                  onClose();
                  onLogout();
                }}
                style={{ color: 'var(--accent-terracotta)' }}
              >
                <LogOut size={14} />
                <span>Log out</span>
              </button>
            </div>
          </form>
        ) : (
          activeHousehold && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 15 }}>
              <div
                style={{
                  padding: '10px 12px',
                  borderRadius: 10,
                  background: 'var(--bg-inset)',
                  border: '1px solid var(--border-subtle)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0 }}>
                  <Users size={16} color="var(--accent-forest)" style={{ flexShrink: 0 }} />
                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        fontSize: 13.5,
                        fontWeight: 700,
                        color: 'var(--text-primary)',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {activeHousehold.name}
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                      Group currency: {activeHousehold.currency} · Settings here apply only to this
                      group
                    </div>
                  </div>
                </div>
              </div>

              {isGroupOwner && (
                <form
                  onSubmit={handleRenameSubmit}
                  style={{ display: 'flex', flexDirection: 'column', gap: 6 }}
                >
                  <label className={styles.label} htmlFor="group-rename-input">
                    Rename group
                  </label>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <input
                      id="group-rename-input"
                      className={styles.input}
                      type="text"
                      required
                      value={groupNameInput}
                      onChange={(e) => {
                        setGroupNameInput(e.target.value);
                        setGroupRenamedSaved(false);
                      }}
                      style={{ flex: 1 }}
                    />
                    <button
                      type="submit"
                      className={shared.primaryBtn}
                      disabled={
                        !groupNameInput.trim() || groupNameInput.trim() === activeHousehold.name
                      }
                    >
                      Save name
                    </button>
                  </div>
                  {groupRenamedSaved && (
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 5,
                        fontSize: 12,
                        fontWeight: 600,
                        color: 'var(--accent-forest)',
                      }}
                    >
                      <Check size={13} />
                      <span>Group name updated</span>
                    </span>
                  )}
                </form>
              )}

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                  }}
                >
                  <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-secondary)' }}>
                    Members ({activeHousehold.members.length})
                  </span>
                  {isGroupOwner && (
                    <button
                      type="button"
                      className={shared.secondaryBtn}
                      style={{ padding: '5px 10px', fontSize: 12 }}
                      onClick={() => {
                        onClose();
                        onOpenInviteForGroup(activeHousehold.id);
                      }}
                    >
                      <UserPlus size={13} />
                      <span>Invite member</span>
                    </button>
                  )}
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {activeHousehold.members.map((m) => {
                    const isSelf = m.id === currentUser.id;
                    return (
                      <div
                        key={m.id}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 10,
                          padding: '8px 10px',
                          borderRadius: 9,
                          background: 'var(--bg-field)',
                          border: '1px solid var(--border-subtle)',
                          fontSize: 12.5,
                        }}
                      >
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                            {m.name}
                            {isSelf ? ' (You)' : ''}
                          </div>
                          <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                            {m.role === 'owner' ? 'Owner' : 'Member'} · {m.email}
                          </div>
                        </div>

                        {isGroupOwner && !isSelf && (
                          <button
                            type="button"
                            onClick={() => setPendingRemoveMember(m)}
                            style={{
                              fontSize: 12,
                              fontWeight: 600,
                              color: 'var(--accent-terracotta)',
                              flexShrink: 0,
                            }}
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {pendingRemoveMember && (
                <div
                  role="alertdialog"
                  aria-label="Confirm removing member"
                  style={{
                    padding: '11px 12px',
                    borderRadius: 10,
                    background: 'var(--accent-terracotta-soft)',
                    border: '1px solid var(--accent-terracotta-border)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                  }}
                >
                  <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text-primary)' }}>
                    Remove {pendingRemoveMember.name} from {activeHousehold.name}?
                  </div>
                  <p style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                    They will lose access to shared transactions, budgets, and goals in{' '}
                    {activeHousehold.name}. Existing historical transactions will not be deleted.
                  </p>
                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                    <button
                      type="button"
                      className={shared.secondaryBtn}
                      style={{ padding: '5px 10px', fontSize: 12 }}
                      onClick={() => setPendingRemoveMember(null)}
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onRemoveGroupMember(activeHousehold.id, pendingRemoveMember.id);
                        setPendingRemoveMember(null);
                      }}
                      style={{
                        padding: '6px 11px',
                        borderRadius: 8,
                        background: 'var(--accent-terracotta)',
                        color: '#FFFFFF',
                        fontSize: 12,
                        fontWeight: 600,
                      }}
                    >
                      Remove member
                    </button>
                  </div>
                </div>
              )}

              <div
                style={{
                  borderTop: '1px solid var(--border-divider)',
                  paddingTop: 14,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                }}
              >
                {isGroupOwner ? (
                  confirmDeleteGroupOpen ? (
                    <div
                      role="alertdialog"
                      aria-label="Confirm deleting group"
                      style={{
                        padding: '11px 12px',
                        borderRadius: 10,
                        background: 'var(--accent-terracotta-soft)',
                        border: '1px solid var(--accent-terracotta-border)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 8,
                      }}
                    >
                      <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text-primary)' }}>
                        Delete {activeHousehold.name}?
                      </div>
                      <p style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                        This permanently deletes the {activeHousehold.name} group workspace, its
                        shared budgets, and pending invitations. Existing transactions and goals stay
                        preserved privately with their creators.
                      </p>
                      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                        <button
                          type="button"
                          className={shared.secondaryBtn}
                          style={{ padding: '5px 10px', fontSize: 12 }}
                          onClick={() => setConfirmDeleteGroupOpen(false)}
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onDeleteGroup(activeHousehold.id);
                          }}
                          style={{
                            padding: '6px 12px',
                            borderRadius: 8,
                            background: 'var(--accent-terracotta)',
                            color: '#FFFFFF',
                            fontSize: 12,
                            fontWeight: 600,
                          }}
                        >
                          Delete group
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 12,
                      }}
                    >
                      <div>
                        <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-primary)' }}>
                          Delete group
                        </div>
                        <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                          Permanently remove {activeHousehold.name} for all members
                        </div>
                      </div>
                      <button
                        type="button"
                        className={shared.secondaryBtn}
                        onClick={() => setConfirmDeleteGroupOpen(true)}
                        style={{ color: 'var(--accent-terracotta)' }}
                      >
                        <Trash2 size={14} />
                        <span>Delete group</span>
                      </button>
                    </div>
                  )
                ) : confirmLeaveOpen ? (
                  <div
                    role="alertdialog"
                    aria-label="Confirm leaving group"
                    style={{
                      padding: '11px 12px',
                      borderRadius: 10,
                      background: 'var(--accent-terracotta-soft)',
                      border: '1px solid var(--accent-terracotta-border)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 8,
                    }}
                  >
                    <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text-primary)' }}>
                      Leave {activeHousehold.name}?
                    </div>
                    <p style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                      You will no longer see shared entries, budgets, or goals in{' '}
                      {activeHousehold.name}. You can be invited back later by the group owner.
                    </p>
                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                      <button
                        type="button"
                        className={shared.secondaryBtn}
                        style={{ padding: '5px 10px', fontSize: 12 }}
                        onClick={() => setConfirmLeaveOpen(false)}
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onLeaveGroup(activeHousehold.id);
                        }}
                        style={{
                          padding: '6px 12px',
                          borderRadius: 8,
                          background: 'var(--accent-terracotta)',
                          color: '#FFFFFF',
                          fontSize: 12,
                          fontWeight: 600,
                        }}
                      >
                        Leave group
                      </button>
                    </div>
                  </div>
                ) : (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 12,
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-primary)' }}>
                        Leave group
                      </div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                        Remove yourself from {activeHousehold.name}
                      </div>
                    </div>
                    <button
                      type="button"
                      className={shared.secondaryBtn}
                      onClick={() => setConfirmLeaveOpen(true)}
                      style={{ color: 'var(--accent-terracotta)' }}
                    >
                      <LogOut size={14} />
                      <span>Leave group</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          )
        )}
      </div>
    </div>
  );
}
