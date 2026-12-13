import { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Bell,
  CheckCircle2,
  Eye,
  EyeOff,
  Home,
  KeyRound,
  Lock,
  Mail,
  PieChart,
  PiggyBank,
  ShieldCheck,
  TrendingUp,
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

type AuthMode = 'login' | 'register' | 'forgot';
type ShowcasePillar = 'overview' | 'budgets' | 'goals' | 'reports' | 'groups';

const SHOWCASE_PILLARS: Record<
  ShowcasePillar,
  {
    label: string;
    eyebrow: string;
    title: string;
    description: string;
    bullets: string[];
  }
> = {
  overview: {
    label: 'Overview',
    eyebrow: 'Snapshot',
    title: 'Your entire month or year at a single glance',
    description:
      'Income, Expenses, and Savings stay synchronized across Daily, Weekly, Monthly, Yearly, and Custom date filters.',
    bullets: [
      'Savings = Income − Expenses with a compact matching-interval sparkline',
      'Savings rate and percentage-point change compared against the prior period',
      'Cohesive green category breakdown pie with recent expense drill-downs',
    ],
  },
  budgets: {
    label: 'Budgets',
    eyebrow: 'Spending limits',
    title: 'Set category limits without duplicate guesswork',
    description:
      'Create monthly category budgets from your real expense categories and catch overspending before it happens.',
    bullets: [
      'Configurable 80%, 90%, and 100% alert thresholds with duplicate suppression',
      'Clear On track, Near limit, and Over limit status bars in Overview & Reports',
      'Instant in-app notifications plus optional email alerts',
    ],
  },
  goals: {
    label: 'Goals',
    eyebrow: 'Savings plans',
    title: 'Save toward milestones without counting contributions twice',
    description:
      'Contributions via the Savings tab update your goal progress while keeping Income − Expenses clean.',
    bullets: [
      'Track Emergency funds, travel plans, and major purchases with target dates',
      'One-time target-reached notifications when a goal hits 100%',
      'Keep goals strictly Personal or share selected goals with a household group',
    ],
  },
  reports: {
    label: 'Reports',
    eyebrow: 'Deep analytics',
    title: 'Compare periods, track daily goal curves, and monitor budgets',
    description:
      'Switch smoothly between Monthly category comparisons and Yearly budget performance without cluttered charts.',
    bullets: [
      'Period comparison for any two months or years with Income & Expense toggles',
      'Goal progress switches between daily cumulative tracking and 12-month views',
      'Savings Rate summary with percentage-point changes vs previous month',
    ],
  },
  groups: {
    label: 'Shared Groups',
    eyebrow: 'Household collaboration',
    title: 'Manage shared finances while keeping personal money private',
    description:
      'Create dedicated household or group workspaces and invite members cleanly without leaking private transactions.',
    bullets: [
      'Personal items stay 100% private unless explicitly marked Shared',
      'Invite registered accounts directly or copy a secure join link for new members',
      'Manage group names, member roles, and deletion from contextual Group settings',
    ],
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

  const scrollToAuthCard = (nextMode: AuthMode) => {
    switchMode(nextMode);
    if (typeof document !== 'undefined') {
      document.getElementById('auth-card')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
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
              Product tour
            </a>
            <a className={styles.navLink} href="#workspaces">
              Households
            </a>
            <a className={styles.navLink} href="#features">
              Features
            </a>
            <a className={styles.navLink} href="#security">
              Security
            </a>
          </nav>

          <div className={styles.navActions}>
            <button
              type="button"
              className={styles.navGhostBtn}
              onClick={() => scrollToAuthCard('login')}
            >
              Sign in
            </button>
            <button
              type="button"
              className={styles.navPrimaryBtn}
              onClick={() => scrollToAuthCard('register')}
            >
              Get started
            </button>
          </div>
        </header>

        {/* Animated Financial Canvas */}
        <div className={styles.bgCanvas} aria-hidden="true">
          <div className={styles.auroraOne} />
          <div className={styles.auroraTwo} />
          <div className={styles.gridOverlay} />

          <span className={`${styles.floatingToken} ${styles.tokenCoin} ${styles.token1}`}>₹</span>
          <span className={`${styles.floatingToken} ${styles.token2}`}>+CA$1,250.00</span>
          <span className={`${styles.floatingToken} ${styles.tokenCoin} ${styles.token3}`}>$</span>
          <span className={`${styles.floatingToken} ${styles.token4}`}>Savings +18%</span>
          <span className={`${styles.floatingToken} ${styles.tokenCoin} ${styles.token5}`}>%</span>
          <span className={`${styles.floatingToken} ${styles.token6}`}>Goal 100%</span>

          <svg
            className={styles.trendSvg}
            viewBox="0 0 1440 220"
            preserveAspectRatio="none"
          >
            <defs>
              <linearGradient id="nestwiseWaveGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#4cc994" stopOpacity="0.15" />
                <stop offset="50%" stopColor="#6be3ae" stopOpacity="0.55" />
                <stop offset="100%" stopColor="#f2cf83" stopOpacity="0.4" />
              </linearGradient>
            </defs>
            <path
              className={styles.trendPath}
              d="M0,188 C180,170 280,115 470,132 C660,149 780,74 980,88 C1170,101 1290,42 1440,26"
              fill="none"
              stroke="url(#nestwiseWaveGrad)"
              strokeWidth="2.5"
            />
            <path
              className={styles.trendPath}
              d="M0,204 C210,192 340,154 540,164 C740,174 890,112 1100,118 C1260,122 1350,82 1440,68"
              fill="none"
              stroke="rgba(255,255,255,0.16)"
              strokeWidth="1.5"
            />
          </svg>
        </div>

        <div className={styles.heroMain}>
          <main className={styles.stage}>
            {/* Left: Transparent typography over animated backdrop */}
            <section className={styles.brandCopy}>
              <div>
                <h1 className={styles.headline} style={{ marginTop: 0 }}>
                  Track, budget, plan, and manage money in one place.
                </h1>
                <p className={styles.lead}>
                  Personal clarity and shared household finances—track income, decimal expenses,
                  category budgets, savings goals, and period-over-period growth without spreadsheets.
                </p>
              </div>

              <div className={styles.transparentHighlights}>
                <div className={styles.highlightRow}>
                  <div className={styles.highlightIcon}>
                    <TrendingUp size={15} />
                  </div>
                  <div>
                    <div className={styles.highlightTitle}>Precision tracking to every cent</div>
                    <div className={styles.highlightDesc}>
                      Record exact decimal transactions, budgets, and goals with live category reports.
                    </div>
                  </div>
                </div>

                <div className={styles.highlightRow}>
                  <div className={styles.highlightIcon}>
                    <BarChart3 size={15} />
                  </div>
                  <div>
                    <div className={styles.highlightTitle}>Instant budget &amp; goal alerts</div>
                    <div className={styles.highlightDesc}>
                      Get notified in-app and via email when spending crosses limits or goals reach 100%.
                    </div>
                  </div>
                </div>

                <div className={styles.highlightRow}>
                  <div className={styles.highlightIcon}>
                    <Users size={15} />
                  </div>
                  <div>
                    <div className={styles.highlightTitle}>Personal + group isolation</div>
                    <div className={styles.highlightDesc}>
                      Invite teammates or household members via link while keeping private items separate.
                    </div>
                  </div>
                </div>

                <div className={styles.highlightRow}>
                  <div className={styles.highlightIcon}>
                    <ShieldCheck size={15} />
                  </div>
                  <div>
                    <div className={styles.highlightTitle}>PostgreSQL persistence &amp; OTP recovery</div>
                    <div className={styles.highlightDesc}>
                      Encrypted sessions, scrypt passwords, and instant 6-digit OTP reset support.
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Right: Single Fixed-Size Card */}
            <section id="auth-card" className={styles.formCard} aria-label="Authentication">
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
      </main>
        </div>
      </div>

      {/* Complete Monarch-Inspired Landing Sections */}
      <div className={styles.landingSections}>
        <section id="showcase" className={styles.sectionBlock}>
          <div className={styles.sectionHeader}>
            <span className={styles.sectionEyebrow}>Inside Nestwise</span>
            <h2 className={styles.sectionTitle}>
              One calm workspace for your entire financial picture
            </h2>
            <p className={styles.sectionSubtitle}>
              Explore how Overview, Budgets, Goals, Reports, and Shared Groups work together cleanly.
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
              <p className={styles.sectionSubtitle} style={{ fontSize: 13.5 }}>
                {SHOWCASE_PILLARS[activeShowcase].description}
              </p>

              <div className={styles.showcaseBulletList}>
                {SHOWCASE_PILLARS[activeShowcase].bullets.map((bullet) => (
                  <div key={bullet} className={styles.showcaseBullet}>
                    <CheckCircle2
                      size={15}
                      color="var(--accent-forest)"
                      style={{ flexShrink: 0, marginTop: 2 }}
                    />
                    <span>{bullet}</span>
                  </div>
                ))}
              </div>

              <div style={{ marginTop: 4 }}>
                <button
                  type="button"
                  className={styles.submitBtn}
                  style={{ width: 'auto', padding: '10px 18px' }}
                  onClick={() => scrollToAuthCard('register')}
                >
                  <span>Start with {SHOWCASE_PILLARS[activeShowcase].label}</span>
                  <ArrowRight size={14} />
                </button>
              </div>
            </div>

            <div className={styles.showcasePreviewWrap} aria-label={`${SHOWCASE_PILLARS[activeShowcase].label} preview`}>
              {activeShowcase === 'overview' && (
                <>
                  <div className={styles.previewHeaderRow}>
                    <span>Personal overview · Monthly</span>
                    <span className={styles.previewBadge}>Live calculation</span>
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
                          <polygon
                            points="26,2 21.5,2.5 24,5.8"
                            fill="var(--accent-forest)"
                          />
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
                      Zero duplicate notifications—alerts fire once per threshold crossed in each budget period.
                    </span>
                  </div>
                </>
              )}

              {activeShowcase === 'goals' && (
                <>
                  <div className={styles.previewHeaderRow}>
                    <span>Savings goals · Personal &amp; Shared</span>
                    <span className={styles.previewBadge}>Auto-updated</span>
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
                      <strong>Japan trip · Shared household</strong>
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
                      Recorded under the Savings tab—never double-counted as expenses.
                    </span>
                  </div>
                </>
              )}

              {activeShowcase === 'reports' && (
                <>
                  <div className={styles.previewHeaderRow}>
                    <span>Reports · Trends &amp; Period Comparison</span>
                    <span className={styles.previewBadge}>Daily &amp; 12-month</span>
                  </div>
                  <div className={styles.previewRowCard}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}>
                      <strong>Savings Rate</strong>
                      <span style={{ color: 'var(--accent-forest)', fontWeight: 700 }}>
                        47.1% · +5.0 percentage points vs last month
                      </span>
                    </div>
                    <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                      Compares Income − Expenses against the prior month, year, week, or custom window.
                    </span>
                  </div>
                  <div className={styles.previewRowCard}>
                    <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-primary)' }}>
                      Period Comparison · Budget vs Actual
                    </span>
                    <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                      Toggle Income &amp; Expenses independently, compare any two months or calendar years,
                      and view actual spending against monthly limits.
                    </span>
                  </div>
                </>
              )}

              {activeShowcase === 'groups' && (
                <>
                  <div className={styles.previewHeaderRow}>
                    <span>Workspace Switcher · Strict Isolation</span>
                    <span className={styles.previewBadge}>Invite by link</span>
                  </div>
                  <div className={styles.previewRowCard}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <strong style={{ fontSize: 12.5 }}>Personal space</strong>
                      <span className={styles.previewBadge}>Private</span>
                    </div>
                    <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                      Personal transactions, budgets, and private goals never appear in shared groups.
                    </span>
                  </div>
                  <div className={styles.previewRowCard}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <strong style={{ fontSize: 12.5 }}>Patel household</strong>
                      <span style={{ fontSize: 11.5, color: 'var(--accent-forest)', fontWeight: 600 }}>
                        Shared · Copy invite link
                      </span>
                    </div>
                    <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                      Invite members by email or share an onboarding link for new Nestwise accounts.
                    </span>
                  </div>
                </>
              )}
            </div>
          </div>
        </section>

        <section id="workspaces" className={styles.sectionBlock}>
          <div className={styles.sectionHeader}>
            <span className={styles.sectionEyebrow}>Workspaces</span>
            <h2 className={styles.sectionTitle}>Built for individuals and shared households</h2>
            <p className={styles.sectionSubtitle}>
              Keep your personal finances completely private or switch seamlessly into a shared household space.
            </p>
          </div>

          <div className={styles.workspacesGrid}>
            <article className={styles.workspaceCard}>
              <div className={styles.featureCardIcon}>
                <Wallet size={18} />
              </div>
              <h3 className={styles.featureCardTitle} style={{ fontSize: 17 }}>
                For Individuals · Personal space
              </h3>
              <p className={styles.featureCardDesc}>
                Your private financial cockpit. Track income, decimal purchases, personal category budgets,
                and independent savings goals with zero outside visibility.
              </p>
              <div className={styles.showcaseBulletList}>
                <div className={styles.showcaseBullet}>
                  <CheckCircle2 size={14} color="var(--accent-forest)" style={{ flexShrink: 0, marginTop: 2 }} />
                  <span>Private by default—personal records stay in Personal space</span>
                </div>
                <div className={styles.showcaseBullet}>
                  <CheckCircle2 size={14} color="var(--accent-forest)" style={{ flexShrink: 0, marginTop: 2 }} />
                  <span>Instant 5-second Undo if you remove a transaction by mistake</span>
                </div>
              </div>
            </article>

            <article className={`${styles.workspaceCard} ${styles.workspaceCardAccent}`}>
              <div className={styles.featureCardIcon}>
                <Users size={18} />
              </div>
              <h3 className={styles.featureCardTitle} style={{ fontSize: 17 }}>
                For Households &amp; Partners · Shared groups
              </h3>
              <p className={styles.featureCardDesc}>
                Plan shared expenses, household category limits, and joint savings goals together without merging private accounts.
              </p>
              <div className={styles.showcaseBulletList}>
                <div className={styles.showcaseBullet}>
                  <CheckCircle2 size={14} color="var(--accent-forest)" style={{ flexShrink: 0, marginTop: 2 }} />
                  <span>Create groups from the sidebar and invite via email or direct invite link</span>
                </div>
                <div className={styles.showcaseBullet}>
                  <CheckCircle2 size={14} color="var(--accent-forest)" style={{ flexShrink: 0, marginTop: 2 }} />
                  <span>Role-aware Group settings to rename groups, manage members, or leave safely</span>
                </div>
              </div>
            </article>
          </div>
        </section>

        <section id="features" className={styles.sectionBlock}>
          <div className={styles.sectionHeader}>
            <span className={styles.sectionEyebrow}>Features</span>
            <h2 className={styles.sectionTitle}>
              Crafted for clarity, accuracy, and daily speed
            </h2>
          </div>

          <div className={styles.featuresGrid}>
            <article className={styles.featureCard}>
              <div className={styles.featureCardIcon}>
                <PieChart size={18} />
              </div>
              <h3 className={styles.featureCardTitle}>Interactive Category Insights</h3>
              <p className={styles.featureCardDesc}>
                Inspect expenses and goal contributions with cohesive green-toned charts, clickable slices, and period-over-period comparisons.
              </p>
            </article>

            <article className={styles.featureCard}>
              <div className={styles.featureCardIcon}>
                <Bell size={18} />
              </div>
              <h3 className={styles.featureCardTitle}>Smart Budget Thresholds</h3>
              <p className={styles.featureCardDesc}>
                Set decimal monthly limits on existing expense categories with configurable 80%, 90%, and 100% alerts in-app and via email.
              </p>
            </article>

            <article className={styles.featureCard}>
              <div className={styles.featureCardIcon}>
                <PiggyBank size={18} />
              </div>
              <h3 className={styles.featureCardTitle}>Daily &amp; 12-Month Goal Curves</h3>
              <p className={styles.featureCardDesc}>
                Follow daily cumulative saving progress within any month or switch to Yearly for a full 12-month goal trajectory.
              </p>
            </article>

            <article className={styles.featureCard}>
              <div className={styles.featureCardIcon}>
                <ShieldCheck size={18} />
              </div>
              <h3 className={styles.featureCardTitle}>Multi-Currency &amp; Adaptive Themes</h3>
              <p className={styles.featureCardDesc}>
                Switch effortlessly between Light, Dark, and System themes, CAD (CA$) or INR (₹), and four interface languages.
              </p>
            </article>
          </div>
        </section>

        <section id="how-it-works" className={styles.sectionBlock}>
          <div className={styles.sectionHeader}>
            <span className={styles.sectionEyebrow}>How it works</span>
            <h2 className={styles.sectionTitle}>Up and running in under a minute</h2>
          </div>

          <div className={styles.stepsGrid}>
            <div className={styles.stepCard}>
              <span className={styles.stepNum}>1</span>
              <h3 className={styles.featureCardTitle}>Create your workspace</h3>
              <p className={styles.featureCardDesc}>
                Sign up with your preferred currency (CAD or INR) and language (English, हिन्दी, తెలుగు, or Français).
              </p>
            </div>

            <div className={styles.stepCard}>
              <span className={styles.stepNum}>2</span>
              <h3 className={styles.featureCardTitle}>Log transactions &amp; limits</h3>
              <p className={styles.featureCardDesc}>
                Record income, expenses, or savings goal contributions to two decimal places—with instant 5-second Undo.
              </p>
            </div>

            <div className={styles.stepCard}>
              <span className={styles.stepNum}>3</span>
              <h3 className={styles.featureCardTitle}>Monitor savings rate &amp; collaborate</h3>
              <p className={styles.featureCardDesc}>
                Watch savings rate percentage-point shifts, category spending charts, and shared household goals update live.
              </p>
            </div>
          </div>
        </section>

        <section id="security" className={styles.sectionBlock}>
          <div className={styles.ctaBanner}>
            <div style={{ maxWidth: 580 }}>
              <h2 style={{ fontSize: 22, fontWeight: 700, letterSpacing: '-0.02em' }}>
                Backed by PostgreSQL durability &amp; scrypt protection
              </h2>
              <p style={{ fontSize: 13.5, color: 'rgba(235, 244, 239, 0.84)', marginTop: 6, lineHeight: 1.55 }}>
                Your financial records persist across deploys with salted scrypt password hashing, transactional integrity, and 6-digit OTP password recovery.
              </p>
            </div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button
                type="button"
                className={styles.navGhostBtn}
                onClick={() => scrollToAuthCard('login')}
              >
                Sign in
              </button>
              <button
                type="button"
                className={styles.navPrimaryBtn}
                onClick={() => scrollToAuthCard('register')}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
              >
                <span>Create free account</span>
                <ArrowRight size={14} />
              </button>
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
              Product tour
            </a>
            <a className={styles.footerLink} href="#workspaces">
              Households
            </a>
            <a className={styles.footerLink} href="#features">
              Features
            </a>
            <a className={styles.footerLink} href="#security">
              Security
            </a>
          </div>
          <span>Personal &amp; Shared Household Finance · Private by default</span>
        </div>
      </footer>
    </div>
  );
}
