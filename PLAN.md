---
name: Subscription Monster
overview: "Build Subscription Monster — a clean subscription tracking web app matching your reference UI: Calendar + List views, selected-month scheduled spend, monthly-equivalent estimates, category/account filters, and estimated posted vs upcoming charges — powered by Next.js and Supabase with email magic-link auth, manual entry, and CAD currency."
todos:
- id: scaffold
  content: Create subscription-monster Next.js + Tailwind + shadcn/ui project with Supabase client setup
  status: completed
- id: database
  content: "Write Supabase migration: categories, accounts, subscriptions, profiles + RLS"
  status: completed
- id: auth
  content: Implement magic-link login, auth callback, and route middleware
  status: completed
- id: crud
  content: Build subscription add/edit/delete form with category and account pickers
  status: completed
- id: calendar
  content: Implement calendar view with pills, daily totals, and billing date logic
  status: completed
- id: sidebar
  content: "Build sidebar: scheduled-charge summary, monthly-equivalent estimate, estimated posted/upcoming breakdown, and filter panels"
  status: completed
- id: list-view
  content: Implement list view with sortable subscription table
  status: completed
- id: testing
  content: Add billing-math, RLS, authentication, and critical-flow tests
  status: completed
- id: polish-deploy
  content: Responsive polish, empty states, Vercel deploy config
  status: completed
isProject: false
---

# Subscription Monster Plan

## What You Asked For

A simple, straightforward subscription tracker with cloud sync, matching the reference layout:

- **Header:** "Subscription Monster" title + Calendar / List toggle
- **Main area:** Monthly calendar with colored subscription pills (icon, name, amount) on billing dates; daily totals in cell corners
- **Sidebar:** Selected-month scheduled spend, estimated posted vs upcoming breakdown, average monthly cost, category filters, account filters

**Confirmed choices:**

- Web app with login + cloud sync
- Manual entry only (no bank sync in v1)
- Next.js + Supabase
- Email magic-link auth
- Monthly and annual billing (annual charges occur in their renewal month and are divided by 12 only for the separate average-monthly estimate)
- **CAD currency** (Canadian dollars, formatted with `en-CA` locale)
- **Project name:** Subscription Monster

---

## Architecture

```mermaid
flowchart LR
  subgraph client [Next.js App]
    UI[Calendar and List Views]
    Forms[Add/Edit Subscription]
  end
  subgraph supabase [Supabase]
    Auth[Magic Link Auth]
    DB[(Postgres + RLS)]
  end
  UI --> Auth
  Forms --> DB
  UI --> DB
```



**Stack:**

