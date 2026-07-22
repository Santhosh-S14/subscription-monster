create extension if not exists pgcrypto;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  timezone text not null default 'UTC',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 80),
  color text not null check (color ~ '^#[0-9A-Fa-f]{6}$'),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create unique index categories_user_name_unique
  on public.categories (user_id, lower(name));
create index categories_user_id_idx on public.categories (user_id);

create table public.accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 80),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create unique index accounts_user_name_unique
  on public.accounts (user_id, lower(name));
create index accounts_user_id_idx on public.accounts (user_id);

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 120),
  amount_cents integer not null check (amount_cents >= 0),
  currency char(3) not null default 'CAD' check (currency = 'CAD'),
  billing_cycle text not null check (billing_cycle in ('monthly', 'annual')),
  billing_day smallint not null check (billing_day between 1 and 31),
  billing_month smallint,
  starts_on date not null default current_date,
  ends_on date,
  category_id uuid not null references public.categories(id) on delete restrict,
  account_id uuid not null references public.accounts(id) on delete restrict,
  website_url text,
  icon_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint subscriptions_billing_month_check check (
    (billing_cycle = 'monthly' and billing_month is null)
    or (billing_cycle = 'annual' and billing_month between 1 and 12)
  ),
  constraint subscriptions_date_range_check check (
    ends_on is null or ends_on >= starts_on
  )
);

create index subscriptions_user_id_idx on public.subscriptions (user_id);
create index subscriptions_user_active_idx on public.subscriptions (user_id, is_active);
create index subscriptions_category_idx on public.subscriptions (user_id, category_id);
create index subscriptions_account_idx on public.subscriptions (user_id, account_id);

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

create trigger categories_set_updated_at
before update on public.categories
for each row execute function public.set_updated_at();

create trigger accounts_set_updated_at
before update on public.accounts
for each row execute function public.set_updated_at();

create trigger subscriptions_set_updated_at
before update on public.subscriptions
for each row execute function public.set_updated_at();

alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.accounts enable row level security;
alter table public.subscriptions enable row level security;

create policy "profiles_select_own" on public.profiles
for select using ((select auth.uid()) = user_id);
create policy "profiles_insert_own" on public.profiles
for insert with check ((select auth.uid()) = user_id);
create policy "profiles_update_own" on public.profiles
for update using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

create policy "categories_select_own" on public.categories
for select using ((select auth.uid()) = user_id);
create policy "categories_insert_own" on public.categories
for insert with check ((select auth.uid()) = user_id);
create policy "categories_update_own" on public.categories
for update using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);
create policy "categories_delete_own" on public.categories
for delete using ((select auth.uid()) = user_id);

create policy "accounts_select_own" on public.accounts
for select using ((select auth.uid()) = user_id);
create policy "accounts_insert_own" on public.accounts
for insert with check ((select auth.uid()) = user_id);
create policy "accounts_update_own" on public.accounts
for update using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);
create policy "accounts_delete_own" on public.accounts
for delete using ((select auth.uid()) = user_id);

create policy "subscriptions_select_own" on public.subscriptions
for select using ((select auth.uid()) = user_id);
create policy "subscriptions_insert_own" on public.subscriptions
for insert with check (
  (select auth.uid()) = user_id
  and exists (
    select 1 from public.categories
    where categories.id = category_id and categories.user_id = (select auth.uid())
  )
  and exists (
    select 1 from public.accounts
    where accounts.id = account_id and accounts.user_id = (select auth.uid())
  )
);
create policy "subscriptions_update_own" on public.subscriptions
for update using ((select auth.uid()) = user_id)
with check (
  (select auth.uid()) = user_id
  and exists (
    select 1 from public.categories
    where categories.id = category_id and categories.user_id = (select auth.uid())
  )
  and exists (
    select 1 from public.accounts
    where accounts.id = account_id and accounts.user_id = (select auth.uid())
  )
);
create policy "subscriptions_delete_own" on public.subscriptions
for delete using ((select auth.uid()) = user_id);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (user_id, display_name)
  values (new.id, new.raw_user_meta_data ->> 'display_name')
  on conflict (user_id) do nothing;

  insert into public.categories (user_id, name, color)
  values
    (new.id, 'Cloud Hosting', '#73C7A2'),
    (new.id, 'Entertainment', '#FF9C92'),
    (new.id, 'Marketing Tools', '#C99BEA'),
    (new.id, 'Software', '#8B9BFF'),
    (new.id, 'Other', '#A6AEA8')
  on conflict do nothing;

  insert into public.accounts (user_id, name)
  values (new.id, 'Primary Account')
  on conflict do nothing;

  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

revoke all on function public.handle_new_user() from public;
revoke all on function public.handle_new_user() from anon;
revoke all on function public.handle_new_user() from authenticated;

insert into public.profiles (user_id)
select id from auth.users
on conflict (user_id) do nothing;

insert into public.categories (user_id, name, color)
select users.id, defaults.name, defaults.color
from auth.users as users
cross join (
  values
    ('Cloud Hosting', '#73C7A2'),
    ('Entertainment', '#FF9C92'),
    ('Marketing Tools', '#C99BEA'),
    ('Software', '#8B9BFF'),
    ('Other', '#A6AEA8')
) as defaults(name, color)
on conflict do nothing;

insert into public.accounts (user_id, name)
select id, 'Primary Account' from auth.users
on conflict do nothing;
