begin;

create extension if not exists pgtap with schema extensions;
select plan(23);

insert into auth.users (
  id,
  instance_id,
  aud,
  role,
  email,
  encrypted_password,
  email_confirmed_at,
  raw_app_meta_data,
  raw_user_meta_data,
  created_at,
  updated_at
)
values
  (
    '11111111-1111-1111-1111-111111111111',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'monster-one@example.test',
    'test',
    now(),
    '{}',
    '{}',
    now(),
    now()
  ),
  (
    '22222222-2222-2222-2222-222222222222',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'monster-two@example.test',
    'test',
    now(),
    '{}',
    '{}',
    now(),
    now()
  );

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select is(
  (select count(*) from public.profiles),
  1::bigint,
  'a user can only see their own profile'
);

select is(
  (select count(*) from public.categories),
  5::bigint,
  'a user can only see their own seeded categories'
);

select is(
  (select count(*) from public.accounts),
  1::bigint,
  'a user can only see their own seeded account'
);

select lives_ok(
  $$insert into public.categories (name, color) values ('Testing', '#123456')$$,
  'a user can insert an owned category'
);

select throws_ok(
  $$insert into public.categories (user_id, name, color)
    values ('22222222-2222-2222-2222-222222222222', 'Not mine', '#123456')$$,
  '42501',
  null,
  'a user cannot insert a category owned by another user'
);

select lives_ok(
  $$insert into public.subscriptions (
      id, name, amount_cents, billing_cycle, billing_day, billing_month,
      renewal_interval_months, next_renewal_on, lifecycle_status,
      starts_on, category_id, account_id
    ) values (
      'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Quarterly test', 2500,
      'custom', 15, null, 3, '2026-09-15', 'active', '2026-01-15',
      (select id from public.categories limit 1),
      (select id from public.accounts limit 1)
    )$$,
  'a user can insert an owned custom-schedule subscription'
);

select lives_ok(
  $$insert into public.renewal_reviews (
      subscription_id, kind, scheduled_for, status, resolved_at
    ) values (
      'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'annual_renewal',
      '2026-09-15', 'kept', now()
    )$$,
  'a user can record a review for their own subscription'
);

set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';

select is(
  (select count(*) from public.categories where name = 'Testing'),
  0::bigint,
  'another user cannot read the first user category'
);

select is(
  (select count(*) from public.accounts),
  1::bigint,
  'switching users exposes only the second user account'
);

select is(
  (select count(*) from public.renewal_reviews),
  0::bigint,
  'another user cannot read renewal reviews owned by the first user'
);

select throws_ok(
  $$insert into public.renewal_reviews (
      subscription_id, kind, scheduled_for, status, resolved_at
    ) values (
      'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'annual_renewal',
      '2026-12-15', 'kept', now()
    )$$,
  '42501',
  null,
  'a user cannot review another user subscription'
);

select throws_ok(
  $$select public.manage_cancellation('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'plan', current_date)$$,
  '42501', null, 'cannot plan another user subscription cancellation'
);
select throws_ok(
  $$select * from public.reminder_deliveries$$,
  '42501', null, 'email outbox is inaccessible to authenticated clients'
);

set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select lives_ok(
  $$select public.manage_cancellation('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'plan', current_date)$$,
  'owner can plan cancellation'
);
select is((select lifecycle_status from public.subscriptions where id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'), 'active', 'planning does not stop charges');
select is((select count(*) from public.cancellation_tasks where status = 'pending'), 1::bigint, 'plan persists as one pending task');
select lives_ok(
  $$select public.manage_cancellation('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'dismiss')$$,
  'owner can keep the subscription'
);
select is((select lifecycle_status from public.subscriptions where id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'), 'active', 'dismissing leaves subscription active');
select lives_ok(
  $$select public.manage_cancellation('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'plan', current_date)$$,
  'can plan again without creating duplicate tasks'
);
select lives_ok(
  $$select public.manage_cancellation('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'confirm')$$,
  'owner can confirm provider cancellation with unknown access end'
);
select is((select lifecycle_status from public.subscriptions where id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'), 'cancelled', 'confirmed cancellation stops renewals');
select is((select status from public.cancellation_tasks limit 1), 'confirmed', 'confirmation completes task atomically');
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
select is((select count(*) from public.cancellation_tasks), 0::bigint, 'another user cannot read cancellation tasks');

select * from finish();
rollback;
