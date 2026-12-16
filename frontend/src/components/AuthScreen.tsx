import { useState } from 'react';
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
    return 'Enter the 6-digit reset code shown below to choose a new password.';
  }
  return raw.replace(/\bOTP\b/gi, 'reset code');
}

export function AuthScreen({
  invitePreview = null,
  inviteNotice = null,
  onAuthenticated,
}: AuthScreenProps) {
  const hasPendingInvite = Boolean((invitePreview && invitePreview.status === 'pending') || inviteNotice);
  const [view, setView] = useState<PageView>(hasPendingInvite ? 'auth' : 'landing');
  const [activeShowcase, setActiveShowcase] = useState<ShowcasePillar>('overview');
  const [heroVideoError, setHeroVideoError] = useState(false);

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
  const [fieldErrors, setFieldErrors] = useState<{
    name?: string;
    email?: string;
    password?: string;
    code?: string;
    newPassword?: string;
  }>({});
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
    setFieldErrors({});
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

  const handleLoginOrRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    const nextErrors: typeof fieldErrors = {};
    const trimmedEmail = email.trim();
    if (mode === 'register' && name.trim().length < 2) {
      nextErrors.name = 'Enter your full name (at least 2 characters).';
    }
    if (!EMAIL_PATTERN.test(trimmedEmail)) {
      nextErrors.email = 'Enter a valid email address.';
    }
    if (password.length < 6) {
      nextErrors.password = 'Enter at least 6 characters.';
    }
    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }
    setFieldErrors({});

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
      setFieldErrors({ email: 'Enter the email address on your account.' });
      return;
    }
    setFieldErrors({});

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
      setError(err instanceof Error ? err.message : 'Unable to send reset instructions.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const nextErrors: typeof fieldErrors = {};
    const code = resetCodeInput.trim();
    if (!/^\d{6}$/.test(code)) {
      nextErrors.code = 'Enter the 6-digit reset code.';
    }
    if (newPassword.length < 6) {
      nextErrors.newPassword = 'New password must be at least 6 characters.';
    }
    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }
    setFieldErrors({});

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
      setSuccessMsg(res.message.replace(/\bOTP\b/gi, 'reset code'));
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
                      ? 'Enter your email address to request a password reset.'
                      : 'Enter the 6-digit reset code and choose a new password.'}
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
                <form className={styles.form} onSubmit={handleRequestCode} noValidate aria-busy={submitting}>
                  <div className={styles.field}>
                    <label className={styles.label} htmlFor="forgot-email">
                      Email address
                    </label>
                    <input
                      id="forgot-email"
                      className={`${styles.input} ${fieldErrors.email ? styles.inputInvalid : ''}`}
                      type="email"
                      autoComplete="email"
                      aria-invalid={Boolean(fieldErrors.email)}
                      aria-describedby={fieldErrors.email ? 'forgot-email-err' : undefined}
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (fieldErrors.email) setFieldErrors((p) => ({ ...p, email: undefined }));
                        if (error) setError(null);
                      }}
                      placeholder="name@example.com"
                    />
                    {fieldErrors.email && (
                      <span id="forgot-email-err" className={styles.fieldErrorText}>
                        {fieldErrors.email}
                      </span>
                    )}
                  </div>

                  {error && (
                    <div className={styles.errorBox} role="alert">
                      <AlertCircle size={15} style={{ flexShrink: 0, marginTop: 1 }} />
                      <span>{error}</span>
                    </div>
                  )}

                  <button type="submit" className={styles.submitBtn} disabled={submitting}>
                    <Mail size={15} />
                    <span>{submitting ? 'Sending reset code...' : 'Send reset code'}</span>
                  </button>
                </form>
              ) : (
                <form className={styles.form} onSubmit={handleResetPassword} noValidate aria-busy={submitting}>
                  {recoveryInfo && (
                    <div className={styles.successBox} role="status">
                      <KeyRound size={15} style={{ flexShrink: 0, marginTop: 2 }} />
                      <div>
                        <div>{recoveryInfo.message}</div>
                        {recoveryInfo.previewCode && (
                          <div className={styles.codePreviewPill} aria-label="Reset code">
                            {recoveryInfo.previewCode}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  <div className={styles.field}>
                    <div className={styles.labelRow}>
                      <label className={styles.label} htmlFor="reset-code">
                        6-digit reset code
                      </label>
                      <button
                        type="button"
                        className={styles.inlineLink}
                        onClick={() => {
                          setForgotStep('request');
                          setFieldErrors({});
                          setError(null);
                        }}
                      >
                        Request new code
                      </button>
                    </div>
                    <input
                      id="reset-code"
                      className={`${styles.input} ${fieldErrors.code ? styles.inputInvalid : ''}`}
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      aria-invalid={Boolean(fieldErrors.code)}
                      aria-describedby={fieldErrors.code ? 'reset-code-err' : undefined}
                      value={resetCodeInput}
                      onChange={(e) => {
                        setResetCodeInput(e.target.value.replace(/\D/g, '').slice(0, 6));
                        if (fieldErrors.code) setFieldErrors((p) => ({ ...p, code: undefined }));
                        if (error) setError(null);
                      }}
                      placeholder="Enter 6-digit code"
                    />
                    {fieldErrors.code && (
                      <span id="reset-code-err" className={styles.fieldErrorText}>
                        {fieldErrors.code}
                      </span>
                    )}
                  </div>

                  <div className={styles.field}>
                    <label className={styles.label} htmlFor="reset-new-password">
                      New password
                    </label>
                    <div className={styles.inputWrap}>
                      <input
                        id="reset-new-password"
                        className={`${styles.input} ${fieldErrors.newPassword ? styles.inputInvalid : ''}`}
                        type={showNewPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        aria-invalid={Boolean(fieldErrors.newPassword)}
                        aria-describedby={fieldErrors.newPassword ? 'reset-pass-err' : undefined}
                        value={newPassword}
                        onChange={(e) => {
                          setNewPassword(e.target.value);
                          if (fieldErrors.newPassword) {
                            setFieldErrors((p) => ({ ...p, newPassword: undefined }));
                          }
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
                        aria-pressed={showNewPassword}
                      >
                        {showNewPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                    </div>
                    {fieldErrors.newPassword && (
                      <span id="reset-pass-err" className={styles.fieldErrorText}>
                        {fieldErrors.newPassword}
                      </span>
                    )}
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
              <form className={styles.form} onSubmit={handleLoginOrRegister} noValidate aria-busy={submitting}>
                {mode === 'register' && (
                  <div className={styles.field}>
                    <label className={styles.label} htmlFor="auth-name">
                      Full name
                    </label>
                    <input
                      id="auth-name"
                      className={`${styles.input} ${fieldErrors.name ? styles.inputInvalid : ''}`}
                      type="text"
                      autoComplete="name"
                      aria-invalid={Boolean(fieldErrors.name)}
                      aria-describedby={fieldErrors.name ? 'auth-name-err' : undefined}
                      value={name}
                      onChange={(e) => {
                        setName(e.target.value);
                        if (fieldErrors.name) setFieldErrors((p) => ({ ...p, name: undefined }));
                        if (error) setError(null);
                      }}
                      placeholder="e.g. Alex Mercer"
                    />
                    {fieldErrors.name && (
                      <span id="auth-name-err" className={styles.fieldErrorText}>
                        {fieldErrors.name}
                      </span>
                    )}
                  </div>
                )}

                <div className={styles.field}>
                  <label className={styles.label} htmlFor="auth-email">
                    Email
                  </label>
                  <input
                    id="auth-email"
                    className={`${styles.input} ${fieldErrors.email ? styles.inputInvalid : ''}`}
                    type="email"
                    autoComplete="email"
                    aria-invalid={Boolean(fieldErrors.email)}
                    aria-describedby={fieldErrors.email ? 'auth-email-err' : undefined}
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (fieldErrors.email) setFieldErrors((p) => ({ ...p, email: undefined }));
                      if (error) setError(null);
                    }}
                    placeholder="name@example.com"
                  />
                  {fieldErrors.email && (
                    <span id="auth-email-err" className={styles.fieldErrorText}>
                      {fieldErrors.email}
                    </span>
                  )}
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
                      className={`${styles.input} ${fieldErrors.password ? styles.inputInvalid : ''}`}
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                      aria-invalid={Boolean(fieldErrors.password)}
                      aria-describedby={fieldErrors.password ? 'auth-pass-err' : undefined}
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (fieldErrors.password) {
                          setFieldErrors((p) => ({ ...p, password: undefined }));
                        }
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
                      aria-pressed={showPassword}
                    >
                      {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                  {fieldErrors.password && (
                    <span id="auth-pass-err" className={styles.fieldErrorText}>
                      {fieldErrors.password}
                    </span>
                  )}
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
                    placeholder="e.g. Alex Mercer"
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

        <div className={styles.heroBgMedia} aria-hidden="true">
          {!heroVideoError && (
            <video
              className={styles.heroVideo}
              autoPlay
              loop
              muted
              playsInline
              preload="auto"
              poster="/hero-money-story-poster.png"
              onError={() => setHeroVideoError(true)}
            >
              <source src="/hero-money-story.webm" type="video/webm" />
              <source src="/hero-money-story.mp4" type="video/mp4" />
            </video>
          )}
          <img
            src="/hero-money-story-poster.png"
            alt=""
            className={`${styles.heroPosterFallback} ${
              heroVideoError ? styles.heroPosterVisible : ''
            }`}
          />
          <div className={styles.heroScrim} />
        </div>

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

            <div className={styles.showcasePreviewWrap} aria-label={`${SHOWCASE_PILLARS[activeShowcase].label} sample preview`}>
              {activeShowcase === 'overview' && (
                <>
                  <div className={styles.mockAppTopBar}>
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <span>Personal space / Overview</span>
                      <span className={styles.mockMutedPill}>Private</span>
                    </div>
                    <span className={styles.mockPrimaryPill}>+ Add transaction</span>
                  </div>
                  <div className={styles.previewKpiGrid}>
                    <div className={styles.previewKpiCard}>
                      <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Income</span>
                      <strong className="tabular-nums" style={{ fontSize: 14.5, color: 'var(--text-primary)' }}>
                        CA$4,800.00
                      </strong>
                    </div>
                    <div className={styles.previewKpiCard}>
                      <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Expenses</span>
                      <strong className="tabular-nums" style={{ fontSize: 14.5, color: 'var(--accent-terracotta)' }}>
                        CA$2,640.00
                      </strong>
                    </div>
                    <div className={styles.previewKpiCard}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4 }}>
                        <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Savings</span>
                        <span className={styles.previewBadge} style={{ fontSize: 10, padding: '1px 6px' }}>
                          45%
                        </span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                        <strong className="tabular-nums" style={{ fontSize: 14.5, color: 'var(--accent-forest)' }}>
                          CA$2,160.00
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
                        +4.5 percentage points vs previous month
                      </span>
                    </div>
                  </div>
                  <div className={styles.previewSplitGrid}>
                    <div className={styles.previewRowCard}>
                      <span style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--text-primary)' }}>
                        Category breakdown
                      </span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 2 }}>
                        <svg width="56" height="56" viewBox="0 0 42 42" aria-hidden="true" style={{ flexShrink: 0 }}>
                          <circle cx="21" cy="21" r="15.9" fill="none" stroke="#185c41" strokeWidth="6" strokeDasharray="54 46" strokeDashoffset="25" />
                          <circle cx="21" cy="21" r="15.9" fill="none" stroke="#3c9b6b" strokeWidth="6" strokeDasharray="28 72" strokeDashoffset="-29" />
                          <circle cx="21" cy="21" r="15.9" fill="none" stroke="#8ad2a8" strokeWidth="6" strokeDasharray="18 82" strokeDashoffset="-57" />
                        </svg>
                        <div style={{ fontSize: 11, color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', gap: 3 }}>
                          <span>Home &amp; bills · 54%</span>
                          <span>Groceries · 28%</span>
                          <span>Transport · 18%</span>
                        </div>
                      </div>
                    </div>
                    <div className={styles.previewRowCard}>
                      <span style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--text-primary)' }}>
                        Recent expenses
                      </span>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 11.5 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-secondary)' }}>
                          <span>Sample market</span>
                          <strong style={{ color: 'var(--accent-terracotta)' }}>-CA$64.50</strong>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-secondary)' }}>
                          <span>City transit</span>
                          <strong style={{ color: 'var(--accent-terracotta)' }}>-CA$42.00</strong>
                        </div>
                      </div>
                    </div>
                  </div>
                </>
              )}

              {activeShowcase === 'budgets' && (
                <>
                  <div className={styles.mockAppTopBar}>
                    <span>Personal space / Budgets</span>
                    <span className={styles.mockMutedPill}>Sample preview</span>
                  </div>
                  <div className={styles.previewRowCard}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12.5 }}>
                      <div>
                        <strong>Groceries</strong>{' '}
                        <span className={styles.previewBadge} style={{ marginLeft: 4 }}>On track</span>
                      </div>
                      <span className={styles.mockMutedPill}>Edit details</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--text-secondary)' }}>
                      <span>CA$410.00 spent of CA$550.00</span>
                      <span>CA$140.00 left</span>
                    </div>
                    <div className={styles.previewBarTrack}>
                      <div className={styles.previewBarFill} style={{ width: '75%' }} />
                    </div>
                  </div>
                  <div className={styles.previewRowCard}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12.5 }}>
                      <div>
                        <strong>Transport</strong>{' '}
                        <span
                          className={styles.mockMutedPill}
                          style={{ color: 'var(--accent-ochre)', borderColor: 'var(--accent-ochre)' }}
                        >
                          Near limit · 88%
                        </span>
                      </div>
                      <span className={styles.mockMutedPill}>Edit details</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--text-secondary)' }}>
                      <span>CA$264.00 spent of CA$300.00</span>
                      <span>CA$36.00 left</span>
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
                  <div className={styles.mockAppTopBar}>
                    <span>Goals · Sample preview</span>
                    <span className={styles.mockPrimaryPill}>+ New goal</span>
                  </div>
                  <div className={styles.previewRowCard}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12.5 }}>
                      <div>
                        <strong>Emergency fund</strong>{' '}
                        <span className={styles.mockMutedPill}>Personal</span>
                      </div>
                      <span className={styles.mockMutedPill}>Edit details</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--text-secondary)' }}>
                      <span className="tabular-nums">CA$4,100.00 / CA$5,000.00</span>
                      <strong style={{ color: 'var(--accent-forest)' }}>82%</strong>
                    </div>
                    <div className={styles.previewBarTrack}>
                      <div className={styles.previewBarFill} style={{ width: '82%' }} />
                    </div>
                  </div>
                  <div className={styles.previewRowCard}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12.5 }}>
                      <div>
                        <strong>Summer trip</strong>{' '}
                        <span className={styles.previewBadge}>Maple household</span>
                      </div>
                      <span className={styles.mockMutedPill}>Edit details</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--text-secondary)' }}>
                      <span className="tabular-nums">CA$1,950.00 / CA$3,000.00</span>
                      <strong style={{ color: 'var(--accent-forest)' }}>65% · Target Jul 2027</strong>
                    </div>
                    <div className={styles.previewBarTrack}>
                      <div className={styles.previewBarFill} style={{ width: '65%' }} />
                    </div>
                  </div>
                </>
              )}

              {activeShowcase === 'reports' && (
                <>
                  <div className={styles.mockAppTopBar}>
                    <span>Reports · Sample preview</span>
                    <span className={styles.mockMutedPill}>Monthly · Yearly</span>
                  </div>
                  <div className={styles.previewRowCard}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}>
                      <strong>Savings rate</strong>
                      <span style={{ color: 'var(--accent-forest)', fontWeight: 700 }}>
                        45.0% · +4.5 percentage points vs last month
                      </span>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 4 }}>
                      <div style={{ padding: '7px 9px', borderRadius: 8, background: 'var(--bg-inset)' }}>
                        <span style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>Sample month A</span>
                        <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text-primary)' }}>
                          CA$1,940.00 net
                        </div>
                      </div>
                      <div style={{ padding: '7px 9px', borderRadius: 8, background: 'var(--accent-forest-soft)' }}>
                        <span style={{ fontSize: 10.5, color: 'var(--accent-forest)' }}>Sample month B</span>
                        <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--accent-forest)' }}>
                          CA$2,160.00 net
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className={styles.previewRowCard}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                      <strong>Goal progress · Last 12 months</strong>
                      <span style={{ color: 'var(--text-muted)' }}>Daily &amp; yearly curves</span>
                    </div>
                    <svg width="100%" height="44" viewBox="0 0 280 44" aria-hidden="true">
                      <polyline
                        fill="none"
                        stroke="#185c41"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        points="6,36 62,34 118,28 174,20 230,14 274,8"
                      />
                      <polyline
                        fill="none"
                        stroke="#52a67a"
                        strokeWidth="2.0"
                        strokeLinecap="round"
                        points="6,40 62,38 118,36 174,30 230,24 274,18"
                      />
                    </svg>
                  </div>
                </>
              )}

              {activeShowcase === 'groups' && (
                <>
                  <div className={styles.mockAppTopBar}>
                    <span>Workspace switcher · Sample preview</span>
                    <span className={styles.mockMutedPill}>Private by default</span>
                  </div>
                  <div className={styles.previewRowCard}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <strong style={{ fontSize: 12.5 }}>Personal space</strong>
                      <span className={styles.mockMutedPill}>Private</span>
                    </div>
                    <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                      Personal transactions, budgets, and private goals stay separated here.
                    </span>
                  </div>
                  <div className={styles.previewRowCard}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <strong style={{ fontSize: 12.5 }}>Maple household</strong>
                      <span className={styles.mockPrimaryPill}>+ Invite member</span>
                    </div>
                    <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                      Shared household bills and joint goals · Invite via account email or shareable link.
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
                  <span>Privacy &amp; sharing choice</span>
                </span>
                <h2 style={{ fontSize: 23, fontWeight: 700, letterSpacing: '-0.02em' }}>
                  Your finances stay private until you choose to share
                </h2>
                <p style={{ fontSize: 13.5, color: 'rgba(235, 244, 239, 0.86)', marginTop: 6, lineHeight: 1.55 }}>
                  Personal activity stays separate from household spaces so you decide what others can see.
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
                  Anything you record in your personal space stays visible only to you.
                </div>
              </div>
              <div className={styles.securityItem}>
                <div className={styles.securityItemTitle}>Share only what you choose</div>
                <div className={styles.securityItemDesc}>
                  Create a household group whenever you want to plan shared bills or joint goals together.
                </div>
              </div>
              <div className={styles.securityItem}>
                <div className={styles.securityItemTitle}>Manage your access</div>
                <div className={styles.securityItemDesc}>
                  Update group settings, remove shared items, or leave a household group anytime.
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
              Personal &amp; household money planning
            </span>
          </div>
          <div className={styles.footerActions}>
            <a className={styles.footerLinkBtn} href="#security">
              <ShieldCheck size={14} />
              <span>Privacy</span>
            </a>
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
