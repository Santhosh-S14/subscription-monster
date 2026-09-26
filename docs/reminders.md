# Cancellation follow-through and email reminders

## Activate

1. Apply `supabase/migrations/004_cancellation_follow_through.sql` after migrations 001–003. This creates cancellation tasks and the server-only email outbox, adds notice periods/billing links, and fixes the old Plan cancellation action.
2. Deploy this version. The in-app workflow works independently of email.
3. For email, create a Resend API key and verify a sending domain. Set `RESEND_API_KEY`, `REMINDER_FROM_EMAIL` (a verified sender), `SUPABASE_SERVICE_ROLE_KEY`, `APP_URL` (your HTTPS production origin), and a random `CRON_SECRET` in Vercel's production environment. Keep these server-only. The existing public Supabase URL is also required.
4. Redeploy and enable Weekly briefing and/or Deadline alerts under **Needs attention → Email reminders**. Both default off. Emails go only to the signed-in user's verified Supabase email address.

The daily Vercel job runs at 13:00 UTC (approximately 9am Eastern during daylight saving time, 8am otherwise). It uses each profile's timezone to choose the local date and Monday briefing. This is a daily reminder service, not an exact-time alarm. Preferences save the browser timezone.

## Behavior

- A cancellation plan is an open task. It does not change billing dates, lifecycle, or expected charges.
- The user cancels on the provider's site and then confirms in the tracker. Confirmation atomically closes the task and stops future renewals; the optional access-end date is retained. Unknown access end is not fabricated.
- Keep subscription removes the plan without changing the subscription. An annual/trial review can then be decided separately.
- Cancellation deadlines default to the next renewal/trial end minus the configured notice days. The task deadline can be edited; existing task deadlines do not silently move if the renewal schedule changes.
- Monday briefings group all scheduled charges in the next seven days and open decisions. Individual alerts concern trial/annual decisions and pending cancellations at 7 days, 1 day, and the deadline. Overdue pending items receive weekly follow-ups. Kept/snoozed/confirmed items are excluded as appropriate.
- A renewal that passes without a review advances to its next expected occurrence; the tracker does not assert whether it was actually paid. Pending cancellation tasks stay open across renewals.
- Notifications do not monitor email receipts or provider accounts. Prices and schedules remain manually maintained.

## Existing plans

The former workflow changed a planned cancellation directly to `ending`. Migration 004 reopens only records matching that exact generated state (a `cancel_planned` review, matching access/end dates, and no recorded `cancelled_on`). These appear as pending cancellations and expected charges resume until the user confirms. Manually edited or already-confirmed states are preserved. Review these recovered tasks after deployment.

## Delivery and diagnostics

`GET /api/cron/reminders` requires `Authorization: Bearer <CRON_SECRET>` and fails closed when configuration is missing. It returns `sent`, `skipped`, and `failed` counts; a failure yields HTTP 502. Vercel Cron does not promise automatic retries: inspect failed invocations and retry the authenticated endpoint the same day if needed.

The outbox is unique per user/local date. Its payload is frozen before sending, and retries reuse the same Resend idempotency key. Concurrent invocations cannot generate different emails for the same user/day. Sent rows are skipped. Pending deliveries older than 23 hours are not resent because the provider's deduplication expires at 24 hours. Check stale `pending` rows in `reminder_deliveries` and the Resend dashboard before taking manual action. Historical missed emails are not sent in a burst on the next run.

Before sending a pending email, preferences and current reminder content are checked again. Turning a relevant preference off or changing the underlying cancellation/renewal information suppresses that queued snapshot. Very recent edits during an in-flight send may not be reflected. Plain text avoids rendering user-supplied subscription names as HTML. The payload contains personal subscription information and is accessible only to the service role.

Run `npm test`, `npm run lint`, and `npm run build`. The test suite includes an in-memory Postgres (PGlite) migration/RLS suite with a minimal Supabase auth contract, plus mocked delivery tests; it sends no emails. Run `supabase test db` against a local Supabase stack for the full platform policy tests; do not run those rollback-based fixtures against production.

References: [Resend idempotency](https://resend.com/docs/dashboard/emails/idempotency-keys), [Vercel cron security and operation](https://vercel.com/docs/cron-jobs/manage-cron-jobs).
