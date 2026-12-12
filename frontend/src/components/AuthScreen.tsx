import { useState } from 'react';
import {
  AlertCircle,
  BarChart3,
  Eye,
  EyeOff,
  Home,
  Lock,
  ShieldCheck,
  Users,
} from 'lucide-react';
import {
  loginAccount,
  registerAccount,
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

export function AuthScreen({
  invitePreview = null,
  inviteNotice = null,
  onAuthenticated,
}: AuthScreenProps) {
  const [mode, setMode] = useState<'login' | 'register'>(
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
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (mode === 'login') {
        const res = await loginAccount({ email: email.trim(), password });
        onAuthenticated(res.bootstrap);
      } else {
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

  return (
    <div className={styles.page}>
      <div className={styles.shell}>
        <section className={styles.brandPane}>
          <div>
            <div className={styles.logoRow}>
              <div className={styles.logoBadge}>
                <Home size={19} />
              </div>
              <span className={styles.brandName}>Nestwise</span>
            </div>

            <h1 className={styles.headline}>
              Clarity across personal finances and shared households.
            </h1>
            <p className={styles.lead}>
              Track income, budgets, savings goals, and period-over-period performance in one calm,
              audit-ready workspace backed by your database.
            </p>
          </div>

          <div className={styles.featureList}>
            <div className={styles.featureItem}>
              <BarChart3 size={17} style={{ flexShrink: 0, marginTop: 2 }} />
              <div>
                <div className={styles.featureTitle}>Real-time budget & goal analytics</div>
                <div className={styles.featureDesc}>
                  12-month goal trajectories, over/under budget tracking, and category breakdowns.
                </div>
              </div>
            </div>

            <div className={styles.featureItem}>
              <Users size={17} style={{ flexShrink: 0, marginTop: 2 }} />
              <div>
                <div className={styles.featureTitle}>Strict personal & group isolation</div>
                <div className={styles.featureDesc}>
                  Keep personal records private while sharing selected budgets and goals with groups.
                </div>
              </div>
            </div>

            <div className={styles.featureItem}>
              <ShieldCheck size={17} style={{ flexShrink: 0, marginTop: 2 }} />
              <div>
                <div className={styles.featureTitle}>Zero-compromise data integrity</div>
                <div className={styles.featureDesc}>
                  Full server-side PostgreSQL persistence with scrypt authentication and transaction safety.
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className={styles.formPane}>
          {invitePreview && invitePreview.status === 'pending' && (
            <div
              role="status"
              style={{
                padding: '11px 13px',
                borderRadius: 10,
                background: 'var(--accent-forest-soft)',
                border: '1px solid var(--accent-forest-border)',
                fontSize: 12.5,
                color: 'var(--text-primary)',
                lineHeight: 1.45,
              }}
            >
              <div style={{ fontWeight: 700, color: 'var(--accent-forest)' }}>
                You&apos;re invited to join {invitePreview.householdName}
              </div>
              <div style={{ marginTop: 2, color: 'var(--text-secondary)' }}>
                {invitePreview.hasAccount ? 'Sign in with ' : 'Create a Nestwise account with '}
                <strong>{invitePreview.email}</strong> to accept this {invitePreview.role}{' '}
                invitation.
              </div>
            </div>
          )}

          {inviteNotice && (
            <div className={styles.errorBox} role="status">
              <AlertCircle size={15} style={{ flexShrink: 0 }} />
              <span>{inviteNotice}</span>
            </div>
          )}

          <div className={styles.modeTabs} role="tablist" aria-label="Authentication mode">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              className={`${styles.modeTab} ${mode === 'login' ? styles.modeTabActive : ''}`}
              onClick={() => {
                setMode('login');
                setError(null);
              }}
            >
              Sign in
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              className={`${styles.modeTab} ${mode === 'register' ? styles.modeTabActive : ''}`}
              onClick={() => {
                setMode('register');
                setError(null);
              }}
            >
              Create account
            </button>
          </div>

          <div>
            <h2 style={{ fontSize: 20, fontWeight: 700, color: 'var(--text-primary)' }}>
              {mode === 'login' ? 'Welcome back' : 'Create your workspace'}
            </h2>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 4 }}>
              {mode === 'login'
                ? 'Sign in with your email and password to access your workspace.'
                : 'Set up your Nestwise account to start tracking budgets, goals, and transactions.'}
            </p>
          </div>

          <form className={styles.form} onSubmit={handleSubmit}>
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
              <label className={styles.label} htmlFor="auth-password">
                Password
              </label>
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
                  style={{ paddingRight: 38 }}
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
                    width: 26,
                    height: 26,
                    display: 'grid',
                    placeItems: 'center',
                    color: 'var(--text-muted)',
                  }}
                >
                  {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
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
                <AlertCircle size={15} style={{ flexShrink: 0 }} />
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

          <p className={styles.footerNote}>
            Sessions are authenticated via your Nestwise PostgreSQL backend. Invite teammates by
            creating a second account or sharing a group invitation link.
          </p>
        </section>
      </div>
    </div>
  );
}
