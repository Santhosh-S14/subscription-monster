alter table public.subscriptions
  add column renewal_interval_months smallint,
  add column next_renewal_on date,
  add column lifecycle_status text not null default 'active',
  add column trial_ends_on date,
  add column cancellation_requested_on date,
  add column access_ends_on date,
  add column cancelled_on date,
  add column review_before_renewal boolean not null default false;

create or replace function public.legacy_next_renewal(
  cycle text,
  renewal_day integer,
  renewal_month integer
) returns date
language plpgsql
stable
set search_path = ''
as $$
declare
  candidate date;
  target_month integer;
begin
  target_month := case when cycle = 'annual' then renewal_month else extract(month from current_date)::integer end;
  candidate := make_date(
    extract(year from current_date)::integer,
    target_month,
    least(renewal_day, extract(day from (date_trunc('month', make_date(extract(year from current_date)::integer, target_month, 1)) + interval '1 month - 1 day'))::integer)
  );
  if candidate < current_date then
    candidate := candidate + case when cycle = 'annual' then interval '1 year' else interval '1 month' end;
  end if;
  return candidate;
end;
$$;

update public.subscriptions
set
  renewal_interval_months = case when billing_cycle = 'annual' then 12 else 1 end,
  next_renewal_on = public.legacy_next_renewal(billing_cycle, billing_day, billing_month),
  review_before_renewal = billing_cycle = 'annual';

drop function public.legacy_next_renewal(text, integer, integer);

alter table public.subscriptions
  alter column renewal_interval_months set not null,
  alter column next_renewal_on set not null,
  add constraint subscriptions_renewal_interval_check check (renewal_interval_months between 1 and 120),
  add constraint subscriptions_lifecycle_status_check check (
    lifecycle_status in ('trial', 'active', 'paused', 'ending', 'cancelled')
  ),
  add constraint subscriptions_trial_dates_check check (
    lifecycle_status <> 'trial' or trial_ends_on is not null
  ),
  add constraint subscriptions_cancellation_dates_check check (
    lifecycle_status not in ('ending', 'cancelled') or cancellation_requested_on is not null
  );

create index subscriptions_user_lifecycle_idx
  on public.subscriptions (user_id, lifecycle_status);
create index subscriptions_user_next_renewal_idx
  on public.subscriptions (user_id, next_renewal_on);