- [Next.js App Router](https://nextjs.org/docs/app) + TypeScript
- [Supabase](https://supabase.com/) — Auth (magic link), Postgres, Row Level Security
- [Tailwind CSS](https://tailwindcss.com/) + [shadcn/ui](https://ui.shadcn.com/) — clean, rounded, minimal UI like the reference
- Deploy to [Vercel](https://vercel.com/) (frontend) + Supabase hosted project (backend)

Project location: `C:\Users\User\Documents\subscription-monster`.

---

## Data Model

Four core tables, all scoped per user via Supabase RLS:


| Table | Key fields |
| --- | --- |
| `categories` | `name`, `color` (hex), `user_id`, timestamps — seeded with defaults on first login |
| `accounts` | `name`, `user_id`, timestamps — e.g. "Primary Account" |
| `subscriptions` | `name`, `amount_cents`, `currency` (`CAD` default), `billing_cycle` (`monthly` or `annual`), `billing_day` (1–31), `billing_month` (1–12 for annual), `starts_on`, `ends_on` (optional), `category_id`, `account_id`, `website_url` (optional), `icon_url` (optional), `is_active`, `user_id`, timestamps |
| `profiles` | `user_id`, `display_name` (optional), `timezone` (IANA identifier), timestamps |


**No separate "charges" table for v1.** Charge status is inferred from each calculated billing date, so the UI must label it **Estimated posted**, not confirmed posted:

- **Estimated posted:** billing date is on or before today
- **Upcoming:** billing date is after today
- **Annual subscriptions:** appear only in their `billing_month`
- **Lifecycle:** occurrences are generated only from `starts_on` through `ends_on`; an active subscription with no `ends_on` continues indefinitely
- **Timezone:** determine “today” using the user's saved IANA timezone, initially detected from the browser with UTC as the fallback

Database rules:

- Check `amount_cents >= 0`, `billing_day BETWEEN 1 AND 31`, valid billing cycles, and `currency = 'CAD'`
- Require `billing_month` for annual subscriptions and leave it null for monthly subscriptions
- Make category and account names unique per user, using case-insensitive comparison where practical
- Index user-scoped query fields such as `user_id`, `is_active`, `category_id`, and `account_id`
- Define foreign-key deletion behavior: referenced categories/accounts cannot be deleted until subscriptions are reassigned or archived
- Populate `user_id` from the authenticated session; never trust an arbitrary client-supplied user ID

---

## Core Screens & Flows

### 1. Auth

- `/login` — email input, "Send magic link" button
- `/auth/callback` — exchange the email-link auth code for a session, then redirect to `/subscriptions`
- Protected routes: middleware checks session, redirects unauthenticated users to `/login`

### 2. Main Dashboard — `/subscriptions`

Layout mirrors the reference (two-column on desktop, stacked on mobile):

```
┌─────────────────────────────────────┬──────────────┐
│  Subscriptions    [Calendar|List]   │  $734.34 CAD │
│                                     │  Est. / Up   │
│                                     │  ~$92.15/mo  │
│  ◀ July 2025 ▶                      │              │
│  ┌─────────────────────────────┐    │  Categories  │
│  │  Calendar grid with pills   │    │  ☑ Cloud ... │
│  └─────────────────────────────┘    │              │
│                                     │  Accounts    │
│                                     │  ☑ Mercury   │
└─────────────────────────────────────┴──────────────┘
```

**Calendar view:**

- Month navigation (prev/next)
- 7-column grid (Sun–Sat)
- Each subscription renders on its billing day only when the occurrence falls within its lifecycle; annual subscriptions also require a matching billing month
- Pill shows: favicon/initials, truncated name, formatted amount
- Pill background = category color (pastel tint)
- Cell top-right: daily scheduled total (green if all estimated posted, blue if any upcoming)

**List view:**

- Flat table: Name, Amount, Cycle, Next charge date, Category, Account, Status
- Sort by next charge date by default
- Same sidebar filters apply

**Sidebar filters:**

- Category checkboxes with color swatch + `~$X/mo` estimate in CAD (sum of current subscriptions in category, annual normalized)
- Account checkboxes with same monthly estimate
- Filters are client-side state; unchecked items are hidden from calendar/list and excluded from both summary metrics
- Include “Select all” and “Reset filters” controls; optionally persist filters locally after v1

**Sidebar metrics:**

- **Scheduled this month:** sum the full amount of occurrences in the selected month; this is the headline and matches the calendar
- **Estimated posted / Upcoming:** split that same selected-month scheduled total by comparing occurrence dates with today
- **Average monthly cost:** sum monthly subscription amounts plus annual amounts divided by 12; present this as a separate secondary estimate
- Keep full precision while aggregating annual monthly equivalents and round once for CAD display

### 3. Add / Edit Subscription

- Modal or slide-over form triggered by "+ Add subscription" button
- Fields: Name, Amount, Billing cycle (monthly/annual), Billing day (1–31), Billing month (annual only), Starts on, Ends on (optional), Category (dropdown + "New category"), Account (dropdown + "New account"), Website URL (optional)
- Edit/delete from pill click or list row action
- Icon: auto-fetch favicon from `website_url`; store the resolved `icon_url` when appropriate and fall back to a colored initial circle

---

## Key Implementation Files

```
subscription-monster/
├── app/
│   ├── layout.tsx              # Root layout, fonts, providers
│   ├── page.tsx                # Redirect → /subscriptions or /login
│   ├── login/page.tsx          # Magic link form
│   ├── auth/callback/route.ts  # Magic-link code exchange
│   └── subscriptions/
│       └── page.tsx            # Main dashboard (server component shell)
├── components/
│   ├── calendar-view.tsx       # Month grid + pills
│   ├── list-view.tsx           # Subscription table
│   ├── sidebar-summary.tsx     # Scheduled, estimated status, and average totals
│   ├── filter-panel.tsx        # Category + account toggles
│   ├── subscription-pill.tsx   # Single calendar pill
│   ├── subscription-form.tsx   # Add/edit modal
│   └── view-toggle.tsx         # Calendar | List switch
├── lib/
│   ├── supabase/               # Client + server helpers
│   ├── subscriptions.ts        # Query helpers, charge date math
│   └── format.ts               # CAD currency (en-CA) + date formatting
├── supabase/
│   └── migrations/001_initial.sql  # Tables + RLS policies
├── tests/
│   ├── subscriptions.test.ts   # Billing dates, lifecycle, totals, rounding
│   └── rls.test.ts             # Cross-user isolation and policy coverage
└── src/proxy.ts                # Next.js 16 auth/session guard
```

---

## Billing & Totals Logic (central to correctness)

In [lib/subscriptions.ts](lib/subscriptions.ts):

- `getOccurrencesInMonth(sub, year, month)` — returns scheduled charge dates in the requested month after applying billing cycle, billing month, and lifecycle rules
- `monthlyEquivalent(sub)` — returns the monthly amount for monthly subscriptions or `amount / 12` for annual subscriptions without prematurely rounding
- `computeMonthSummary(subs, year, month, today)` — returns selected-month scheduled, estimated-posted, upcoming, and average-monthly totals
- `getNextChargeDate(sub, today)` — returns the next valid occurrence on or after today, or `null` after the subscription ends
- Clamp billing days beyond the requested month's length to its final day (for example, day 31 becomes February 28 or 29)
- Treat all occurrences in historical months as estimated posted and all occurrences in future months as upcoming; split the current month using the user's local date
- Aggregate integer charge amounts for scheduled totals; retain fractional cents only for monthly-equivalent calculations and round once when formatting

---

## Default Seed Data (on first login)

Auto-create defaults for new users in an idempotent transaction so repeated login or callback requests cannot create duplicates:

- **Categories:** Cloud Hosting, Entertainment Streaming, Marketing Tools, Software SaaS, Other — each with a preset pastel color from the reference
- **Accounts:** one default "Primary Account" (user can rename)
- **Sample subscriptions:** optional — skip by default; user starts fresh with manual entry

---

## Security & Deployment Requirements

- Enable RLS on every user-owned table and test select, insert, update, and delete isolation with two different users
- Derive ownership from the authenticated session in database policies and server-side operations
- Keep the Supabase service-role key server-only; browser code receives only the project URL and publishable/anonymous key
- Validate required environment variables at startup and include a documented `.env.example` without secrets
- Configure local and production magic-link redirect URLs in Supabase
- Make the default-data seed function idempotent and restrict its execution privileges
- Pin compatible Next.js and Supabase package versions and implement session refresh using the conventions for those versions

---

## Visual Design Notes (matching reference)

- Background: off-white / very light gray (`#FAFAFA`)
- Cards/sidebar: white, subtle border, `rounded-xl`
- Typography: clean sans-serif (Inter or Geist)
- Pills: `rounded-md`, pastel category tints, small service icon left
- Estimated-posted charges: green text (`#16A34A`); upcoming: blue (`#2563EB`)
- Generous whitespace; no clutter — every element earns its place

---

## Out of Scope for v1

- Bank/card sync (Plaid)
- CSV import
- Multi-currency (CAD-only for v1)
- Notifications / email reminders
- Shared household accounts
- Mobile native app
- Confirmed payment history, refunds, failed charges, and reconciliation (requires a future `charges` table)

These can be added later without restructuring the core data model.

---

## Implementation Order

1. **Scaffold** — Next.js project, Tailwind, shadcn/ui, Supabase client, env vars
2. **Database** — migration with constraints, indexes, lifecycle fields, RLS policies, and idempotent default-data seeding
3. **Auth** — magic link login flow + middleware
4. **CRUD** — subscription form with annual renewal and lifecycle fields, plus category/account management
5. **Calendar view** — month grid, pills, daily scheduled totals, and billing date math
6. **Sidebar** — scheduled-month summary, estimated posted/upcoming split, average monthly cost, and filter panels
7. **List view** — table with same data + filters
8. **Testing** — billing edge cases, lifecycle behavior, totals, RLS isolation, auth redirects, and critical CRUD flows
9. **Polish** — responsive layout, accessibility, validation/error states, loading/empty states, and favicon fallback
10. **Deploy** — environment validation, redirect allowlists, Vercel configuration, and Supabase production project

---

## What You'll Need to Provide

Before implementation starts:

1. A **Supabase project** (free tier is fine) — we'll wire up the project URL and browser-safe publishable/anonymous key
2. The production app URL when available, so the magic-link redirect allowlist can be configured

**Confirmed:**

- Currency: **CAD** (Canadian dollars throughout — amounts stored in cents, displayed via `Intl.NumberFormat('en-CA', { style: 'currency', currency: 'CAD' })`)
- Project name: **Subscription Monster** (`~/Projects/subscription-monster`)
- Timezone behavior: detect the user's IANA timezone in the browser, save it to their profile, and fall back to UTC

Estimated build: one focused session can produce a functional prototype; allow additional time for RLS verification, authentication edge cases, automated tests, responsive/accessibility polish, and production deployment validation.
