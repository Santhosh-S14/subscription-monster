import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const owner = "11111111-1111-1111-1111-111111111111";
const other = "22222222-2222-2222-2222-222222222222";
const db = new PGlite();
let legacy: string;
let manual: string;

async function createSubscription() {
  const result = await db.query<{
    id: string;
  }>(`insert into public.subscriptions
    (name, amount_cents, billing_cycle, billing_day, renewal_interval_months, next_renewal_on, starts_on, category_id, account_id)
    values ('Test monthly', 1599, 'monthly', 15, 1, '2027-01-15', '2026-01-01',
      (select id from public.categories limit 1), (select id from public.accounts limit 1)) returning id`);
  return result.rows[0].id;
}
async function login(user = owner) {
  await db.exec(
    `set role authenticated; set request.jwt.claim.sub = '${user}';`,
  );
}
async function action(
  id: string,
  kind: string,
  deadline: string | null = null,
  end: string | null = null,
) {
  return db.query<{
    result: {
      subscription: {
        lifecycle_status: string;
        ends_on: string | null;
        is_active: boolean;
      };
      task: {
        status: string;
        confirmed_on: string | null;
        access_ends_on: string | null;
      };
    };
  }>(
    "select public.manage_cancellation($1, $2, $3::date, $4::date) as result",
    [id, kind, deadline, end],
  );
}

