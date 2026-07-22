begin;

create extension if not exists pgtap with schema extensions;
select plan(7);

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

select * from finish();
rollback;
