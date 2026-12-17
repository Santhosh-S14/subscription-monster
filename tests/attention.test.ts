import { describe, expect, it } from "vitest";
import {
  cancellationDeadline,
  getAttention,
  getWeekCharges,
  providerBillingUrl,
} from "../src/lib/attention";
import {
  buildReminder,
  dateInTimezone,
  isAlertDay,
} from "../src/lib/reminders";
import { getNextChargeDate, toDateOnlyString } from "../src/lib/subscriptions";
import type { CancellationTask, Subscription } from "../src/lib/types";

const subscription: Subscription = {
  id: "spotify",
  name: "Spotify",
  amount_cents: 1599,
  currency: "CAD",
  billing_cycle: "monthly",
  billing_day: 30,
  billing_month: null,
  renewal_interval_months: 1,
  next_renewal_on: "2026-09-30",
  lifecycle_status: "active",
  trial_ends_on: null,
  cancellation_requested_on: null,
  access_ends_on: null,
  cancelled_on: null,
  review_before_renewal: false,
  starts_on: "2026-01-01",
  ends_on: null,
  category_id: "entertainment",
  account_id: "primary",
  website_url: "https://example.com",
  icon_url: null,
  is_active: true,
};
const task: CancellationTask = {
  id: "task",
  subscription_id: subscription.id,
  status: "pending",
  deadline: "2026-09-29",
  confirmed_on: null,
  access_ends_on: null,
};
const enabled = { weekly_email_enabled: true, deadline_email_enabled: true };
const url = "https://example.test";

describe("cancellation follow-through", () => {
  it("keeps a planned monthly charge in the calendar and weekly total", () => {
    const today = new Date(2026, 8, 28);
    expect(getAttention([subscription], [], [task], today).count).toBe(1);
    expect(getNextChargeDate(subscription, today)).toEqual(
      new Date(2026, 8, 30),
    );
    expect(getWeekCharges([subscription], today).total).toBe(1599);
  });
  it("keeps a task visible after its deadline and renewal month", () => {
    expect(
      getAttention([subscription], [], [task], new Date(2026, 10, 2)).pending[0]
        .daysUntil,
    ).toBeLessThan(0);
  });
  it("stops reminders and charges only after confirmed cancellation", () => {
    const ended = {
      ...subscription,
      lifecycle_status: "ending" as const,
      access_ends_on: "2026-10-15",
      cancelled_on: "2026-09-28",
    };
    expect(
      getAttention(
        [ended],
        [],
        [{ ...task, status: "confirmed" }],
        new Date(2026, 8, 28),
      ).count,
    ).toBe(0);
    expect(getWeekCharges([ended], new Date(2026, 8, 28)).total).toBe(0);
  });
  it("does not count a pending cancellation twice as an annual decision", () => {
    const annual = {
      ...subscription,
      review_before_renewal: true,
      renewal_interval_months: 12,
    };
    expect(
      getAttention([annual], [], [task], new Date(2026, 8, 28)).count,
    ).toBe(1);
  });
  it("dismissal returns the annual review to attention", () => {
    const annual = {
      ...subscription,
      review_before_renewal: true,
      renewal_interval_months: 12,
    };
    const result = getAttention(
      [annual],
      [],
      [{ ...task, status: "dismissed" }],
      new Date(2026, 8, 28),
    );
    expect(result.pending).toHaveLength(0);
    expect(result.decisions).toHaveLength(1);
  });
  it("accounts for a notice period crossing a month boundary", () => {
    expect(
      cancellationDeadline(
        { ...subscription, cancellation_notice_days: 14 },
        new Date(2026, 9, 5),
      ),
    ).toEqual(new Date(2026, 8, 21));
  });
  it("surfaces a distant renewal when its cancellation deadline is near", () => {
    const annual = {
      ...subscription,
      review_before_renewal: true,
      renewal_interval_months: 12,
      next_renewal_on: "2026-12-30",
      cancellation_notice_days: 90,
    };
    expect(
      getAttention([annual], [], [], new Date(2026, 8, 28)).decisions,
    ).toHaveLength(1);
  });
  it("excludes confirmed and deleted tasks", () => {
    expect(getAttention([], [], [task]).count).toBe(0);
    expect(
      getAttention([subscription], [], [{ ...task, status: "confirmed" }])
        .pending,
    ).toHaveLength(0);
  });
  it("rejects unsafe provider URL schemes", () => {
    expect(
      providerBillingUrl({
        ...subscription,
        billing_url: "javascript:alert(1)",
      }),
    ).toBeNull();
    expect(providerBillingUrl(subscription)).toBe("https://example.com/");
  });
  it("includes next-month charges exactly once in the seven-day window", () => {
    const next = {
      ...subscription,
      id: "next",
      billing_day: 1,
      next_renewal_on: "2026-10-01",
    };
    const excluded = { ...next, id: "later", billing_day: 5 };
    expect(
      getWeekCharges([subscription, next, excluded], new Date(2026, 8, 28))
        .total,
    ).toBe(3198);
  });
  it("does not predict a charge during the free portion of a trial", () => {
    const trial = {
      ...subscription,
      lifecycle_status: "trial" as const,
      trial_ends_on: "2026-10-10",
    };
    expect(getWeekCharges([trial], new Date(2026, 8, 28)).total).toBe(0);
  });
});

