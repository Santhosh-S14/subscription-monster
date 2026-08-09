import { describe, expect, it } from "vitest";
import type { Subscription } from "../src/lib/types";
import {
  computeMonthSummary,
  getNextChargeDate,
  getOccurrenceInMonth,
  getOccurrencesInMonth,
  monthlyEquivalent,
  suggestCategoryId,
} from "../src/lib/subscriptions";

const base: Subscription = {
  id: "sub-1",
  name: "Test service",
  amount_cents: 3100,
  currency: "CAD",
  billing_cycle: "monthly",
  billing_day: 31,
  billing_month: null,
  renewal_interval_months: 1,
  next_renewal_on: "2024-01-31",
  lifecycle_status: "active",
  trial_ends_on: null,
  cancellation_requested_on: null,
  access_ends_on: null,
  cancelled_on: null,
  review_before_renewal: false,
  starts_on: "2024-01-01",
  ends_on: null,
  category_id: "category-1",
  account_id: "account-1",
  website_url: null,
  icon_url: null,
  is_active: true,
};

describe("billing occurrences", () => {
  it("clamps day 31 to the last day of February", () => {
    expect(getOccurrenceInMonth(base, 2025, 1)).toEqual(new Date(2025, 1, 28));
    expect(getOccurrenceInMonth(base, 2024, 1)).toEqual(new Date(2024, 1, 29));
  });

  it("only schedules annual subscriptions in their renewal month", () => {
    const annual = {
      ...base,
      billing_cycle: "annual" as const,
      billing_month: 7,
      renewal_interval_months: 12,
      next_renewal_on: "2024-07-31",
    };
    expect(getOccurrenceInMonth(annual, 2026, 5)).toBeNull();
    expect(getOccurrenceInMonth(annual, 2026, 6)).toEqual(new Date(2026, 6, 31));
  });

  it("respects subscription lifecycle dates", () => {
    const bounded = { ...base, starts_on: "2026-03-01", ends_on: "2026-05-15" };
    expect(getOccurrenceInMonth(bounded, 2026, 1)).toBeNull();
    expect(getOccurrenceInMonth(bounded, 2026, 4)).toBeNull();
  });

  it("returns the next valid charge", () => {
    expect(getNextChargeDate(base, new Date(2026, 0, 10))).toEqual(
      new Date(2026, 0, 31),
    );
  });

  it("supports custom month intervals without drifting the renewal day", () => {
    const quarterly = { ...base, renewal_interval_months: 3 };
    expect(getOccurrenceInMonth(quarterly, 2026, 0)).toEqual(new Date(2026, 0, 31));
    expect(getOccurrenceInMonth(quarterly, 2026, 1)).toBeNull();
    expect(getOccurrenceInMonth(quarterly, 2026, 3)).toEqual(new Date(2026, 3, 30));
  });

  it("calculates historical renewals before the next-renewal anchor", () => {
    const quarterly = {
      ...base,
      renewal_interval_months: 3,
      next_renewal_on: "2026-07-31",
      starts_on: "2025-01-01",
    };
    expect(getOccurrenceInMonth(quarterly, 2026, 3)).toEqual(new Date(2026, 3, 30));
    expect(getOccurrenceInMonth(quarterly, 2026, 4)).toBeNull();
  });

  it("suppresses renewals while paused but retains lifecycle dates", () => {
    const paused = {
      ...base,
      lifecycle_status: "paused" as const,
      access_ends_on: "2026-04-20",
    };
    expect(getOccurrenceInMonth(paused, 2026, 3)).toBeNull();
    expect(getOccurrencesInMonth([paused], 2026, 3)).toMatchObject([
      { kind: "access_end", date: new Date(2026, 3, 20) },
    ]);
  });
});

describe("totals", () => {
  it("separates scheduled cash flow from average monthly cost", () => {
    const annual: Subscription = {
      ...base,
      id: "annual",
      amount_cents: 12000,
      billing_cycle: "annual",
      billing_month: 7,
      billing_day: 20,
      renewal_interval_months: 12,
      next_renewal_on: "2024-07-20",
    };
    expect(monthlyEquivalent(annual)).toBe(1000);

    const summary = computeMonthSummary(
      [base, annual],
      2026,
      6,
      new Date(2026, 6, 15),
    );
    expect(summary.scheduled).toBe(15100);
    expect(summary.estimatedPosted).toBe(0);
    expect(summary.upcoming).toBe(15100);
    expect(summary.averageMonthly).toBe(4100);
  });
});

describe("category suggestions", () => {
  const categories = [
    { id: "cloud", name: "Cloud Hosting", color: "#123456" },
    { id: "entertainment", name: "Entertainment", color: "#123456" },
    { id: "software", name: "Software", color: "#123456" },
    { id: "other", name: "Other", color: "#123456" },
  ];

  it("categorizes recognized services and falls back to Other", () => {
    expect(suggestCategoryId("Netflix", "", categories)).toBe("entertainment");
    expect(suggestCategoryId("Production", "https://vercel.com", categories)).toBe(
      "cloud",
    );
    expect(suggestCategoryId("Unknown service", "", categories)).toBe("other");
  });
});
