import { supabase, isSupabaseConfigured } from './supabase';
import type {
  CurrencyCode,
  GroupSettlement,
  Invitation,
  SavingsGoal,
  Transaction,
  Visibility,
} from '../types/finance';

export interface SupabaseSessionSummary {
  configured: boolean;
  authenticated: boolean;
  userEmail: string | null;
}

export async function getSessionSummary(): Promise<SupabaseSessionSummary> {
  if (!isSupabaseConfigured || !supabase) {
    return { configured: false, authenticated: false, userEmail: null };
  }

  const { data } = await supabase.auth.getSession();
  return {
    configured: true,
    authenticated: Boolean(data.session),
    userEmail: data.session?.user.email ?? null,
  };
}

export async function signInWithEmail(
  email: string,
  password: string
): Promise<{ error: string | null; userEmail: string | null }> {
  if (!supabase) {
    return { error: 'Supabase environment variables are not configured.', userEmail: null };
  }

  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    return { error: error.message, userEmail: null };
  }
  return { error: null, userEmail: data.user?.email ?? email };
}

export async function signOutSupabase(): Promise<void> {
  if (!supabase) return;
  await supabase.auth.signOut();
}

export async function persistTransactionToSupabase(
  tx: Transaction,
  currency: CurrencyCode
): Promise<void> {
  if (!supabase) return;
  const { data: sessionData } = await supabase.auth.getSession();
  const userId = sessionData.session?.user.id;
  if (!userId) return;

  await supabase.from('transactions').insert({
    household_id: tx.householdId,
    payer_id: userId,
    title: tx.title,
    category: tx.category,
    kind: tx.kind,
    visibility: tx.visibility === 'private' ? 'personal' : 'shared',
    amount_cents: Math.round(tx.amount * 100),
    currency,
    occurred_on: tx.occurredOn,
    note: tx.note ?? null,
  });
}

export async function updateTransactionVisibilityInSupabase(
  txId: string,
  visibility: Visibility
): Promise<void> {
  if (!supabase) return;
  const { data: sessionData } = await supabase.auth.getSession();
  if (!sessionData.session) return;

  await supabase
    .from('transactions')
    .update({ visibility: visibility === 'private' ? 'personal' : 'shared' })
    .eq('id', txId);
}

export async function createInvitationInSupabase(
  householdId: string,
  invitation: Invitation
): Promise<void> {
  if (!supabase) return;
  const { data: sessionData } = await supabase.auth.getSession();
  const userId = sessionData.session?.user.id;
  if (!userId) return;

  await supabase.from('household_invitations').insert({
    household_id: householdId,
    invited_email: invitation.email,
    invited_by: userId,
    role: invitation.role,
    status: invitation.status,
  });
}

export async function createGoalInSupabase(
  householdId: string,
  goal: SavingsGoal,
  currency: CurrencyCode
): Promise<void> {
  if (!supabase) return;
  const { data: sessionData } = await supabase.auth.getSession();
  const userId = sessionData.session?.user.id;
  if (!userId) return;

  const currentTotal = goal.contributions.reduce((s, c) => s + c.amount, 0);

  await supabase.from('savings_goals').insert({
    household_id: householdId,
    owner_id: userId,
    scope: goal.scope,
    title: goal.title,
    target_cents: Math.round(goal.targetAmount * 100),
    current_cents: Math.round(currentTotal * 100),
    currency,
    due_label: goal.targetDate,
  });
}

export async function persistGroupSettlementInSupabase(
  settlement: GroupSettlement
): Promise<void> {
  if (!supabase) return;
  const { data: sessionData } = await supabase.auth.getSession();
  if (!sessionData.session) return;

  await supabase.from('split_expenses').insert({
    household_id: settlement.groupId,
    paid_by: settlement.fromMemberId,
    counterparty_name: settlement.toMemberId,
    counterparty_initials: settlement.toMemberId.slice(0, 2).toUpperCase(),
    title: settlement.note ?? 'Group settlement',
    group_label: settlement.groupId,
    direction: 'you_are_owed',
    amount_cents: Math.round(settlement.amount * 100),
    occurred_on: settlement.dateIso,
    settled: true,
  });
}
