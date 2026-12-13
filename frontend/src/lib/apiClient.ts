import type {
  BudgetPlan,
  CountryCode,
  CurrencyCode,
  GoalContribution,
  Household,
  Invitation,
  LanguageCode,
  Member,
  NotificationItem,
  OverviewWidgetConfig,
  SavingsGoal,
  SpaceKind,
  ThemePreference,
  Transaction,
  UserCategory,
  Visibility,
} from '../types/finance';

const TOKEN_STORAGE_KEY = 'nestwise-session-token';

function normalizeApiBaseUrl(rawValue: string | undefined): string {
  const cleaned = String(rawValue || '')
    .trim()
    .replace(/^["']|["']$/g, '')
    .replace(/\/+$/, '')
    .replace(/\/api$/i, '');
  if (!cleaned) return '';
  if (/^https?:\/\//i.test(cleaned)) return cleaned;
  return `https://${cleaned}`;
}

const API_BASE_URL = normalizeApiBaseUrl(import.meta.env.VITE_API_URL);

export interface InvitationPreview {
  id: string;
  householdId: string;
  householdName: string;
  email: string;
  role: 'member' | 'owner';
  status: 'pending' | 'accepted' | 'declined';
  hasAccount: boolean;
}

export interface BootstrapPayload {
  user: Member;
  currency: CurrencyCode;
  theme: ThemePreference;
  overviewWidgets: OverviewWidgetConfig[];
  knownAccounts: Member[];
  households: Household[];
  transactions: Transaction[];
  budgetPlans: BudgetPlan[];
  goals: SavingsGoal[];
  customCategories: UserCategory[];
  invitations: Invitation[];
  notifications: NotificationItem[];
}

export interface EmailDeliveryInfo {
  deliveryMode: 'smtp' | 'preview';
  deliveryStatus: string;
}

export interface ForgotPasswordResponse {
  ok: boolean;
  deliveryMode: 'smtp' | 'preview';
  deliveryStatus: string;
  expiresMinutes: number;
  message: string;
  previewOtp?: string;
}

export class ApiError extends Error {
  status: number;
  code?: string;
  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function sanitizeServerErrorMessage(status: number, rawMessage?: string, rawCode?: string): string {
  const msg = (rawMessage || '').trim();
  const lower = msg.toLowerCase();

  if (
    status === 503 ||
    rawCode === 'DB_SUSPENDED' ||
    rawCode === 'DB_UNAVAILABLE' ||
    lower.includes('enotfound') ||
    lower.includes('eai_again') ||
    lower.includes('econnrefused') ||
    lower.includes('endpoint is disabled') ||
    lower.includes('suspended')
  ) {
    return (
      msg && !lower.includes('enotfound') && !lower.includes('dpg-')
        ? msg
        : 'The Nestwise database is temporarily suspended, sleeping, or unreachable. Please restore or wake the database service and try again.'
    );
  }

  if (status === 502 || status === 504) {
    return 'The Nestwise server is temporarily unavailable or waking up. Please try again in a few seconds.';
  }

  return msg;
}

export function getStoredToken(): string | null {
  try {
    return window.localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) {
      window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(init.headers);
  if (!headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const targetUrl = `${API_BASE_URL}${path}`;
  let res: Response;
  try {
    res = await fetch(targetUrl, { ...init, headers });
  } catch (err) {
    console.error('[Nestwise API connection error]', targetUrl, err);
    const originHint =
      typeof window !== 'undefined' ? ` (origin: ${window.location.origin})` : '';
    throw new ApiError(
      API_BASE_URL
        ? `Unable to reach Nestwise backend at ${API_BASE_URL}. If Render just woke up, wait a few seconds and retry, and verify FRONTEND_ORIGIN allows ${originHint || 'your Vercel URL'}.`
        : 'Unable to reach Nestwise backend API. Set VITE_API_URL to your Render backend URL in Vercel and redeploy.',
      0
    );
  }
  const text = await res.text();
  let json: Record<string, unknown> = {};
  let parsedJson = false;
  if (text) {
    try {
      json = JSON.parse(text) as Record<string, unknown>;
      parsedJson = true;
    } catch {
      json = {};
    }
  }

  if (!res.ok) {
    const rawCode = typeof json.code === 'string' ? json.code : undefined;
    const rawErrMsg = typeof json.error === 'string' ? json.error : '';
    const sanitized = sanitizeServerErrorMessage(res.status, rawErrMsg, rawCode);
    const errMsg =
      sanitized.length > 0
        ? sanitized
        : res.status === 404 && !parsedJson
          ? 'Backend API not found (404). Make sure the backend server is deployed and VITE_API_URL is set on Vercel.'
          : `Request failed (${res.status})`;
    if (res.status === 401) {
      setStoredToken(null);
    }
    throw new ApiError(errMsg, res.status, rawCode);
  }

  if (!parsedJson && text) {
    throw new ApiError(
      'Received a non-JSON response from the server. Check that VITE_API_URL points to the Nestwise backend.',
      res.status
    );
  }

  return json as T;
}

export async function loginAccount(params: {
  email: string;
  password: string;
}): Promise<{ token: string; bootstrap: BootstrapPayload }> {
  const res = await apiRequest<{ token: string; bootstrap: BootstrapPayload }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(params),
  });
  setStoredToken(res.token);
  return res;
}

export async function registerAccount(params: {
  name: string;
  email: string;
  password: string;
  preferredCurrency: CurrencyCode;
  language: LanguageCode;
}): Promise<{ token: string; bootstrap: BootstrapPayload; emailDelivery?: EmailDeliveryInfo }> {
  const res = await apiRequest<{
    token: string;
    bootstrap: BootstrapPayload;
    emailDelivery?: EmailDeliveryInfo;
  }>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(params),
  });
  setStoredToken(res.token);
  return res;
}

export async function requestPasswordResetOtpApi(email: string): Promise<ForgotPasswordResponse> {
  return apiRequest<ForgotPasswordResponse>('/api/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}

export async function confirmPasswordResetApi(params: {
  email: string;
  otp: string;
  newPassword: string;
}): Promise<{ ok: boolean; message: string }> {
  return apiRequest<{ ok: boolean; message: string }>('/api/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export async function logoutAccount(): Promise<void> {
  try {
    await apiRequest('/api/auth/logout', { method: 'POST' });
  } finally {
    setStoredToken(null);
  }
}

export async function fetchBootstrap(): Promise<BootstrapPayload> {
  const res = await apiRequest<{ bootstrap: BootstrapPayload }>('/api/bootstrap');
  return res.bootstrap;
}

export async function updateAccountApi(updates: {
  name?: string;
  language?: LanguageCode;
  preferredCurrency?: CurrencyCode;
  theme?: ThemePreference;
  overviewWidgets?: OverviewWidgetConfig[];
}): Promise<BootstrapPayload> {
  const res = await apiRequest<{ bootstrap: BootstrapPayload }>('/api/account', {
    method: 'PATCH',
    body: JSON.stringify(updates),
  });
  return res.bootstrap;
}

export async function createTransactionApi(
  draft: Omit<Transaction, 'id'>
): Promise<{ txId: string; bootstrap: BootstrapPayload }> {
  return apiRequest('/api/transactions', {
    method: 'POST',
    body: JSON.stringify(draft),
  });
}

export async function updateTransactionApi(
  txId: string,
  draft: Omit<Transaction, 'id'>
): Promise<BootstrapPayload> {
  const res = await apiRequest<{ bootstrap: BootstrapPayload }>(
    `/api/transactions/${encodeURIComponent(txId)}`,
    {
      method: 'PUT',
      body: JSON.stringify(draft),
    }
  );
  return res.bootstrap;
}

export async function updateTransactionVisibilityApi(
  txId: string,
  visibility: Visibility,
  householdId?: string
): Promise<BootstrapPayload> {
  const res = await apiRequest<{ bootstrap: BootstrapPayload }>(
    `/api/transactions/${encodeURIComponent(txId)}/visibility`,
    {
      method: 'PATCH',
      body: JSON.stringify({ visibility, householdId }),
    }
  );
  return res.bootstrap;
}

export async function deleteTransactionApi(txId: string): Promise<BootstrapPayload> {
  const res = await apiRequest<{ bootstrap: BootstrapPayload }>(
    `/api/transactions/${encodeURIComponent(txId)}`,
    { method: 'DELETE' }
  );
  return res.bootstrap;
}

export async function restoreTransactionApi(params: {
  transaction: Transaction;
  contribution?: GoalContribution | null;
}): Promise<BootstrapPayload> {
  const res = await apiRequest<{ bootstrap: BootstrapPayload }>('/api/transactions/restore', {
    method: 'POST',
    body: JSON.stringify(params),
  });
  return res.bootstrap;
}

export async function createBudgetApi(params: {
  category: string;
  limitAmount: number;
  alertThresholds: number[];
  scope: SpaceKind;
  householdId?: string;
  monthKey?: string;
}): Promise<BootstrapPayload> {
  const res = await apiRequest<{ bootstrap: BootstrapPayload }>('/api/budgets', {
    method: 'POST',
    body: JSON.stringify(params),
  });
  return res.bootstrap;
}

export async function updateBudgetApi(
  budgetId: string,
  updates: {
    category: string;
    limitAmount: number;
    alertThresholds: number[];
    scope: SpaceKind;
    householdId?: string;
    monthKey?: string;
  }
): Promise<BootstrapPayload> {
  const res = await apiRequest<{ bootstrap: BootstrapPayload }>(
    `/api/budgets/${encodeURIComponent(budgetId)}`,
    {
      method: 'PUT',
      body: JSON.stringify(updates),
    }
  );
  return res.bootstrap;
}

export async function deleteBudgetApi(budgetId: string): Promise<BootstrapPayload> {
  const res = await apiRequest<{ bootstrap: BootstrapPayload }>(
    `/api/budgets/${encodeURIComponent(budgetId)}`,
    { method: 'DELETE' }
  );
  return res.bootstrap;
}

export async function createGoalApi(
  draft: Omit<SavingsGoal, 'id'>
): Promise<{ goalId: string; goal: SavingsGoal | null; bootstrap: BootstrapPayload }> {
  return apiRequest('/api/goals', {
    method: 'POST',
    body: JSON.stringify(draft),
  });
}

export async function updateGoalApi(
  goalId: string,
  updates: {
    title: string;
    targetAmount: number;
    targetDate?: string;
    scope?: SpaceKind;
    householdId?: string;
  }
): Promise<BootstrapPayload> {
  const res = await apiRequest<{ bootstrap: BootstrapPayload }>(
    `/api/goals/${encodeURIComponent(goalId)}`,
    {
      method: 'PUT',
      body: JSON.stringify(updates),
    }
  );
  return res.bootstrap;
}

export async function deleteGoalApi(goalId: string): Promise<BootstrapPayload> {
  const res = await apiRequest<{ bootstrap: BootstrapPayload }>(
    `/api/goals/${encodeURIComponent(goalId)}`,
    { method: 'DELETE' }
  );
  return res.bootstrap;
}

export async function saveCustomCategoryApi(
  draft: Omit<UserCategory, 'id'>,
  existingId?: string
): Promise<{ category: UserCategory; bootstrap: BootstrapPayload }> {
  if (existingId) {
    return apiRequest(`/api/categories/${encodeURIComponent(existingId)}`, {
      method: 'PUT',
      body: JSON.stringify(draft),
    });
  }
  return apiRequest('/api/categories', {
    method: 'POST',
    body: JSON.stringify(draft),
  });
}

export async function archiveCustomCategoryApi(categoryId: string): Promise<BootstrapPayload> {
  const res = await apiRequest<{ bootstrap: BootstrapPayload }>(
    `/api/categories/${encodeURIComponent(categoryId)}/archive`,
    { method: 'PATCH' }
  );
  return res.bootstrap;
}

export async function createHouseholdApi(params: {
  name: string;
  country: CountryCode;
  currency: CurrencyCode;
  invitedEmails: string[];
}): Promise<{ householdId: string; bootstrap: BootstrapPayload }> {
  return apiRequest('/api/households', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export async function updateHouseholdApi(
  householdId: string,
  updates: { name?: string; currency?: CurrencyCode }
): Promise<BootstrapPayload> {
  const res = await apiRequest<{ bootstrap: BootstrapPayload }>(
    `/api/households/${encodeURIComponent(householdId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(updates),
    }
  );
  return res.bootstrap;
}

export async function sendInviteApi(
  householdId: string,
  email: string,
  role: 'member' | 'owner'
): Promise<{ invitationId: string; bootstrap: BootstrapPayload }> {
  return apiRequest(`/api/households/${encodeURIComponent(householdId)}/invitations`, {
    method: 'POST',
    body: JSON.stringify({ email, role }),
  });
}

export async function fetchInvitationPreview(inviteId: string): Promise<InvitationPreview> {
  const res = await apiRequest<{ invitation: InvitationPreview }>(
    `/api/invitations/${encodeURIComponent(inviteId)}/preview`
  );
  return res.invitation;
}

export async function acceptInviteApi(invitationId: string): Promise<BootstrapPayload> {
  const res = await apiRequest<{ bootstrap: BootstrapPayload }>(
    `/api/invitations/${encodeURIComponent(invitationId)}/accept`,
    { method: 'POST' }
  );
  return res.bootstrap;
}

export async function declineInviteApi(invitationId: string): Promise<BootstrapPayload> {
  const res = await apiRequest<{ bootstrap: BootstrapPayload }>(
    `/api/invitations/${encodeURIComponent(invitationId)}/decline`,
    { method: 'POST' }
  );
  return res.bootstrap;
}

export async function revokeInviteApi(invitationId: string): Promise<BootstrapPayload> {
  const res = await apiRequest<{ bootstrap: BootstrapPayload }>(
    `/api/invitations/${encodeURIComponent(invitationId)}`,
    { method: 'DELETE' }
  );
  return res.bootstrap;
}

export async function removeOrLeaveMemberApi(
  householdId: string,
  memberId: string
): Promise<BootstrapPayload> {
  const res = await apiRequest<{ bootstrap: BootstrapPayload }>(
    `/api/households/${encodeURIComponent(householdId)}/members/${encodeURIComponent(memberId)}`,
    { method: 'DELETE' }
  );
  return res.bootstrap;
}

export async function deleteHouseholdApi(householdId: string): Promise<BootstrapPayload> {
  const res = await apiRequest<{ bootstrap: BootstrapPayload }>(
    `/api/households/${encodeURIComponent(householdId)}`,
    { method: 'DELETE' }
  );
  return res.bootstrap;
}

export async function markNotificationsReadApi(
  scope: SpaceKind,
  householdId?: string
): Promise<BootstrapPayload> {
  const res = await apiRequest<{ bootstrap: BootstrapPayload }>('/api/notifications/mark-read', {
    method: 'POST',
    body: JSON.stringify({ scope, householdId }),
  });
  return res.bootstrap;
}
