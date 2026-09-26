# Subscription Monster

A CAD-first subscription tracker with calendar and list views, lifecycle tracking, renewal reviews, scheduled-charge summaries, category/account filters, and persistent Supabase authentication.

## Local setup

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env.local` and add the public URL and publishable/anonymous key from your Supabase project.
3. Apply the SQL files in `supabase/migrations` in numeric order through the Supabase SQL editor or CLI.
4. Add `http://localhost:3000/auth/callback` to the Supabase Auth redirect allowlist. Keep the Supabase Email provider enabled for password sign-in, account confirmation, and optional magic links.
5. Start the app with `npm run dev`.

Without environment values, the app starts in a fully interactive in-memory demo mode. Demo edits reset on refresh.

## Commands

- `npm run dev` — local development
- `npm run build` — production build
- `npm run lint` — lint the project
- `npm test` — billing logic tests

The Supabase policy contract is covered by `supabase/tests/rls.test.sql`; run it against a local Supabase stack after applying the migration.

Subscription prices are stored in CAD cents and always represent the final tax-inclusive amount expected at renewal.

Renewal reviews appear for trial conversions and annual renewals. Routine monthly charges remain informational so the review queue only contains decisions that need attention.

The Needs attention page also holds cancellation plans for any active subscription. Planning keeps expected charges in the calendar; only confirmed cancellation stops future renewals. Add notice periods and provider billing links in the subscription editor.

Optional Monday email briefings and deadline alerts use Resend with a daily Vercel job. Apply migration 004 and follow [the reminder setup guide](docs/reminders.md) to activate delivery. Email preferences default off.

## Deploying

Deploy the repository to Vercel, add the two public Supabase environment values, and allow the production `/auth/callback` URL in Supabase Auth settings. Never expose the service-role key to the browser.
