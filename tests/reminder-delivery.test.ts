import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mock = vi.hoisted(() => ({
  tables: {} as Record<string, Record<string, unknown>[]>,
  config: true,
  verified: true,
  client: vi.fn(),
}));
vi.mock("@supabase/supabase-js", () => ({ createClient: mock.client }));
vi.mock("../src/lib/reminder-config", () => ({
  reminderConfig: () =>
    mock.config
      ? {
          apiKey: "test-key",
          from: "tracker@example.test",
          serviceKey: "test-service",
          supabaseUrl: "https://db.example.test",
          appUrl: "https://app.example.test",
        }
      : null,
}));
import { GET } from "../src/app/api/cron/reminders/route";

function query(table: string) {
  const filters: [string, unknown][] = [];
  let op = "read";
  let values: Record<string, unknown> = {};
  let optedInOnly = false;
  const run = async (single = false) => {
    let rows = mock.tables[table].filter((row) =>
      filters.every(([key, value]) => row[key] === value),
    );
    if (optedInOnly)
      rows = rows.filter(
        (row) => row.weekly_email_enabled || row.deadline_email_enabled,
      );
    if (op === "insert") {
      const duplicate = mock.tables[table].some(
        (row) =>
          row.user_id === values.user_id &&
          row.delivery_on === values.delivery_on,
      );
      if (duplicate) return { data: null, error: { code: "23505" } };
      const row = {
        ...values,
        id: "delivery-1",
        status: "pending",
        created_at: new Date().toISOString(),
      };
      mock.tables[table].push(row);
      rows = [row];
    }
    if (op === "update") for (const row of rows) Object.assign(row, values);
    return { data: single ? (rows[0] ?? null) : rows, error: null };
  };
  const builder = {
    select: () => builder,
    eq: (key: string, value: unknown) => {
      filters.push([key, value]);
      return builder;
    },
    or: () => {
      optedInOnly = true;
      return builder;
    },
    order: () => builder,
    range: () => builder,
    insert: (value: Record<string, unknown>) => {
      op = "insert";
      values = value;
      return builder;
    },
    update: (value: Record<string, unknown>) => {
      op = "update";
      values = value;
      return builder;
    },
    single: () => run(true),
    maybeSingle: () => run(true),
    then: (resolve: (value: unknown) => unknown) => run().then(resolve),
  };
  return builder;
}

const request = () =>
  new Request("https://app.example.test/api/cron/reminders", {
    headers: { authorization: "Bearer test-secret" },
  });
const send = vi.fn();
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-09-29T13:00:00Z"));
  vi.stubEnv("CRON_SECRET", "test-secret");
  vi.stubGlobal("fetch", send);
  send.mockReset().mockResolvedValue({ ok: true });
  mock.config = true;
  mock.verified = true;
  mock.client.mockClear();
  mock.tables = {
    profiles: [
      {
        user_id: "one",
        timezone: "America/New_York",
        weekly_email_enabled: false,
        deadline_email_enabled: true,
      },
    ],
    subscriptions: [
      {
        user_id: "one",
        id: "sub",
        name: "Spotify",
        amount_cents: 1599,
        lifecycle_status: "active",
        is_active: true,
        next_renewal_on: "2026-09-30",
        billing_day: 30,
        renewal_interval_months: 1,
        starts_on: "2026-01-01",
      },
    ],
    renewal_reviews: [],
    cancellation_tasks: [
      {
        user_id: "one",
        id: "task",
        subscription_id: "sub",
        status: "pending",
        deadline: "2026-09-30",
      },
    ],
    reminder_deliveries: [],
  };
  mock.client.mockReturnValue({
    from: query,
    auth: {
      admin: {
        getUserById: async () => ({
          data: {
            user: {
              email: "owner@example.test",
              email_confirmed_at: mock.verified ? "2026-01-01" : null,
            },
          },
          error: null,
        }),
      },
    },
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("reminder delivery boundary", () => {
  it("rejects unauthenticated cron requests before loading any data", async () => {
    expect(
      (await GET(new Request("https://app.example.test/api/cron/reminders")))
        .status,
    ).toBe(401);
    expect(mock.client).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
  });
  it("fails closed when email configuration is missing", async () => {
    mock.config = false;
    expect((await GET(request())).status).toBe(503);
    expect(send).not.toHaveBeenCalled();
  });
  it("sends to the verified account once and skips repeated cron invocations", async () => {
    expect(await (await GET(request())).json()).toMatchObject({ sent: 1 });
    expect(await (await GET(request())).json()).toMatchObject({ skipped: 1 });
    expect(send).toHaveBeenCalledTimes(1);
    const [, options] = send.mock.calls[0];
    expect(JSON.parse(options.body).to).toEqual(["owner@example.test"]);
    expect(options.headers["Idempotency-Key"]).toBe(
      "subscription-reminder/delivery-1",
    );
  });
  it("retries a failed provider call with an identical payload and key", async () => {
    send.mockResolvedValueOnce({ ok: false });
    expect((await GET(request())).status).toBe(502);
    expect((await GET(request())).status).toBe(200);
    expect(send.mock.calls[0][1].body).toEqual(send.mock.calls[1][1].body);
    expect(send.mock.calls[0][1].headers).toEqual(
      send.mock.calls[1][1].headers,
    );
    expect(mock.tables.reminder_deliveries).toHaveLength(1);
  });
  it("does not retry a stale cancellation email after confirmation", async () => {
    send.mockResolvedValueOnce({ ok: false });
    await GET(request());
    mock.tables.cancellation_tasks[0].status = "confirmed";
    await GET(request());
    expect(send).toHaveBeenCalledTimes(1);
  });
  it("does not send to an unverified or opted-out account", async () => {
    mock.verified = false;
    await GET(request());
    mock.verified = true;
    mock.tables.profiles[0].deadline_email_enabled = false;
    await GET(request());
    expect(send).not.toHaveBeenCalled();
  });
  it("does not retry a payload outside the provider deduplication window", async () => {
    send.mockResolvedValueOnce({ ok: false });
    await GET(request());
    mock.tables.reminder_deliveries[0].created_at = "2026-09-28T13:00:00Z";
    expect((await GET(request())).status).toBe(502);
    expect(send).toHaveBeenCalledTimes(1);
  });
});
