import { useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  Home,
  KeyRound,
  Lock,
  Mail,
  MessageSquare,
  ShieldCheck,
  User,
  Users,
  Wallet,
} from 'lucide-react';
import {
  confirmPasswordResetApi,
  loginAccount,
  registerAccount,
  requestPasswordResetOtpApi,
  type BootstrapPayload,
  type InvitationPreview,
} from '../lib/apiClient';
import { LANGUAGE_OPTIONS } from '../lib/i18n';
import type { CurrencyCode, LanguageCode } from '../types/finance';
import styles from './AuthScreen.module.css';

interface AuthScreenProps {
  invitePreview?: InvitationPreview | null;
  inviteNotice?: string | null;
  onAuthenticated: (bootstrap: BootstrapPayload) => void;
}

type PageView = 'landing' | 'auth' | 'contact';
type AuthMode = 'login' | 'register' | 'forgot';
type HeroScenario = 'personal' | 'shared';
type ShowcasePillar = 'overview' | 'budgets' | 'goals' | 'reports' | 'groups';

const SHOWCASE_PILLARS: Record<
  ShowcasePillar,
  {
    label: string;
    eyebrow: string;
    title: string;
    description: string;
  }
> = {
  overview: {
    label: 'Overview',
    eyebrow: 'Snapshot',
    title: 'See income, expenses, and savings at a glance',
    description:
      'Switch between day, week, month, year, or custom date ranges while your savings rate and category breakdown update automatically.',
  },
  budgets: {
    label: 'Budgets',
    eyebrow: 'Spending limits',
    title: 'Stay ahead of monthly category limits',
    description:
      'Set monthly limits on your expense categories and get timely reminders as spending reaches 80%, 90%, or 100%.',
  },
  goals: {
    label: 'Goals',
    eyebrow: 'Savings plans',
    title: 'Put money aside without distorting expenses',
    description:
      'Track contributions toward personal or household goals separately from everyday spending, with a notification when targets are met.',
  },
  reports: {
    label: 'Reports',
    eyebrow: 'Trends & comparisons',
    title: 'Compare any two months or years cleanly',
    description:
      'Review daily or 12-month goal progress, compare spending against limits, and track savings-rate changes over time.',
  },
  groups: {
    label: 'Shared Groups',
    eyebrow: 'Households',
    title: 'Share selected items without mixing personal money',
    description:
      'Personal records stay private by default. Invite others by email or link into dedicated household spaces whenever you choose.',
  },
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function toFriendlyRecoveryMessage(raw: string, hasPreviewCode: boolean): string {
  if (hasPreviewCode) {
    return 'Use the 6-digit verification code below to set a new password.';
  }
  return raw.replace(/\bOTP\b/gi, 'verification code');
}

export function AuthScreen({
  invitePreview = null,
  inviteNotice = null,
  onAuthenticated,
}: AuthScreenProps) {
  const hasPendingInvite = Boolean((invitePreview && invitePreview.status === 'pending') || inviteNotice);
  const [view, setView] = useState<PageView>(hasPendingInvite ? 'auth' : 'landing');
  const [heroScenario, setHeroScenario] = useState<HeroScenario>('personal');
  const [activeShowcase, setActiveShowcase] = useState<ShowcasePillar>('overview');

  const personalTabRef = useRef<HTMLButtonElement | null>(null);
  const sharedTabRef = useRef<HTMLButtonElement | null>(null);

  const [mode, setMode] = useState<AuthMode>(
    invitePreview && invitePreview.status === 'pending'
      ? invitePreview.hasAccount
        ? 'login'
        : 'register'
      : 'login'
  );
  const [name, setName] = useState('');
  const [email, setEmail] = useState(
    invitePreview && invitePreview.status === 'pending' ? invitePreview.email : ''
  );
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [preferredCurrency, setPreferredCurrency] = useState<CurrencyCode>('CAD');
  const [language, setLanguage] = useState<LanguageCode>('en');

  // Password recovery state
  const [forgotStep, setForgotStep] = useState<'request' | 'verify'>('request');
  const [resetCodeInput, setResetCodeInput] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [recoveryInfo, setRecoveryInfo] = useState<{
    message: string;
    previewCode?: string;
  } | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Contact support form state
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactTopic, setContactTopic] = useState('Account & sign in');
  const [contactMessage, setContactMessage] = useState('');
  const [contactError, setContactError] = useState<string | null>(null);
  const [contactSubmitted, setContactSubmitted] = useState(false);
  const [contactCopied, setContactCopied] = useState(false);

  const scrollToTop = () => {
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const switchAuthMode = (next: AuthMode) => {
    setMode(next);
    setError(null);
    if (next !== 'login') {
      setSuccessMsg(null);
    }
    if (next === 'forgot') {
      setForgotStep('request');
      setResetCodeInput('');
      setNewPassword('');
      setRecoveryInfo(null);
    }
  };

  const openAuthPage = (nextMode: AuthMode) => {
    switchAuthMode(nextMode);
    setView('auth');
    scrollToTop();
  };

  const openLandingPage = () => {
    setView('landing');
    setError(null);
    scrollToTop();
  };

  const openContactPage = () => {
    setContactError(null);
    setContactSubmitted(false);
    setContactCopied(false);
    setView('contact');
    scrollToTop();
  };

  const exploreApp = () => {
    if (typeof document !== 'undefined') {
      document.getElementById('showcase')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleHeroKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft' || e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      if (e.key === 'Home') {
        setHeroScenario('personal');
        personalTabRef.current?.focus();
      } else if (e.key === 'End') {
        setHeroScenario('shared');
        sharedTabRef.current?.focus();
      } else {
        const next: HeroScenario = heroScenario === 'personal' ? 'shared' : 'personal';
        setHeroScenario(next);
        if (next === 'personal') {
          personalTabRef.current?.focus();
        } else {
          sharedTabRef.current?.focus();
        }
      }
    }
  };

  const handleLoginOrRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    const trimmedEmail = email.trim();
    if (mode === 'register' && name.trim().length < 2) {
      setError('Please enter your full name (at least 2 characters).');
      return;
    }
    if (!EMAIL_PATTERN.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'login') {
        const res = await loginAccount({ email: trimmedEmail, password });
        onAuthenticated(res.bootstrap);
      } else if (mode === 'register') {
        const res = await registerAccount({
          name: name.trim(),
          email: trimmedEmail,
          password,
          preferredCurrency,
          language,
        });
        onAuthenticated(res.bootstrap);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    const trimmedEmail = email.trim();
    if (!EMAIL_PATTERN.test(trimmedEmail)) {
      setError('Please enter a valid account email address.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await requestPasswordResetOtpApi(trimmedEmail);
      setRecoveryInfo({
        message: toFriendlyRecoveryMessage(res.message, Boolean(res.previewOtp)),
        previewCode: res.previewOtp,
      });
      setForgotStep('verify');
      setResetCodeInput(res.previewOtp ?? '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send verification code.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const code = resetCodeInput.trim();
    if (!/^\d{6}$/.test(code)) {
      setError('Please enter the 6-digit verification code.');
      return;
    }
    if (newPassword.length < 6) {
      setError('New password must be at least 6 characters.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await confirmPasswordResetApi({
        email: email.trim(),
        otp: code,
        newPassword,
      });
      setMode('login');
      setPassword('');
      setResetCodeInput('');
      setNewPassword('');
      setRecoveryInfo(null);
      setForgotStep('request');
      setSuccessMsg(res.message.replace(/\bOTP\b/gi, 'verification code'));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update password.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleContactSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setContactError(null);

    if (contactName.trim().length < 2) {
      setContactError('Please enter your name.');
      return;
    }
    if (!EMAIL_PATTERN.test(contactEmail.trim())) {
      setContactError('Please enter a valid email address so support can reply.');
      return;
    }
    if (contactMessage.trim().length < 10) {
      setContactError('Please include a brief message (at least 10 characters).');
      return;
    }

    setContactSubmitted(true);
  };

  const handleCopySupportNote = async () => {
    const summary = [
      `Topic: ${contactTopic}`,
      `From: ${contactName.trim()} (${contactEmail.trim()})`,
      `Message: ${contactMessage.trim()}`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(summary);
      setContactCopied(true);
    } catch {
      setContactCopied(false);
    }
  };

  /* ===========================
     Focused Dedicated Sign-In / Create Account / Recovery Page
     =========================== */
  if (view === 'auth') {
    return (
      <div className={styles.subpage}>
        <header className={styles.subpageHeader}>
          <button type="button" className={styles.subpageBrand} onClick={openLandingPage}>
            <span className={styles.subpageBadge}>
              <Home size={17} />
            </span>
            <span>Nestwise</span>
          </button>

          <button type="button" className={styles.backHomeBtn} onClick={openLandingPage}>
            <ArrowLeft size={14} />
            <span>Back to home</span>
          </button>
        </header>

        <main className={styles.subpageMain}>
          <section className={styles.authCard} aria-label="Account sign in">
            <div className={styles.cardHeader}>
              <h1 className={styles.cardTitle}>
                {mode === 'login'
                  ? 'Sign in to Nestwise'
                  : mode === 'register'
                    ? 'Create account'
                    : 'Reset your password'}
              </h1>
              <p className={styles.cardSubtitle}>
                {mode === 'login'
                  ? 'Enter your email and password to open your workspace.'
                  : mode === 'register'
                    ? 'Start tracking personal money privately, with shared groups anytime.'
                    : forgotStep === 'request'
                      ? 'Enter your email address to receive a 6-digit verification code.'
                      : 'Enter the 6-digit code and choose a new password.'}
              </p>
            </div>

            {invitePreview && invitePreview.status === 'pending' && (
              <div className={styles.successBox} role="status">
                <Mail size={15} style={{ flexShrink: 0, marginTop: 2 }} />
                <div>
                  <strong>Group invite: {invitePreview.householdName}</strong> —{' '}
                  {invitePreview.hasAccount ? 'Sign in' : 'Create an account'} with{' '}
                  <strong>{invitePreview.email}</strong>.
                </div>
              </div>
            )}

            {inviteNotice && (
              <div className={styles.errorBox} role="status">
                <AlertCircle size={15} style={{ flexShrink: 0, marginTop: 1 }} />
                <span>{inviteNotice}</span>
              </div>
            )}

            {successMsg && (
              <div className={styles.successBox} role="status">
                <CheckCircle2 size={15} style={{ flexShrink: 0, marginTop: 2 }} />
                <span>{successMsg}</span>
              </div>
            )}

            {mode === 'forgot' ? (
              forgotStep === 'request' ? (
                <form className={styles.form} onSubmit={handleRequestCode} noValidate>
                  <div className={styles.field}>
                    <label className={styles.label} htmlFor="forgot-email">
                      Email address
                    </label>
                    <input
                      id="forgot-email"
                      className={styles.input}
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (error) setError(null);
                      }}
                      placeholder="name@example.com"
                    />
                  </div>

                  {error && (
                    <div className={styles.errorBox} role="alert">
                      <AlertCircle size={15} style={{ flexShrink: 0, marginTop: 1 }} />
                      <span>{error}</span>
                    </div>
                  )}

                  <button type="submit" className={styles.submitBtn} disabled={submitting}>
                    <Mail size={15} />
                    <span>{submitting ? 'Sending code...' : 'Send verification code'}</span>
                  </button>
                </form>
              ) : (
                <form className={styles.form} onSubmit={handleResetPassword} noValidate>
                  {recoveryInfo && (
                    <div className={styles.successBox} role="status">
                      <KeyRound size={15} style={{ flexShrink: 0, marginTop: 2 }} />
                      <div>
                        <div>{recoveryInfo.message}</div>
                        {recoveryInfo.previewCode && (
                          <div className={styles.codePreviewPill} aria-label="Verification code">
                            {recoveryInfo.previewCode}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  <div className={styles.field}>
                    <div className={styles.labelRow}>
                      <label className={styles.label} htmlFor="reset-code">
                        6-digit verification code
                      </label>
                      <button
                        type="button"
                        className={styles.inlineLink}
                        onClick={() => {
                          setForgotStep('request');
                          setError(null);
                        }}
                      >
                        Resend code
                      </button>
                    </div>
                    <input
                      id="reset-code"
                      className={styles.input}
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={resetCodeInput}
                      onChange={(e) => {
                        setResetCodeInput(e.target.value.replace(/\D/g, '').slice(0, 6));
                        if (error) setError(null);
                      }}
                      placeholder="Enter 6-digit code"
                    />
                  </div>

                  <div className={styles.field}>
                    <label className={styles.label} htmlFor="reset-new-password">
                      New password
                    </label>
                    <div className={styles.inputWrap}>
                      <input
                        id="reset-new-password"
                        className={styles.input}
                        type={showNewPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        value={newPassword}
                        onChange={(e) => {
                          setNewPassword(e.target.value);
                          if (error) setError(null);
                        }}
                        placeholder="At least 6 characters"
                        style={{ paddingRight: 40 }}
                      />
                      <button
                        type="button"
                        className={styles.passwordToggleBtn}
                        onClick={() => setShowNewPassword((prev) => !prev)}
                        aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                      >
                        {showNewPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                    </div>
                  </div>

                  {error && (
                    <div className={styles.errorBox} role="alert">
                      <AlertCircle size={15} style={{ flexShrink: 0, marginTop: 1 }} />
                      <span>{error}</span>
                    </div>
                  )}

                  <button type="submit" className={styles.submitBtn} disabled={submitting}>
                    <KeyRound size={15} />
                    <span>{submitting ? 'Updating password...' : 'Update password'}</span>
                  </button>
                </form>
              )
            ) : (
              <form className={styles.form} onSubmit={handleLoginOrRegister} noValidate>
                {mode === 'register' && (
                  <div className={styles.field}>
                    <label className={styles.label} htmlFor="auth-name">
                      Full name
                    </label>
                    <input
                      id="auth-name"
                      className={styles.input}
                      type="text"
                      value={name}
                      onChange={(e) => {
                        setName(e.target.value);
                        if (error) setError(null);
                      }}
                      placeholder="e.g. Arjun Patel"
                    />
                  </div>
                )}

                <div className={styles.field}>
                  <label className={styles.label} htmlFor="auth-email">
                    Email
                  </label>
                  <input
                    id="auth-email"
                    className={styles.input}
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="name@example.com"
                  />
                </div>

                <div className={styles.field}>
                  <div className={styles.labelRow}>
                    <label className={styles.label} htmlFor="auth-password">
                      Password
                    </label>
                    {mode === 'login' && (
                      <button
                        type="button"
                        className={styles.inlineLink}
                        onClick={() => switchAuthMode('forgot')}
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <div className={styles.inputWrap}>
                    <input
                      id="auth-password"
                      className={styles.input}
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (error) setError(null);
                      }}
                      placeholder={mode === 'login' ? 'Enter your password' : 'At least 6 characters'}
                      style={{ paddingRight: 40 }}
                    />
                    <button
                      type="button"
                      className={styles.passwordToggleBtn}
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                </div>

                {mode === 'register' && (
                  <div className={styles.twoCol}>
                    <div className={styles.field}>
                      <label className={styles.label} htmlFor="auth-currency">
                        Currency
                      </label>
                      <select
                        id="auth-currency"
                        className={styles.select}
                        value={preferredCurrency}
                        onChange={(e) => setPreferredCurrency(e.target.value as CurrencyCode)}
                      >
                        <option value="CAD">CAD (CA$)</option>
                        <option value="INR">INR (₹)</option>
                      </select>
                    </div>

                    <div className={styles.field}>
                      <label className={styles.label} htmlFor="auth-language">
                        Language
                      </label>
                      <select
                        id="auth-language"
                        className={styles.select}
                        value={language}
                        onChange={(e) => setLanguage(e.target.value as LanguageCode)}
                      >
                        {LANGUAGE_OPTIONS.map((lang) => (
                          <option key={lang.code} value={lang.code}>
                            {lang.nativeLabel}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}

                {error && (
                  <div className={styles.errorBox} role="alert">
                    <AlertCircle size={15} style={{ flexShrink: 0, marginTop: 1 }} />
                    <span>{error}</span>
                  </div>
                )}

                <button type="submit" className={styles.submitBtn} disabled={submitting}>
                  <Lock size={15} />
                  <span>
                    {submitting
                      ? mode === 'login'
                        ? 'Signing in...'
                        : 'Creating account...'
                      : mode === 'login'
                        ? 'Sign in'
                        : 'Create account'}
                  </span>
                </button>
              </form>
            )}

            <div className={styles.switchRow}>
              {mode === 'login' ? (
                <>
                  <span>New to Nestwise?</span>
                  <button
                    type="button"
                    className={styles.switchBtn}
                    onClick={() => switchAuthMode('register')}
                  >
                    Create account
                  </button>
                </>
              ) : mode === 'register' ? (
                <>
                  <span>Already have an account?</span>
                  <button
                    type="button"
                    className={styles.switchBtn}
                    onClick={() => switchAuthMode('login')}
                  >
                    Sign in
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className={styles.switchBtn}
                  onClick={() => switchAuthMode('login')}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 5, marginLeft: 0 }}
                >
                  <ArrowLeft size={13} />
                  <span>Back to sign in</span>
                </button>
              )}
            </div>
          </section>
        </main>

        <footer className={styles.landingFooter}>
          <div className={styles.footerInner}>
            <span>Nestwise · Private personal &amp; household money planning</span>
            <button type="button" className={styles.footerLinkBtn} onClick={openContactPage}>
              <MessageSquare size={14} />
              <span>Contact</span>
            </button>
          </div>
        </footer>
      </div>
    );
  }

  /* ===========================
     Dedicated Contact & Support Page
     =========================== */
  if (view === 'contact') {
    return (
      <div className={styles.subpage}>
        <header className={styles.subpageHeader}>
          <button type="button" className={styles.subpageBrand} onClick={openLandingPage}>
            <span className={styles.subpageBadge}>
              <Home size={17} />
            </span>
            <span>Nestwise</span>
          </button>

          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
            <button type="button" className={styles.backHomeBtn} onClick={openLandingPage}>
              <ArrowLeft size={14} />
              <span>Back to home</span>
            </button>
            <button
              type="button"
              className={styles.submitBtn}
              style={{ width: 'auto', padding: '7.5px 14px', fontSize: 13 }}
              onClick={() => openAuthPage('login')}
            >
              Sign in
            </button>
          </div>
        </header>

        <main className={styles.subpageMain}>
          <section className={styles.contactCard} aria-label="Contact support">
            <div className={styles.cardHeader}>
              <h1 className={styles.cardTitle}>Contact support</h1>
              <p className={styles.cardSubtitle}>
                Need help with your personal space, household group, or account access? Fill out the
                form below to prepare a support request.
              </p>
            </div>

            {contactSubmitted ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div className={styles.successBox} role="status">
                  <CheckCircle2 size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                  <div>
                    <strong>Support note saved</strong> — You can copy your summary below when
                    reaching out to your workspace administrator or support contact.
                  </div>
                </div>

                <div className={styles.previewRowCard} style={{ background: 'var(--bg-inset)' }}>
                  <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                    <strong>Topic:</strong> {contactTopic}
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                    <strong>From:</strong> {contactName.trim()} ({contactEmail.trim()})
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--text-primary)', lineHeight: 1.5 }}>
                    {contactMessage.trim()}
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <button type="button" className={styles.submitBtn} onClick={handleCopySupportNote}>
                    <Copy size={14} />
                    <span>{contactCopied ? 'Copied details' : 'Copy support details'}</span>
                  </button>
                  <button
                    type="button"
                    className={styles.backHomeBtn}
                    style={{ width: '100%', justifyContent: 'center', padding: '10px 14px' }}
                    onClick={() => {
                      setContactSubmitted(false);
                      setContactMessage('');
                      setContactCopied(false);
                    }}
                  >
                    Send another note
                  </button>
                </div>
              </div>
            ) : (
              <form className={styles.form} onSubmit={handleContactSubmit} noValidate>
                <div className={styles.field}>
                  <label className={styles.label} htmlFor="contact-name">
                    Your name
                  </label>
                  <input
                    id="contact-name"
                    className={styles.input}
                    type="text"
                    value={contactName}
                    onChange={(e) => {
                      setContactName(e.target.value);
                      if (contactError) setContactError(null);
                    }}
                    placeholder="e.g. Arjun Patel"
                  />
                </div>

                <div className={styles.field}>
                  <label className={styles.label} htmlFor="contact-email">
                    Email address
                  </label>
                  <input
                    id="contact-email"
                    className={styles.input}
                    type="email"
                    value={contactEmail}
                    onChange={(e) => {
                      setContactEmail(e.target.value);
                      if (contactError) setContactError(null);
                    }}
                    placeholder="name@example.com"
                  />
                </div>

                <div className={styles.field}>
                  <label className={styles.label} htmlFor="contact-topic">
                    Topic
                  </label>
                  <select
                    id="contact-topic"
                    className={styles.select}
                    value={contactTopic}
                    onChange={(e) => setContactTopic(e.target.value)}
                  >
                    <option value="Account & sign in">Account &amp; sign in</option>
                    <option value="Budgets & savings goals">Budgets &amp; savings goals</option>
                    <option value="Shared household groups">Shared household groups</option>
                    <option value="Other question">Other question</option>
                  </select>
                </div>

                <div className={styles.field}>
                  <label className={styles.label} htmlFor="contact-message">
                    How can we help?
                  </label>
                  <textarea
                    id="contact-message"
                    className={styles.textarea}
                    value={contactMessage}
                    onChange={(e) => {
                      setContactMessage(e.target.value);
                      if (contactError) setContactError(null);
                    }}
                    placeholder="Describe your question or issue..."
                  />
                </div>

                {contactError && (
                  <div className={styles.errorBox} role="alert">
                    <AlertCircle size={15} style={{ flexShrink: 0, marginTop: 1 }} />
                    <span>{contactError}</span>
                  </div>
                )}

                <button type="submit" className={styles.submitBtn}>
                  <MessageSquare size={15} />
                  <span>Prepare support message</span>
                </button>
              </form>
            )}
          </section>
        </main>
      </div>
    );
  }

  /* ===========================
     Main Landing Page
     =========================== */
  return (
    <div className={styles.page}>
      <div className={styles.heroSection}>
        <header className={styles.topNav}>
          <div className={styles.logoRow}>
            <div className={styles.logoBadge}>
              <Home size={18} />
            </div>
            <span className={styles.brandName}>Nestwise</span>
          </div>

          <nav className={styles.navLinks} aria-label="Landing navigation">
            <a className={styles.navLink} href="#showcase">
              Explore
            </a>
            <a className={styles.navLink} href="#workspaces">
              Personal vs. Shared
            </a>
            <a className={styles.navLink} href="#how-it-works">
              How it works
            </a>
            <a className={styles.navLink} href="#security">
              Privacy
            </a>
          </nav>

          <div className={styles.navActions}>
            <button
              type="button"
              className={styles.navGhostBtn}
              onClick={() => openAuthPage('login')}
            >
              Sign in
            </button>
          </div>
        </header>

        <div className={styles.heroMain}>
          <div className={styles.heroLeftCopy}>
            <h1 className={styles.heroHeadline}>
              Manage your money privately. Share with a household only when you choose.
            </h1>
            <p className={styles.heroLead}>
              Track income, expenses, budgets, and savings goals in one calm place—and invite others
              into a separate household space only if you want to.
            </p>
            <div className={styles.heroCtas}>
              <button
                type="button"
                className={styles.heroPrimaryBtn}
                onClick={() => openAuthPage('register')}
              >
                <span>Get started</span>
                <ArrowRight size={16} />
              </button>
              <button
                type="button"
                className={styles.heroSecondaryBtn}
                onClick={exploreApp}
              >
                <span>Explore the app</span>
              </button>
            </div>
          </div>

          {/* Interactive Nestwise Scenario Illustration (Personal vs Shared household) */}
          <section className={styles.heroStageWrap} aria-label="Interactive Nestwise scenario preview">
            <div className={styles.heroStageHeader}>
              <div className={styles.modeSwitcher} role="tablist" aria-label="Select scenario">
                <button
                  ref={personalTabRef}
                  type="button"
                  role="tab"
                  aria-selected={heroScenario === 'personal'}
                  tabIndex={heroScenario === 'personal' ? 0 : -1}
                  className={`${styles.modeSwitchBtn} ${
                    heroScenario === 'personal' ? styles.modeSwitchBtnActive : ''
                  }`}
                  onClick={() => setHeroScenario('personal')}
                  onKeyDown={handleHeroKeyDown}
                >
                  <User size={14} />
                  <span>Personal</span>
                </button>
                <button
                  ref={sharedTabRef}
                  type="button"
                  role="tab"
                  aria-selected={heroScenario === 'shared'}
                  tabIndex={heroScenario === 'shared' ? 0 : -1}
                  className={`${styles.modeSwitchBtn} ${
                    heroScenario === 'shared' ? styles.modeSwitchBtnActive : ''
                  }`}
                  onClick={() => setHeroScenario('shared')}
                  onKeyDown={handleHeroKeyDown}
                >
                  <Users size={14} />
                  <span>Shared household</span>
                </button>
              </div>

              <span className={styles.modeStatusPill}>
                {heroScenario === 'personal' ? 'Private by default' : 'Personal stays separate'}
              </span>
            </div>

            <div className={styles.sceneCanvasBox}>
              {heroScenario === 'personal' ? (
                <svg
                  className={styles.sceneSvg}
                  viewBox="0 0 600 380"
                  role="img"
                  aria-label="Illustration of one person privately tracking spending and saving toward a personal goal"
                >
                  <defs>
                    <radialGradient id="personalHalo" cx="50%" cy="50%" r="52%">
                      <stop offset="0%" stopColor="#46b680" stopOpacity="0.22" />
                      <stop offset="100%" stopColor="#0c2219" stopOpacity="0" />
                    </radialGradient>
                  </defs>

                  <rect width="600" height="380" fill="#0d251c" />
                  <circle cx="300" cy="195" r="185" fill="url(#personalHalo)" />

                  {/* Protective Private Perimeter Ring */}
                  <rect
                    x="44"
                    y="28"
                    width="512"
                    height="324"
                    rx="26"
                    fill="rgba(22, 58, 44, 0.42)"
                    stroke="rgba(138, 232, 172, 0.36)"
                    strokeWidth="1.5"
                    strokeDasharray="6 6"
                  />

                  {/* Private Badge Top Left */}
                  <rect x="64" y="46" width="136" height="28" rx="14" fill="rgba(138, 232, 172, 0.16)" />
                  <circle cx="80" cy="60" r="5" fill="#8ae8ac" />
                  <text x="93" y="64" fill="#d8f7e4" fontSize="12" fontWeight="700">
                    Private · Only you
                  </text>

                  {/* Left floating card: Everyday spending */}
                  <g className={styles.animFloat}>
                    <rect
                      x="68"
                      y="116"
                      width="154"
                      height="84"
                      rx="14"
                      fill="#163b2d"
                      stroke="rgba(138, 232, 172, 0.25)"
                    />
                    <text x="84" y="140" fill="#a9d4bc" fontSize="11" fontWeight="600">
                      Monthly spending
                    </text>
                    <text x="84" y="164" fill="#ffffff" fontSize="17" fontWeight="700">
                      CA$1,420.50
                    </text>
                    <rect x="84" y="176" width="118" height="6" rx="3" fill="rgba(255,255,255,0.12)" />
                    <rect x="84" y="176" width="76" height="6" rx="3" fill="#8ae8ac" />
                  </g>

                  {/* Calm Person in Center-Right guiding savings toward Personal Goal */}
                  <g>
                    {/* Subtle ground shadow */}
                    <ellipse cx="300" cy="316" rx="74" ry="12" fill="rgba(5, 16, 11, 0.48)" />
                    {/* Chair/backrest accent */}
                    <rect x="252" y="196" width="96" height="106" rx="22" fill="#174534" />
                    {/* Torso (warm terracotta sweater) */}
                    <path
                      d="M242 308 C242 232, 358 232, 358 308 Z"
                      fill="#c96b4b"
                    />
                    {/* Neck & Head */}
                    <rect x="291" y="182" width="18" height="28" rx="8" fill="#dba27d" />
                    <circle cx="300" cy="158" r="30" fill="#eab38f" />
                    {/* Hair */}
                    <path
                      d="M270 156 C268 126, 326 120, 330 150 C316 140, 286 142, 270 156 Z"
                      fill="#232020"
                    />
                    <circle cx="268" cy="146" r="11" fill="#232020" />
                    {/* Calm expression */}
                    <path d="M294 157 Q299 161 304 157" stroke="#232020" strokeWidth="2.2" fill="none" strokeLinecap="round" />
                    <path d="M312 157 Q317 161 322 157" stroke="#232020" strokeWidth="2.2" fill="none" strokeLinecap="round" />
                    <path d="M300 170 Q307 175 314 170" stroke="#9d5844" strokeWidth="2.2" fill="none" strokeLinecap="round" />
                    {/* Extended arm gently allocating savings */}
                    <path
                      d="M332 254 Q366 254 388 228"
                      stroke="#c96b4b"
                      strokeWidth="16"
                      strokeLinecap="round"
                      fill="none"
                    />
                    <circle cx="392" cy="224" r="9" fill="#eab38f" />
                  </g>

                  {/* Animated Savings Allocation Arc + Floating Token */}
                  <path
                    className={styles.animArc}
                    d="M224 166 C295 142, 355 152, 412 184"
                    fill="none"
                    stroke="#8ae8ac"
                    strokeWidth="2.2"
                    strokeDasharray="5 5"
                  />
                  <g className={styles.animPulse}>
                    <circle cx="388" cy="198" r="14" fill="#f0c76e" />
                    <text x="383" y="203" fill="#261c08" fontSize="13" fontWeight="700">
                      $
                    </text>
                  </g>

                  {/* Right Card: Personal Savings Goal Ring */}
                  <g className={styles.animFloatDelayed}>
                    <rect
                      x="388"
                      y="110"
                      width="148"
                      height="146"
                      rx="16"
                      fill="#163b2d"
                      stroke="rgba(138, 232, 172, 0.32)"
                    />
                    <text x="404" y="134" fill="#a9d4bc" fontSize="11" fontWeight="600">
                      Emergency fund
                    </text>
                    {/* Goal Progress Donut */}
                    <circle
                      cx="462"
                      cy="184"
                      r="32"
                      fill="none"
                      stroke="rgba(255,255,255,0.12)"
                      strokeWidth="8"
                    />
                    <circle
                      cx="462"
                      cy="184"
                      r="32"
                      fill="none"
                      stroke="#8ae8ac"
                      strokeWidth="8"
                      strokeLinecap="round"
                      strokeDasharray="164 201"
                      transform="rotate(-90 462 184)"
                    />
                    <text x="446" y="189" fill="#ffffff" fontSize="14" fontWeight="700">
                      82%
                    </text>
                    <text x="415" y="238" fill="#d8f7e4" fontSize="11.5" fontWeight="600">
                      Personal goal saved
                    </text>
                  </g>
                </svg>
              ) : (
                <svg
                  className={styles.sceneSvg}
                  viewBox="0 0 600 380"
                  role="img"
                  aria-label="Illustration of two household members planning shared bills and a shared goal while keeping personal finances separate"
                >
                  <defs>
                    <radialGradient id="sharedHalo" cx="50%" cy="48%" r="50%">
                      <stop offset="0%" stopColor="#65d49a" stopOpacity="0.24" />
                      <stop offset="100%" stopColor="#0c2219" stopOpacity="0" />
                    </radialGradient>
                  </defs>

                  <rect width="600" height="380" fill="#0d251c" />
                  <circle cx="300" cy="186" r="190" fill="url(#sharedHalo)" />

                  {/* Outer Private Spaces (Clearly Separate on Left & Right) */}
                  <rect
                    x="18"
                    y="214"
                    width="118"
                    height="108"
                    rx="14"
                    fill="rgba(19, 48, 37, 0.85)"
                    stroke="rgba(255, 255, 255, 0.2)"
                    strokeDasharray="4 4"
                  />
                  <text x="32" y="238" fill="#9bc0ae" fontSize="10.5" fontWeight="700">
                    PRIVATE
                  </text>
                  <text x="32" y="256" fill="#ffffff" fontSize="11.5" fontWeight="600">
                    Personal spend
                  </text>
                  <text x="32" y="274" fill="#8ae8ac" fontSize="11" fontWeight="700">
                    Stays separate
                  </text>
                  <rect x="32" y="290" width="84" height="6" rx="3" fill="rgba(255,255,255,0.14)" />
                  <rect x="32" y="290" width="52" height="6" rx="3" fill="#8ae8ac" />

                  <rect
                    x="464"
                    y="214"
                    width="118"
                    height="108"
                    rx="14"
                    fill="rgba(19, 48, 37, 0.85)"
                    stroke="rgba(255, 255, 255, 0.2)"
                    strokeDasharray="4 4"
                  />
                  <text x="478" y="238" fill="#9bc0ae" fontSize="10.5" fontWeight="700">
                    PRIVATE
                  </text>
                  <text x="478" y="256" fill="#ffffff" fontSize="11.5" fontWeight="600">
                    Personal goal
                  </text>
                  <text x="478" y="274" fill="#f0c76e" fontSize="11" fontWeight="700">
                    Only visible to you
                  </text>
                  <rect x="478" y="290" width="84" height="6" rx="3" fill="rgba(255,255,255,0.14)" />
                  <rect x="478" y="290" width="62" height="6" rx="3" fill="#f0c76e" />

                  {/* Central Shared Household Container */}
                  <rect
                    x="156"
                    y="28"
                    width="288"
                    height="324"
                    rx="24"
                    fill="rgba(24, 68, 50, 0.65)"
                    stroke="#8ae8ac"
                    strokeWidth="1.6"
                  />
                  <rect x="220" y="42" width="160" height="26" rx="13" fill="rgba(138, 232, 172, 0.2)" />
                  <text x="242" y="59" fill="#d8f7e4" fontSize="11.5" fontWeight="700">
                    Shared household
                  </text>

                  {/* Shared Cards in the Center */}
                  <g className={styles.animFloat}>
                    <rect
                      x="182"
                      y="86"
                      width="236"
                      height="60"
                      rx="12"
                      fill="#13382a"
                      stroke="rgba(138, 232, 172, 0.28)"
                    />
                    <text x="196" y="108" fill="#a9d4bc" fontSize="10.5" fontWeight="600">
                      Household bills · Shared
                    </text>
                    <text x="196" y="128" fill="#ffffff" fontSize="14.5" fontWeight="700">
                      CA$1,950 / CA$2,200
                    </text>
                    <rect x="338" y="114" width="66" height="7" rx="3.5" fill="rgba(255,255,255,0.14)" />
                    <rect x="338" y="114" width="54" height="7" rx="3.5" fill="#8ae8ac" />
                  </g>

                  <g className={styles.animFloatDelayed}>
                    <rect
                      x="182"
                      y="156"
                      width="236"
                      height="56"
                      rx="12"
                      fill="#13382a"
                      stroke="rgba(240, 199, 110, 0.3)"
                    />
                    <text x="196" y="177" fill="#f0c76e" fontSize="10.5" fontWeight="600">
                      Shared goal · Family trip
                    </text>
                    <text x="196" y="196" fill="#ffffff" fontSize="14.5" fontWeight="700">
                      CA$6,200 saved
                    </text>
                    <text x="348" y="195" fill="#8ae8ac" fontSize="12" fontWeight="700">
                      On track
                    </text>
                  </g>

                  {/* Two Household Members Calmly Collaborating */}
                  <ellipse cx="300" cy="332" rx="116" ry="12" fill="rgba(5, 16, 11, 0.45)" />

                  {/* Member Left */}
                  <g>
                    <path d="M180 326 C180 264, 266 264, 266 326 Z" fill="#2a8660" />
                    <rect x="216" y="246" width="14" height="22" rx="7" fill="#b47b56" />
                    <circle cx="223" cy="226" r="24" fill="#c78b63" />
                    <path
                      d="M199 224 C198 200, 245 198, 247 220 C233 212, 212 214, 199 224 Z"
                      fill="#201d1d"
                    />
                    <path d="M225 225 Q229 228 233 225" stroke="#201d1d" strokeWidth="2" fill="none" strokeLinecap="round" />
                    <path d="M224 236 Q230 240 236 236" stroke="#854b35" strokeWidth="2" fill="none" strokeLinecap="round" />
                    <path
                      d="M248 286 Q272 276 284 260"
                      stroke="#2a8660"
                      strokeWidth="12"
                      strokeLinecap="round"
                      fill="none"
                    />
                    <circle cx="286" cy="257" r="7.5" fill="#c78b63" />
                  </g>

                  {/* Member Right */}
                  <g>
                    <path d="M334 326 C334 264, 420 264, 420 326 Z" fill="#d9a14a" />
                    <rect x="370" y="246" width="14" height="22" rx="7" fill="#d8a27e" />
                    <circle cx="377" cy="226" r="24" fill="#eab38f" />
                    <path
                      d="M353 222 C355 198, 404 200, 401 232 C392 214, 368 212, 353 222 Z"
                      fill="#452c1f"
                    />
                    <path d="M366 225 Q370 228 374 225" stroke="#201d1d" strokeWidth="2" fill="none" strokeLinecap="round" />
                    <path d="M363 236 Q369 240 375 236" stroke="#9d5844" strokeWidth="2" fill="none" strokeLinecap="round" />
                    <path
                      d="M352 286 Q328 276 316 260"
                      stroke="#d9a14a"
                      strokeWidth="12"
                      strokeLinecap="round"
                      fill="none"
                    />
                    <circle cx="314" cy="257" r="7.5" fill="#eab38f" />
                  </g>

                  {/* Gentle Shared Connection Token */}
                  <g className={styles.animPulse}>
                    <circle cx="300" cy="242" r="13" fill="#8ae8ac" />
                    <path d="M294 242 L298 246 L307 237" stroke="#0d251c" strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                  </g>
                </svg>
              )}
            </div>

            <p className={styles.sceneCaption}>
              {heroScenario === 'personal'
                ? 'Personal space: track everyday spending and save toward personal goals visible only to you.'
                : 'Shared household: plan shared bills and family goals together while each person’s private money stays separate.'}
            </p>
          </section>
        </div>
      </div>

      {/* Lower Page Sections */}
      <div className={styles.landingSections}>
        <section id="showcase" className={styles.sectionBlock}>
          <div className={styles.sectionHeader}>
            <span className={styles.sectionEyebrow}>Inside Nestwise</span>
            <h2 className={styles.sectionTitle}>Explore the app</h2>
            <p className={styles.sectionSubtitle}>
              Preview how Nestwise organizes everyday spending, budgets, goals, reports, and shared groups.
            </p>
          </div>

          <div className={styles.showcaseTabs} role="tablist" aria-label="Nestwise modules">
            {(Object.keys(SHOWCASE_PILLARS) as ShowcasePillar[]).map((key) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={activeShowcase === key}
                className={`${styles.showcaseTab} ${
                  activeShowcase === key ? styles.showcaseTabActive : ''
                }`}
                onClick={() => setActiveShowcase(key)}
              >
                {SHOWCASE_PILLARS[key].label}
              </button>
            ))}
          </div>

          <div className={styles.showcasePanel}>
            <div className={styles.showcaseCopy}>
              <span className={styles.sectionEyebrow}>{SHOWCASE_PILLARS[activeShowcase].eyebrow}</span>
              <h3 className={styles.sectionTitle} style={{ fontSize: 'clamp(20px, 2vw, 25px)' }}>
                {SHOWCASE_PILLARS[activeShowcase].title}
              </h3>
              <p className={styles.sectionSubtitle} style={{ fontSize: 14 }}>
                {SHOWCASE_PILLARS[activeShowcase].description}
              </p>

              <div style={{ marginTop: 6 }}>
                <button
                  type="button"
                  className={styles.submitBtn}
                  style={{ width: 'auto', padding: '10px 18px' }}
                  onClick={() => openAuthPage('register')}
                >
                  <span>Get started</span>
                  <ArrowRight size={14} />
                </button>
              </div>
            </div>

            <div className={styles.showcasePreviewWrap} aria-label={`${SHOWCASE_PILLARS[activeShowcase].label} preview`}>
              {activeShowcase === 'overview' && (
                <>
                  <div className={styles.previewHeaderRow}>
                    <span>Personal overview · Monthly</span>
                    <span className={styles.previewBadge}>Live snapshot</span>
                  </div>
                  <div className={styles.previewKpiGrid}>
                    <div className={styles.previewKpiCard}>
                      <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Income</span>
                      <strong className="tabular-nums" style={{ fontSize: 15, color: 'var(--text-primary)' }}>
                        CA$5,450.00
                      </strong>
                    </div>
                    <div className={styles.previewKpiCard}>
                      <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Expenses</span>
                      <strong className="tabular-nums" style={{ fontSize: 15, color: 'var(--accent-terracotta)' }}>
                        CA$2,885.00
                      </strong>
                    </div>
                    <div className={styles.previewKpiCard}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4 }}>
                        <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Savings</span>
                        <span className={styles.previewBadge} style={{ fontSize: 10, padding: '1px 6px' }}>
                          47.1%
                        </span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                        <strong className="tabular-nums" style={{ fontSize: 15, color: 'var(--accent-forest)' }}>
                          CA$2,565.00
                        </strong>
                        <svg width="28" height="14" viewBox="0 0 28 14" aria-hidden="true">
                          <polyline
                            fill="none"
                            stroke="var(--accent-forest)"
                            strokeWidth="1.9"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            points="2,11 9,8 14,9.5 23,3.5"
                          />
                          <polygon points="26,2 21.5,2.5 24,5.8" fill="var(--accent-forest)" />
                        </svg>
                      </div>
                      <span style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
                        +5 percentage points vs previous month
                      </span>
                    </div>
                  </div>
                  <div className={styles.previewRowCard}>
                    <div className={styles.previewHeaderRow}>
                      <span>Category breakdown</span>
                      <span style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 500 }}>
                        Expenses &amp; goals
                      </span>
                    </div>
                    <div className={styles.previewBarTrack} style={{ height: 10, display: 'flex' }}>
                      <div style={{ width: '54%', background: '#185c41' }} />
                      <div style={{ width: '24%', background: '#2e8b60' }} />
                      <div style={{ width: '14%', background: '#61b88a' }} />
                      <div style={{ width: '8%', background: '#9bd8b2' }} />
                    </div>
                    <span style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                      Home &amp; bills · Groceries · Transport · Goals
                    </span>
                  </div>
                </>
              )}

              {activeShowcase === 'budgets' && (
                <>
                  <div className={styles.previewHeaderRow}>
                    <span>Monthly budgets · Alert thresholds</span>
                    <span className={styles.previewBadge}>80% · 90% · 100%</span>
                  </div>
                  <div className={styles.previewRowCard}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}>
                      <strong>Groceries</strong>
                      <span className="tabular-nums" style={{ color: 'var(--accent-forest)', fontWeight: 600 }}>
                        CA$412.50 / CA$550.00 · On track
                      </span>
                    </div>
                    <div className={styles.previewBarTrack}>
                      <div className={styles.previewBarFill} style={{ width: '75%' }} />
                    </div>
                  </div>
                  <div className={styles.previewRowCard}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}>
                      <strong>Transport</strong>
                      <span className="tabular-nums" style={{ color: 'var(--accent-ochre)', fontWeight: 600 }}>
                        CA$264.00 / CA$300.00 · Near limit (88%)
                      </span>
                    </div>
                    <div className={styles.previewBarTrack}>
                      <div
                        className={styles.previewBarFill}
                        style={{ width: '88%', background: 'var(--accent-ochre)' }}
                      />
                    </div>
                  </div>
                </>
              )}

              {activeShowcase === 'goals' && (
                <>
                  <div className={styles.previewHeaderRow}>
                    <span>Savings goals · Personal &amp; Shared</span>
                    <span className={styles.previewBadge}>Goal progress</span>
                  </div>
                  <div className={styles.previewRowCard}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}>
                      <strong>Emergency fund · Personal</strong>
                      <span className="tabular-nums" style={{ color: 'var(--accent-forest)', fontWeight: 700 }}>
                        CA$4,250.00 / CA$5,000.00 (85%)
                      </span>
                    </div>
                    <div className={styles.previewBarTrack}>
                      <div className={styles.previewBarFill} style={{ width: '85%' }} />
                    </div>
                  </div>
                  <div className={styles.previewRowCard}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}>
                      <strong>Japan trip · Patel household</strong>
                      <span className="tabular-nums" style={{ color: 'var(--accent-forest)', fontWeight: 700 }}>
                        CA$1,950.00 / CA$3,000.00 (65%)
                      </span>
                    </div>
                    <div className={styles.previewBarTrack}>
                      <div className={styles.previewBarFill} style={{ width: '65%' }} />
                    </div>
                  </div>
                </>
              )}

              {activeShowcase === 'reports' && (
                <>
                  <div className={styles.previewHeaderRow}>
                    <span>Reports · Period comparison &amp; goals</span>
                    <span className={styles.previewBadge}>Monthly · Yearly</span>
                  </div>
                  <div className={styles.previewRowCard}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}>
                      <strong>Savings rate</strong>
                      <span style={{ color: 'var(--accent-forest)', fontWeight: 700 }}>
                        47.1% · +5.0 percentage points vs last month
                      </span>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 4 }}>
                      <div style={{ padding: '7px 9px', borderRadius: 8, background: 'var(--bg-inset)' }}>
                        <span style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>Oct 2026</span>
                        <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text-primary)' }}>
                          CA$2,140.00 net
                        </div>
                      </div>
                      <div style={{ padding: '7px 9px', borderRadius: 8, background: 'var(--accent-forest-soft)' }}>
                        <span style={{ fontSize: 10.5, color: 'var(--accent-forest)' }}>Nov 2026</span>
                        <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--accent-forest)' }}>
                          CA$2,565.00 net
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className={styles.previewRowCard}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                      <strong>Budget tracking · Actual vs. limit</strong>
                      <span style={{ color: 'var(--text-muted)' }}>Daily &amp; 12-month goals</span>
                    </div>
                    <div className={styles.previewBarTrack} style={{ height: 8 }}>
                      <div style={{ width: '78%', height: '100%', background: '#185c41', borderRadius: 999 }} />
                    </div>
                  </div>
                </>
              )}

              {activeShowcase === 'groups' && (
                <>
                  <div className={styles.previewHeaderRow}>
                    <span>Workspace switcher · Private by default</span>
                    <span className={styles.previewBadge}>Optional sharing</span>
                  </div>
                  <div className={styles.previewRowCard}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <strong style={{ fontSize: 12.5 }}>Personal space</strong>
                      <span className={styles.previewBadge}>Private</span>
                    </div>
                    <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                      Personal transactions, budgets, and goals stay visible only to you.
                    </span>
                  </div>
                  <div className={styles.previewRowCard}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <strong style={{ fontSize: 12.5 }}>Patel household</strong>
                      <span style={{ fontSize: 11.5, color: 'var(--accent-forest)', fontWeight: 600 }}>
                        Shared · Invite member
                      </span>
                    </div>
                    <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                      Collaborate with household members via email invite or shareable invite link.
                    </span>
                  </div>
                </>
              )}
            </div>
          </div>
        </section>

        <section id="workspaces" className={styles.sectionBlock}>
          <div className={styles.sectionHeader}>
            <span className={styles.sectionEyebrow}>Personal vs. Shared</span>
            <h2 className={styles.sectionTitle}>Private first, household-ready whenever you want</h2>
            <p className={styles.sectionSubtitle}>
              Your personal finances never mix with group activity unless you explicitly choose to share them.
            </p>
          </div>

          <div className={styles.workspacesGrid}>
            <article className={styles.workspaceCard}>
              <div className={styles.featureCardIcon}>
                <Wallet size={18} />
              </div>
              <h3 className={styles.featureCardTitle} style={{ fontSize: 17 }}>
                Personal space
              </h3>
              <p className={styles.featureCardDesc}>
                Visible only to you. Track everyday purchases, personal category limits, and private savings goals without sharing your history.
              </p>
              <div className={styles.showcaseBulletList}>
                <div className={styles.showcaseBullet}>
                  <CheckCircle2 size={14} color="var(--accent-forest)" style={{ flexShrink: 0, marginTop: 2 }} />
                  <span>Private by default—nothing leaves your personal space</span>
                </div>
                <div className={styles.showcaseBullet}>
                  <CheckCircle2 size={14} color="var(--accent-forest)" style={{ flexShrink: 0, marginTop: 2 }} />
                  <span>Track personal spending in CAD or INR</span>
                </div>
              </div>
            </article>

            <article className={`${styles.workspaceCard} ${styles.workspaceCardAccent}`}>
              <div className={styles.featureCardIcon}>
                <Users size={18} />
              </div>
              <h3 className={styles.featureCardTitle} style={{ fontSize: 17 }}>
                Shared household (optional)
              </h3>
              <p className={styles.featureCardDesc}>
                Create a shared group when you want to plan bills, household budgets, or joint savings goals together with partners or roommates.
              </p>
              <div className={styles.showcaseBulletList}>
                <div className={styles.showcaseBullet}>
                  <CheckCircle2 size={14} color="var(--accent-forest)" style={{ flexShrink: 0, marginTop: 2 }} />
                  <span>Separate shared overview with member controls</span>
                </div>
                <div className={styles.showcaseBullet}>
                  <CheckCircle2 size={14} color="var(--accent-forest)" style={{ flexShrink: 0, marginTop: 2 }} />
                  <span>Invite members by email or shareable invite link</span>
                </div>
              </div>
            </article>
          </div>
        </section>

        <section id="how-it-works" className={styles.sectionBlock}>
          <div className={styles.sectionHeader}>
            <span className={styles.sectionEyebrow}>How it works</span>
            <h2 className={styles.sectionTitle}>Simple from day one</h2>
          </div>

          <div className={styles.stepsGrid}>
            <div className={styles.stepCard}>
              <span className={styles.stepNum}>1</span>
              <h3 className={styles.featureCardTitle}>Create your private space</h3>
              <p className={styles.featureCardDesc}>
                Sign up with your name, email, preferred currency, and language.
              </p>
            </div>

            <div className={styles.stepCard}>
              <span className={styles.stepNum}>2</span>
              <h3 className={styles.featureCardTitle}>Log money &amp; set limits</h3>
              <p className={styles.featureCardDesc}>
                Add income, expenses, or goal contributions and track monthly category budgets.
              </p>
            </div>

            <div className={styles.stepCard}>
              <span className={styles.stepNum}>3</span>
              <h3 className={styles.featureCardTitle}>Stay solo or add a household</h3>
              <p className={styles.featureCardDesc}>
                Keep everything personal, or create a shared group whenever you choose to collaborate.
              </p>
            </div>
          </div>
        </section>

        <section id="security" className={styles.sectionBlock}>
          <div className={styles.securityCard}>
            <div className={styles.securityHeaderRow}>
              <div style={{ maxWidth: 560 }}>
                <span
                  className={styles.sectionEyebrow}
                  style={{
                    background: 'rgba(138, 232, 172, 0.14)',
                    color: '#a4f0c0',
                    borderColor: 'rgba(138, 232, 172, 0.3)',
                    marginBottom: 10,
                  }}
                >
                  <ShieldCheck size={12} />
                  <span>Privacy &amp; account protection</span>
                </span>
                <h2 style={{ fontSize: 23, fontWeight: 700, letterSpacing: '-0.02em' }}>
                  Private by default, simple to recover
                </h2>
                <p style={{ fontSize: 13.5, color: 'rgba(235, 244, 239, 0.86)', marginTop: 6, lineHeight: 1.55 }}>
                  Your financial records stay saved to your account and remain strictly personal unless you add items to a shared household.
                </p>
              </div>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className={styles.navGhostBtn}
                  onClick={() => openAuthPage('login')}
                >
                  Sign in
                </button>
                <button
                  type="button"
                  className={styles.navPrimaryBtn}
                  onClick={() => openAuthPage('register')}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                >
                  <span>Get started</span>
                  <ArrowRight size={14} />
                </button>
              </div>
            </div>

            <div className={styles.securityGrid}>
              <div className={styles.securityItem}>
                <div className={styles.securityItemTitle}>Private by default</div>
                <div className={styles.securityItemDesc}>
                  Personal spending, budgets, and goals stay separated from shared household groups unless you mark them shared.
                </div>
              </div>
              <div className={styles.securityItem}>
                <div className={styles.securityItemTitle}>Protected access</div>
                <div className={styles.securityItemDesc}>
                  Your password is never kept in plain text, and your active sign-in remains tied to your account.
                </div>
              </div>
              <div className={styles.securityItem}>
                <div className={styles.securityItemTitle}>Straightforward recovery</div>
                <div className={styles.securityItemDesc}>
                  If you forget your password, reset it safely with a temporary verification code sent to your email.
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>

      <footer className={styles.landingFooter}>
        <div className={styles.footerInner}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontWeight: 700, color: 'var(--text-primary)' }}>
            <Home size={15} color="var(--accent-forest)" />
            <span>Nestwise</span>
            <span style={{ fontWeight: 400, color: 'var(--text-muted)' }}>·</span>
            <span style={{ fontWeight: 400, color: 'var(--text-muted)' }}>
              Need help with your account or household space?
            </span>
          </div>
          <div className={styles.footerActions}>
            <button type="button" className={styles.footerLinkBtn} onClick={openContactPage}>
              <MessageSquare size={14} />
              <span>Contact</span>
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
