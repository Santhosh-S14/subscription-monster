alter table public.subscriptions
  drop constraint subscriptions_billing_cycle_check,
  drop constraint subscriptions_billing_month_check,
  add constraint subscriptions_billing_cycle_check check (
    billing_cycle in ('monthly', 'annual', 'custom')
  ),
  add constraint subscriptions_billing_month_check check (
    (billing_cycle in ('monthly', 'custom') and billing_month is null)
    or (billing_cycle = 'annual' and billing_month between 1 and 12)
  );

create table public.renewal_reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  subscription_id uuid not null references public.subscriptions(id) on delete cascade,
  kind text not null check (kind in ('annual_renewal', 'trial_end')),
  scheduled_for date not null,
  status text not null check (status in ('kept', 'cancel_planned', 'snoozed')),
  snoozed_until date,
  resolved_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint renewal_reviews_snooze_check check (
    (status = 'snoozed' and snoozed_until is not null and resolved_at is null)
    or (status <> 'snoozed' and snoozed_until is null and resolved_at is not null)
  ),
  unique (user_id, subscription_id, kind, scheduled_for)
);

create index renewal_reviews_user_scheduled_idx
  on public.renewal_reviews (user_id, scheduled_for);
create index renewal_reviews_subscription_idx
  on public.renewal_reviews (subscription_id);

create trigger renewal_reviews_set_updated_at
before update on public.renewal_reviews
for each row execute function public.set_updated_at();

alter table public.renewal_reviews enable row level security;

create policy "renewal_reviews_select_own" on public.renewal_reviews
for select using ((select auth.uid()) = user_id);

create policy "renewal_reviews_insert_own" on public.renewal_reviews
for insert with check (
  (select auth.uid()) = user_id
  and exists (
    select 1 from public.subscriptions
    where subscriptions.id = subscription_id
      and subscriptions.user_id = (select auth.uid())
  )
);

create policy "renewal_reviews_update_own" on public.renewal_reviews
for update using ((select auth.uid()) = user_id)
with check (
  (select auth.uid()) = user_id
  and exists (
    select 1 from public.subscriptions
    where subscriptions.id = subscription_id
      and subscriptions.user_id = (select auth.uid())
  )
);

create policy "renewal_reviews_delete_own" on public.renewal_reviews
for delete using ((select auth.uid()) = user_id);

create or replace function public.record_renewal_review(
  p_subscription_id uuid,
  p_kind text,
  p_scheduled_for date,
  p_status text,
  p_snoozed_until date default null
) returns public.renewal_reviews
language plpgsql
set search_path = ''
as $$
declare
  saved_review public.renewal_reviews;
begin
  if p_kind not in ('annual_renewal', 'trial_end') then
    raise exception 'Unsupported renewal review kind';
  end if;
  if p_status not in ('kept', 'cancel_planned', 'snoozed') then
    raise exception 'Unsupported renewal review status';
  end if;
  if p_status = 'snoozed' and (p_snoozed_until is null or p_snoozed_until <= current_date) then
    raise exception 'Snooze date must be in the future';
  end if;

  insert into public.renewal_reviews (
    user_id,
    subscription_id,
    kind,
    scheduled_for,
    status,
    snoozed_until,
    resolved_at
  ) values (
    auth.uid(),
    p_subscription_id,
    p_kind,
    p_scheduled_for,
    p_status,
    case when p_status = 'snoozed' then p_snoozed_until else null end,
    case when p_status = 'snoozed' then null else timezone('utc', now()) end
  )
  on conflict (user_id, subscription_id, kind, scheduled_for)
  do update set
    status = excluded.status,
    snoozed_until = excluded.snoozed_until,
    resolved_at = excluded.resolved_at
  returning * into saved_review;

  if p_status = 'kept' and p_kind = 'trial_end' then
    update public.subscriptions
    set lifecycle_status = 'active', trial_ends_on = null
    where id = p_subscription_id;
  elsif p_status = 'cancel_planned' then
    update public.subscriptions
    set
      lifecycle_status = 'ending',
      cancellation_requested_on = current_date,
      access_ends_on = p_scheduled_for,
      ends_on = p_scheduled_for,
      is_active = true
    where id = p_subscription_id;
  end if;

  return saved_review;
end;
$$;

revoke all on function public.record_renewal_review(uuid, text, date, text, date) from public;
revoke all on function public.record_renewal_review(uuid, text, date, text, date) from anon;
grant execute on function public.record_renewal_review(uuid, text, date, text, date) to authenticated;
