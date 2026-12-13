import { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  Eye,
  EyeOff,
  Home,
  KeyRound,
  Lock,
  Mail,
  ShieldCheck,
  TrendingUp,
  Users,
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

      <main className={styles.stage}>
        {/* Left: Transparent typography over animated backdrop */}
        <section className={styles.brandCopy}>
          <div>
            <div className={styles.logoRow}>
              <div className={styles.logoBadge}>
                <Home size={20} />
              </div>
              <span className={styles.brandName}>Nestwise</span>
            </div>

            <h1 className={styles.headline}>
              Clarity across personal money and shared households.
            </h1>
            <p className={styles.lead}>
              Track decimal expenses, monthly budgets, savings goals, and period-over-period growth
              in one focused workspace—private by default and shared when you choose.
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
        <section className={styles.formCard} aria-label="Authentication">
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
  );
}
