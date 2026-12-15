import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Home,
  KeyRound,
  Lock,
  Mail,
  ShieldCheck,
  Users,
  Wallet,
  X,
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

type AuthMode = 'login' | 'register' | 'forgot';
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
      'Switch between day, week, month, year, or custom date ranges while the sparkline and category chart update live.',
  },
  budgets: {
    label: 'Budgets',
    eyebrow: 'Spending limits',
    title: 'Stay ahead of monthly category limits',
    description:
      'Pick existing expense categories, set monthly limits, and get one-time alerts as spending crosses 80%, 90%, or 100%.',
  },
  goals: {
    label: 'Goals',
    eyebrow: 'Savings plans',
    title: 'Put money aside without distorting expenses',
    description:
      'Record contributions through the Savings tab so goal progress updates automatically without counting twice as spending.',
  },
  reports: {
    label: 'Reports',
    eyebrow: 'Trends & comparisons',
    title: 'Compare any two months or years cleanly',
    description:
      'Inspect daily or 12-month goal progress, compare budget vs. actual spending, and track savings-rate shifts over time.',
  },
  groups: {
    label: 'Shared Groups',
    eyebrow: 'Households',
    title: 'Share selected items without mixing personal money',
    description:
      'Personal records stay private by default. Invite others by email or link into dedicated group spaces.',
  },
};

