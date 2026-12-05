-- Nestwise MVP Schema for Supabase (PostgreSQL + Row Level Security)
-- Supports multi-member households, CAD / INR currency preferences,
-- shared vs. private personal transaction visibility, budgets, savings goals, and split expenses.

create extension if not exists "pgcrypto";

-- 1. User profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  initials text not null,
  email text not null unique,
  preferred_currency text not null default 'CAD' check (preferred_currency in ('CAD', 'INR')),
  created_at timestamptz not null default now()
);

-- 2. Households (shared spaces)
create table if not exists public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  space_label text not null default 'Shared space',
  default_currency text not null default 'CAD' check (default_currency in ('CAD', 'INR')),
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now()
);

-- 3. Household memberships
create table if not exists public.household_members (
  household_id uuid not null references public.households(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  joined_at timestamptz not null default now(),
  primary key (household_id, user_id)
);

-- 4. Pending invitations
create table if not exists public.household_invitations (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  invited_email text not null,
  invited_by uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'revoked')),
  created_at timestamptz not null default now()
);

-- 5. Transactions (shared or private personal)
create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  payer_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  category text not null,
  kind text not null check (kind in ('income', 'expense')),
  visibility text not null default 'personal' check (visibility in ('shared', 'personal')),
  amount_cents bigint not null check (amount_cents >= 0),
  currency text not null default 'CAD' check (currency in ('CAD', 'INR')),
  occurred_on date not null,
  note text,
  created_at timestamptz not null default now()
);

-- 6. Category budgets
create table if not exists public.budgets (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  owner_id uuid references public.profiles(id) on delete cascade,
  scope text not null default 'household' check (scope in ('household', 'personal')),
  category text not null,
  limit_cents bigint not null check (limit_cents >= 0),
  currency text not null default 'CAD' check (currency in ('CAD', 'INR')),
  month_key text not null, -- e.g. '2026-11'
  created_at timestamptz not null default now()
);

-- 7. Savings goals
create table if not exists public.savings_goals (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  scope text not null default 'household' check (scope in ('household', 'personal')),
  title text not null,
  target_cents bigint not null check (target_cents > 0),
  current_cents bigint not null default 0 check (current_cents >= 0),
  currency text not null default 'CAD' check (currency in ('CAD', 'INR')),
  due_label text not null,
  created_at timestamptz not null default now()
);

-- 8. Split expenses & balances
create table if not exists public.split_expenses (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  paid_by uuid not null references public.profiles(id) on delete cascade,
  counterparty_name text not null,
  counterparty_initials text not null,
  title text not null,
  group_label text not null,
  direction text not null check (direction in ('you_owe', 'you_are_owed')),
  amount_cents bigint not null check (amount_cents >= 0),
  currency text not null default 'CAD' check (currency in ('CAD', 'INR')),
  occurred_on date not null,
  settled boolean not null default false,
  created_at timestamptz not null default now()
);

-- Enable Row Level Security
alter table public.profiles enable row level security;
alter table public.households enable row level security;
alter table public.household_members enable row level security;
alter table public.household_invitations enable row level security;
alter table public.transactions enable row level security;
alter table public.budgets enable row level security;
alter table public.savings_goals enable row level security;
alter table public.split_expenses enable row level security;

-- Helper function: check membership in a household
create or replace function public.is_household_member(target_household_id uuid)
returns boolean
language sql
stable
security definer
as $$
  select exists (
    select 1
    from public.household_members hm
    where hm.household_id = target_household_id
      and hm.user_id = auth.uid()
  );
$$;

-- Profiles: users can view profiles of members in their households
create policy "Read own and co-member profiles"
  on public.profiles for select
  using (
    id = auth.uid()
    or exists (
      select 1
      from public.household_members me
      join public.household_members other on me.household_id = other.household_id
      where me.user_id = auth.uid() and other.user_id = profiles.id
    )
  );

create policy "Update own profile"
  on public.profiles for update
  using (id = auth.uid());

-- Households: members can read their households
create policy "Read member households"
  on public.households for select
  using (public.is_household_member(id));

-- Household members: members can read roster
create policy "Read household members"
  on public.household_members for select
  using (public.is_household_member(household_id));

-- Invitations: household members can view and create invites
create policy "Read household invitations"
  on public.household_invitations for select
  using (public.is_household_member(household_id));

create policy "Create household invitations"
  on public.household_invitations for insert
  with check (public.is_household_member(household_id) and invited_by = auth.uid());

-- TRANSACTIONS PRIVACY POLICY:
-- Personal transactions stay strictly private to their owner (payer_id = auth.uid()).
-- Shared transactions are visible to all members of that household.
create policy "Read own personal or household shared transactions"
  on public.transactions for select
  using (
    payer_id = auth.uid()
    or (visibility = 'shared' and public.is_household_member(household_id))
  );

create policy "Insert own transactions"
  on public.transactions for insert
  with check (
    payer_id = auth.uid()
    and public.is_household_member(household_id)
  );

create policy "Update own transactions"
  on public.transactions for update
  using (payer_id = auth.uid())
  with check (payer_id = auth.uid());

create policy "Delete own transactions"
  on public.transactions for delete
  using (payer_id = auth.uid());

-- Budgets
create policy "Read household or own personal budgets"
  on public.budgets for select
  using (
    (scope = 'household' and public.is_household_member(household_id))
    or (scope = 'personal' and owner_id = auth.uid())
  );

create policy "Manage household or own budgets"
  on public.budgets for all
  using (
    (scope = 'household' and public.is_household_member(household_id))
    or (scope = 'personal' and owner_id = auth.uid())
  );

-- Savings goals
create policy "Read household or own savings goals"
  on public.savings_goals for select
  using (
    (scope = 'household' and public.is_household_member(household_id))
    or (scope = 'personal' and owner_id = auth.uid())
  );

create policy "Manage household or own savings goals"
  on public.savings_goals for all
  using (
    (scope = 'household' and public.is_household_member(household_id))
    or (scope = 'personal' and owner_id = auth.uid())
  );

-- Split expenses
create policy "Read household split expenses"
  on public.split_expenses for select
  using (public.is_household_member(household_id));

create policy "Manage household split expenses"
  on public.split_expenses for all
  using (public.is_household_member(household_id));
