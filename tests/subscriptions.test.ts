import { describe, expect, it } from "vitest";
import type { Subscription } from "../src/lib/types";
import {
  computeMonthSummary,
  getNextChargeDate,
  getOccurrenceInMonth,
  monthlyEquivalent,
} from "../src/lib/subscriptions";

const base: Subscription = {
  id: "sub-1",
  name: "Test service",
  amount_cents: 3100,
  currency: "CAD",
  billing_cycle: "monthly",
  billing_day: 31,
  billing_month: null,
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