export function AuthScreen({
  invitePreview = null,
  inviteNotice = null,
  onAuthenticated,
}: AuthScreenProps) {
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

  // Forgot password OTP state
  const [forgotStep, setForgotStep] = useState<'request' | 'verify'>('request');
  const [otpInput, setOtpInput] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [otpInfo, setOtpInfo] = useState<{
    message: string;
    previewOtp?: string;
  } | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [activeShowcase, setActiveShowcase] = useState<ShowcasePillar>('overview');
  const [heroVideoError, setHeroVideoError] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState<boolean>(
    Boolean((invitePreview && invitePreview.status === 'pending') || inviteNotice)
  );

  useEffect(() => {
    if (!authModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setAuthModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [authModalOpen]);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError(null);
    if (next !== 'login') {
      setSuccessMsg(null);
    }
    if (next === 'forgot') {
      setForgotStep('request');
      setOtpInput('');
      setNewPassword('');
      setOtpInfo(null);
    }
  };

  const openAuthModal = (nextMode: AuthMode) => {
    switchMode(nextMode);
    setAuthModalOpen(true);
  };

  const exploreApp = () => {
    if (typeof document !== 'undefined') {
      document.getElementById('showcase')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleLoginOrRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setSubmitting(true);
    try {
      if (mode === 'login') {
        const res = await loginAccount({ email: email.trim(), password });
        onAuthenticated(res.bootstrap);
      } else if (mode === 'register') {
        const res = await registerAccount({
          name: name.trim(),
          email: email.trim(),
          password,
          preferredCurrency,
          language,
        });
        onAuthenticated(res.bootstrap);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to authenticate. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setSubmitting(true);
    try {
      const res = await requestPasswordResetOtpApi(email.trim());
      setOtpInfo({ message: res.message, previewOtp: res.previewOtp });
      setForgotStep('verify');
      setOtpInput(res.previewOtp ?? '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send verification code.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await confirmPasswordResetApi({
        email: email.trim(),
        otp: otpInput.trim(),
        newPassword,
      });
      setMode('login');
      setPassword('');
      setOtpInput('');
      setNewPassword('');
      setOtpInfo(null);
      setForgotStep('request');
      setSuccessMsg(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reset password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className={styles.page}>
      <div className={styles.heroSection}>
        {/* Top Landing Navbar */}
        <header className={styles.topNav}>
          <div className={styles.logoRow}>
            <div className={styles.logoBadge}>
              <Home size={19} />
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
              onClick={() => openAuthModal('login')}
            >
              Sign in
            </button>
          </div>
        </header>

        {/* Warm Lifestyle Animation with Poster Fallback & Reduced-Motion Support */}
        <div className={styles.bgCanvas} aria-hidden="true">
          {!heroVideoError && (
            <video
              className={styles.heroVideo}
              autoPlay
              loop
              muted
              playsInline
              preload="auto"
              poster="/hero-story-poster.png"
              onError={() => setHeroVideoError(true)}
            >
              <source src="/hero-story.webm" type="video/webm" />
            </video>
          )}
          <img
            src="/hero-story-poster.png"
            alt=""
            className={`${styles.heroReducedMotionPoster} ${
              heroVideoError ? styles.heroPosterVisible : ''
            }`}
          />
          <div className={styles.heroScrim} />
        </div>

        <div className={styles.heroMain}>
          <main className={styles.heroLeftCopy}>
            <h1 className={styles.heroHeadline}>
              Manage your money privately. Share with a household only when you choose.
            </h1>
            <p className={styles.heroLead}>
              Track income, expenses, budgets, and savings goals in one place—and invite others into
              a separate household space only if you want to.
            </p>
            <div className={styles.heroCtas}>
              <button
                type="button"
                className={styles.heroPrimaryBtn}
                onClick={() => openAuthModal('register')}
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
          </main>
        </div>
      </div>

      {/* Sign In / Sign Up / Reset Flow Modal */}
      {authModalOpen && (
        <div
          className={styles.authBackdrop}
          role="dialog"
          aria-modal="true"
          aria-label="Authentication"
          onClick={(e) => {
            if (e.target === e.currentTarget) setAuthModalOpen(false);
          }}
        >
          <div className={styles.authDialogWrap}>
            <button
              type="button"
              className={styles.closeModalBtn}
              aria-label="Close sign in dialog"
              onClick={() => setAuthModalOpen(false)}
            >
              <X size={16} />
            </button>
            <section id="auth-card" className={styles.formCard}>
          <div className={styles.cardHeader}>
            <h2 className={styles.cardTitle}>
              {mode === 'login'
                ? 'Welcome back'
                : mode === 'register'
                  ? 'Create your account'
                  : 'Reset password'}
            </h2>
            <p className={styles.cardSubtitle}>
              {mode === 'login'
                ? 'Sign in with your email and password to open Nestwise.'
                : mode === 'register'
                  ? 'Start tracking budgets, goals, and shared expenses in seconds.'
                  : forgotStep === 'request'
                    ? 'Enter your account email to receive a 6-digit verification code.'
                    : 'Enter the 6-digit code and choose a new password.'}
            </p>
          </div>

          <div className={styles.cardMiddle}>
            {invitePreview && invitePreview.status === 'pending' && (
              <div className={styles.successBox} role="status">
                <Mail size={14} style={{ flexShrink: 0, marginTop: 2 }} />
                <div>
                  <strong>Group invite: {invitePreview.householdName}</strong> —{' '}
                  {invitePreview.hasAccount ? 'Sign in' : 'Sign up'} with{' '}
                  <strong>{invitePreview.email}</strong>.
                </div>
              </div>
            )}

            {inviteNotice && (
              <div className={styles.errorBox} role="status">
                <AlertCircle size={14} style={{ flexShrink: 0, marginTop: 1 }} />
                <span>{inviteNotice}</span>
              </div>
            )}

            {successMsg && (
              <div className={styles.successBox} role="status">
                <CheckCircle2 size={14} style={{ flexShrink: 0, marginTop: 2 }} />
                <span>{successMsg}</span>
              </div>
            )}

            {mode === 'forgot' ? (
              forgotStep === 'request' ? (
                <form className={styles.form} onSubmit={handleRequestOtp}>
                  <div className={styles.field}>
                    <label className={styles.label} htmlFor="forgot-email">
                      Account email address
                    </label>
                    <input
                      id="forgot-email"
                      className={styles.input}
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@company.com"
                    />
                  </div>

                  {error && (
                    <div className={styles.errorBox} role="alert">
                      <AlertCircle size={14} style={{ flexShrink: 0, marginTop: 1 }} />
                      <span>{error}</span>
                    </div>
                  )}

                  <button type="submit" className={styles.submitBtn} disabled={submitting}>
                    <Mail size={15} />
                    <span>{submitting ? 'Sending code...' : 'Send 6-digit OTP code'}</span>
                  </button>
                </form>
              ) : (
                <form className={styles.form} onSubmit={handleResetPassword}>
                  {otpInfo && (
                    <div className={styles.successBox} role="status">
                      <KeyRound size={14} style={{ flexShrink: 0, marginTop: 2 }} />
                      <div>
                        <div>{otpInfo.message}</div>
                        {otpInfo.previewOtp && (
                          <div className={styles.otpPreviewPill} aria-label="Verification code">
                            {otpInfo.previewOtp}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  <div className={styles.field}>
                    <div className={styles.labelRow}>
                      <label className={styles.label} htmlFor="reset-otp">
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
                      id="reset-otp"
                      className={styles.input}
                      type="text"
                      inputMode="numeric"
                      pattern="\d{6}"
                      maxLength={6}
                      required
                      value={otpInput}
                      onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="Enter 6-digit OTP"
                    />
                  </div>

                  <div className={styles.field}>
                    <label className={styles.label} htmlFor="reset-new-password">
                      New password
                    </label>
                    <div style={{ position: 'relative' }}>
                      <input
                        id="reset-new-password"
                        className={styles.input}
                        type={showNewPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        autoComplete="new-password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="At least 6 characters"
                        style={{ paddingRight: 36 }}
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPassword((prev) => !prev)}
                        aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                        style={{
                          position: 'absolute',
                          right: 8,
                          top: '50%',
                          transform: 'translateY(-50%)',
                          width: 24,
                          height: 24,
                          display: 'grid',
                          placeItems: 'center',
                          color: 'var(--text-muted)',
                        }}
                      >
                        {showNewPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                      </button>
                    </div>
                  </div>

                  {error && (
                    <div className={styles.errorBox} role="alert">
                      <AlertCircle size={14} style={{ flexShrink: 0, marginTop: 1 }} />
                      <span>{error}</span>
                    </div>
                  )}

                  <button type="submit" className={styles.submitBtn} disabled={submitting}>
                    <KeyRound size={15} />
                    <span>{submitting ? 'Updating password...' : 'Verify & update password'}</span>
                  </button>
                </form>
              )
            ) : (
              <form className={styles.form} onSubmit={handleLoginOrRegister}>
                {mode === 'register' && (
                  <div className={styles.field}>
                    <label className={styles.label} htmlFor="auth-name">
                      Full name
                    </label>
                    <input
                      id="auth-name"
                      className={styles.input}
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Arjun Patel"
                    />
                  </div>
                )}

                <div className={styles.field}>
                  <label className={styles.label} htmlFor="auth-email">
                    Email address
                  </label>
                  <input
                    id="auth-email"
                    className={styles.input}
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@company.com"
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
                        onClick={() => switchMode('forgot')}
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <div style={{ position: 'relative' }}>
                    <input
                      id="auth-password"
                      className={styles.input}
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={mode === 'login' ? 'Enter password' : 'At least 6 characters'}
                      style={{ paddingRight: 36 }}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      style={{
                        position: 'absolute',
                        right: 8,
                        top: '50%',
                        transform: 'translateY(-50%)',
                        width: 24,
                        height: 24,
                        display: 'grid',
                        placeItems: 'center',
                        color: 'var(--text-muted)',
                      }}
                    >
                      {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                    </button>
                  </div>
                </div>

                {mode === 'register' && (
                  <div className={styles.twoCol}>
                    <div className={styles.field}>
                      <label className={styles.label} htmlFor="auth-currency">
                        Default currency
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
                    <AlertCircle size={14} style={{ flexShrink: 0, marginTop: 1 }} />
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
                        : 'Sign up'}
                  </span>
                </button>
              </form>
            )}
          </div>

          <div className={styles.switchRow}>
            {mode === 'login' ? (
              <>
                <span>Don&apos;t have an account?</span>
                <button
                  type="button"
                  className={styles.switchBtn}
                  onClick={() => switchMode('register')}
                >
                  Sign up
                </button>
              </>
            ) : mode === 'register' ? (
              <>
                <span>Already have an account?</span>
                <button
                  type="button"
                  className={styles.switchBtn}
                  onClick={() => switchMode('login')}
                >
                  Sign in
                </button>
              </>
            ) : (
              <button
                type="button"
                className={styles.switchBtn}
                onClick={() => switchMode('login')}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 5, marginLeft: 0 }}
              >
                <ArrowLeft size={13} />
                <span>Back to sign in</span>
              </button>
            )}
          </div>
        </section>
          </div>
        </div>
      )}

      {/* Streamlined Landing Sections */}
      <div className={styles.landingSections}>
        <section id="showcase" className={styles.sectionBlock}>
          <div className={styles.sectionHeader}>
            <span className={styles.sectionEyebrow}>Inside Nestwise</span>
            <h2 className={styles.sectionTitle}>See how the app works</h2>
            <p className={styles.sectionSubtitle}>
              Pick a section below to preview how Nestwise organizes everyday tracking and planning.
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
                  onClick={() => openAuthModal('register')}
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
                  <div className={styles.previewRowCard}>
                    <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                      Alerts notify you once per threshold in each period—never spamming repeated reminders.
                    </span>
                  </div>
                </>
              )}

              {activeShowcase === 'goals' && (
                <>
                  <div className={styles.previewHeaderRow}>
                    <span>Savings goals · Personal &amp; Shared</span>
                    <span className={styles.previewBadge}>Milestone alerts</span>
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
                  <div className={styles.previewRowCard}>
                    <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                      Contributions update goals directly without being counted twice as expenses.
                    </span>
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
                      <strong>Goal progress · Daily &amp; 12-month</strong>
                      <span style={{ color: 'var(--text-muted)' }}>Actual vs. limit</span>
                    </div>
                    <div className={styles.previewBarTrack} style={{ height: 8, display: 'flex', gap: 2 }}>
                      <div style={{ width: '78%', background: '#185c41', borderRadius: 999 }} />
                    </div>
                  </div>
                </>
              )}

              {activeShowcase === 'groups' && (
                <>
                  <div className={styles.previewHeaderRow}>
                    <span>Workspace switcher · Private by default</span>
                    <span className={styles.previewBadge}>Invite by link</span>
                  </div>
                  <div className={styles.previewRowCard}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <strong style={{ fontSize: 12.5 }}>Personal space</strong>
                      <span className={styles.previewBadge}>Private</span>
                    </div>
                    <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                      Personal transactions, budgets, and goals never appear in shared groups.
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
                      Send invites to existing accounts or share an invite link so new members can join after signup.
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
              Your personal finances never mix with group activity unless you explicitly share them.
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
                  <span>Privacy &amp; security</span>
                </span>
                <h2 style={{ fontSize: 23, fontWeight: 700, letterSpacing: '-0.02em' }}>
                  Private by default, protected end to end
                </h2>
                <p style={{ fontSize: 13.5, color: 'rgba(235, 244, 239, 0.84)', marginTop: 6, lineHeight: 1.55 }}>
                  Your account records stay saved safely and remain strictly personal unless you add items to a shared group.
                </p>
              </div>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className={styles.navGhostBtn}
                  onClick={() => openAuthModal('login')}
                >
                  Sign in
                </button>
                <button
                  type="button"
                  className={styles.navPrimaryBtn}
                  onClick={() => openAuthModal('register')}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                >
                  <span>Get started</span>
                  <ArrowRight size={14} />
                </button>
              </div>
            </div>

            <div className={styles.securityGrid}>
              <div className={styles.securityItem}>
                <div className={styles.securityItemTitle}>Strict workspace isolation</div>
                <div className={styles.securityItemDesc}>
                  Personal records never appear in household spaces unless you explicitly mark them as shared.
                </div>
              </div>
              <div className={styles.securityItem}>
                <div className={styles.securityItemTitle}>Protected passwords &amp; sessions</div>
                <div className={styles.securityItemDesc}>
                  Passwords are securely protected before storage, and your active session stays restricted to your account.
                </div>
              </div>
              <div className={styles.securityItem}>
                <div className={styles.securityItemTitle}>Verified email recovery</div>
                <div className={styles.securityItemDesc}>
                  Reset a forgotten password safely through a temporary verification code sent to your account email.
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
          </div>
          <div className={styles.footerLinks}>
            <a className={styles.footerLink} href="#showcase">
              Explore
            </a>
            <a className={styles.footerLink} href="#workspaces">
              Personal vs. Shared
            </a>
            <a className={styles.footerLink} href="#how-it-works">
              How it works
            </a>
            <a className={styles.footerLink} href="#security">
              Privacy
            </a>
          </div>
          <span>Private by default · Shared when you choose</span>
        </div>
      </footer>
    </div>
  );
}