describe("personal reminder emails", () => {
  it("uses the user's calendar day around midnight and DST", () => {
    expect(
      toDateOnlyString(
        dateInTimezone(new Date("2026-09-28T01:00:00Z"), "America/New_York"),
      ),
    ).toBe("2026-09-27");
    expect(
      toDateOnlyString(
        dateInTimezone(new Date("2026-11-01T06:30:00Z"), "America/New_York"),
      ),
    ).toBe("2026-11-01");
    expect(
      toDateOnlyString(
        dateInTimezone(new Date("2026-09-28T01:00:00Z"), "invalid"),
      ),
    ).toBe("2026-09-28");
  });
  it("sends a Monday briefing with the tax-inclusive scheduled total and pending task", () => {
    const mail = buildReminder(
      [subscription],
      [],
      [task],
      enabled,
      new Date(2026, 8, 28),
      url,
    )!;
    expect(mail.weekly).toBe(true);
    expect(mail.text).toContain("$15.99");
    expect(mail.text).toContain("cancellation still needs confirmation");
    expect(mail.text).toContain("#email-settings");
  });
  it("does not send when opted out", () => {
    expect(
      buildReminder(
        [subscription],
        [],
        [task],
        { weekly_email_enabled: false, deadline_email_enabled: false },
        new Date(2026, 8, 28),
        url,
      ),
    ).toBeNull();
  });
  it("does not send individual alerts for routine monthly renewals", () => {
    expect(
      buildReminder(
        [subscription],
        [],
        [],
        enabled,
        new Date(2026, 8, 29),
        url,
      ),
    ).toBeNull();
  });
  it("alerts before the cancellation deadline rather than the renewal date", () => {
    const annual = {
      ...subscription,
      review_before_renewal: true,
      renewal_interval_months: 12,
      cancellation_notice_days: 7,
    };
    const mail = buildReminder(
      [annual],
      [],
      [],
      enabled,
      new Date(2026, 8, 22),
      url,
    )!;
    expect(mail.deadlineAlert).toBe(true);
    expect(mail.text).toContain("Decide by 2026-09-23");
  });
  it("suppresses kept and snoozed review alerts", () => {
    const annual = { ...subscription, review_before_renewal: true };
    const review = {
      id: "review",
      subscription_id: subscription.id,
      kind: "annual_renewal" as const,
      scheduled_for: "2026-09-30",
      status: "kept" as const,
      snoozed_until: null,
      resolved_at: "2026-09-20",
    };
    expect(
      buildReminder(
        [annual],
        [review],
        [],
        enabled,
        new Date(2026, 8, 29),
        url,
      ),
    ).toBeNull();
    expect(
      buildReminder(
        [annual],
        [
          {
            ...review,
            status: "snoozed",
            snoozed_until: "2026-09-30",
            resolved_at: null,
          },
        ],
        [],
        enabled,
        new Date(2026, 8, 29),
        url,
      ),
    ).toBeNull();
  });
  it("follows up weekly on overdue cancellations without daily nagging", () => {
    expect([7, 1, 0, -7, -14].every(isAlertDay)).toBe(true);
    expect([6, 2, -1, -8].some(isAlertDay)).toBe(false);
  });
});