beforeAll(async () => {
  // Minimal Supabase auth/role contract. Application SQL and RLS run unchanged.
  await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth; grant usage on schema auth to authenticated, service_role;
    create table auth.users (id uuid primary key, raw_user_meta_data jsonb default '{}');
    create function auth.uid() returns uuid language sql stable as
      $$select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid$$;
    alter default privileges in schema public grant all on tables to authenticated, service_role;
    grant usage on schema public to authenticated, service_role;`);
  for (const file of [
    "001_initial.sql",
    "002_subscription_lifecycle.sql",
    "003_renewal_reviews.sql",
  ]) {
    // gen_random_uuid is built into Postgres; PGlite doesn't bundle pgcrypto.
    const sql = readFileSync(
      resolve("supabase/migrations", file),
      "utf8",
    ).replace("create extension if not exists pgcrypto;", "");
    await db.exec(sql);
  }
  await db.exec(
    `insert into auth.users(id) values ('${owner}'), ('${other}');`,
  );
  await login();
  legacy = await createSubscription();
  manual = await createSubscription();
  for (const id of [legacy, manual])
    await db.query(
      "select public.record_renewal_review($1, 'annual_renewal', '2027-01-15', 'cancel_planned')",
      [id],
    );
  await db.query(
    "update public.subscriptions set access_ends_on = '2027-02-01' where id = $1",
    [manual],
  );
  await db.exec("reset role;");
  await db.exec(
    readFileSync(
      resolve("supabase/migrations/004_cancellation_follow_through.sql"),
      "utf8",
    ),
  );
}, 60000);

beforeEach(async () => {
  await db.exec("begin;");
  await login();
});
afterEach(async () => {
  await db.exec("rollback; reset role;");
});
afterAll(async () => {
  await db.close();
});

describe("cancellation database workflow", () => {
  it("recovers the exact legacy generated plan without changing manually edited states", async () => {
    const restored = await db.query<{
      lifecycle_status: string;
      ends_on: null;
    }>("select lifecycle_status, ends_on from subscriptions where id = $1", [
      legacy,
    ]);
    expect(restored.rows[0]).toEqual({
      lifecycle_status: "active",
      ends_on: null,
    });
    const preserved = await db.query<{ lifecycle_status: string }>(
      "select lifecycle_status from subscriptions where id = $1",
      [manual],
    );
    expect(preserved.rows[0].lifecycle_status).toBe("ending");
    expect(
      (
        await db.query(
          "select * from cancellation_tasks where subscription_id = $1",
          [legacy],
        )
      ).rows,
    ).toHaveLength(1);
  });
  it("planning and repeated planning do not change billing or create duplicate tasks", async () => {
    const id = await createSubscription();
    await action(id, "plan", "2026-12-30");
    const result = await action(id, "plan", "2027-01-01");
    expect(result.rows[0].result.subscription).toMatchObject({
      lifecycle_status: "active",
      ends_on: null,
      is_active: true,
    });
    expect(
      (
        await db.query(
          "select * from cancellation_tasks where subscription_id = $1",
          [id],
        )
      ).rows,
    ).toHaveLength(1);
  });
  it("the existing renewal-review RPC also creates a pending task without ending service", async () => {
    const id = await createSubscription();
    await db.query(
      "select public.record_renewal_review($1, 'annual_renewal', '2027-01-15', 'cancel_planned')",
      [id],
    );
    expect(
      (
        await db.query<{ lifecycle_status: string }>(
          "select lifecycle_status from subscriptions where id = $1",
          [id],
        )
      ).rows[0].lifecycle_status,
    ).toBe("active");
    expect(
      (
        await db.query<{ status: string }>(
          "select status from cancellation_tasks where subscription_id = $1",
          [id],
        )
      ).rows[0].status,
    ).toBe("pending");
  });
  it("confirmation atomically closes the task and retains future access", async () => {
    const id = await createSubscription();
    await action(id, "plan", "2030-01-01");
    const result = (await action(id, "confirm", null, "2030-01-15")).rows[0]
      .result;
    expect(result.subscription).toMatchObject({
      lifecycle_status: "ending",
      is_active: true,
    });
    expect(result.task).toMatchObject({
      status: "confirmed",
      access_ends_on: "2030-01-15",
    });
  });
  it("unknown access end remains null and confirmation stops renewals", async () => {
    const id = await createSubscription();
    await action(id, "plan", "2027-01-01");
    const result = (await action(id, "confirm")).rows[0].result;
    expect(result.subscription).toMatchObject({
      lifecycle_status: "cancelled",
      is_active: false,
    });
    expect(result.task.access_ends_on).toBeNull();
  });
  it("dismissal keeps the subscription and permits a new plan", async () => {
    const id = await createSubscription();
    await action(id, "plan", "2027-01-01");
    const result = (await action(id, "dismiss")).rows[0].result;
    expect(result.subscription.lifecycle_status).toBe("active");
    expect(result.task.status).toBe("dismissed");
    expect(
      (await action(id, "plan", "2027-02-01")).rows[0].result.task.status,
    ).toBe("pending");
  });
  it("does not allow confirming without a pending plan", async () => {
    await expect(action(await createSubscription(), "confirm")).rejects.toThrow(
      "No pending cancellation",
    );
  });
  it("rejects an access end before the subscription started", async () => {
    const id = await createSubscription();
    await action(id, "plan", "2027-01-01");
    await expect(action(id, "confirm", null, "2020-01-01")).rejects.toThrow(
      "Access end cannot precede",
    );
  });
  it("another user cannot read or act on a task", async () => {
    const id = await createSubscription();
    await action(id, "plan", "2027-01-01");
    await login(other);
    expect(
      (await db.query("select * from cancellation_tasks")).rows,
    ).toHaveLength(0);
    await expect(action(id, "confirm")).rejects.toThrow(
      "Subscription not found",
    );
  });
  it("blocks direct client task updates that bypass confirmation", async () => {
    await expect(
      db.exec("update cancellation_tasks set status = 'dismissed'"),
    ).rejects.toThrow("permission denied");
  });
  it("blocks client access to email payloads", async () => {
    await expect(db.exec("select * from reminder_deliveries")).rejects.toThrow(
      "permission denied",
    );
  });
  it("does not let a client truncate tasks across owners", async () => {
    await expect(db.exec("truncate cancellation_tasks")).rejects.toThrow(
      "permission denied",
    );
  });
  it("closes the task when cancellation is confirmed in the existing editor", async () => {
    const id = await createSubscription();
    await action(id, "plan", "2027-01-01");
    await db.query(
      "update subscriptions set lifecycle_status = 'cancelled', cancellation_requested_on = current_date, is_active = false where id = $1",
      [id],
    );
    expect(
      (
        await db.query<{ status: string }>(
          "select status from cancellation_tasks where subscription_id = $1",
          [id],
        )
      ).rows[0].status,
    ).toBe("confirmed");
  });
});
