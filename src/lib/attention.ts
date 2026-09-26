import {
  addDays,
  addMonths,
  differenceInCalendarDays,
  startOfDay,
  subDays,
} from "date-fns";
import {
  getOccurrencesInMonth,
  getRenewalOverview,
  parseDateOnly,
} from "@/lib/subscriptions";
import type {
  CancellationTask,
  Subscription,
  RenewalReview,
} from "@/lib/types";

export function cancellationDeadline(
  subscription: Subscription,
  renewal: Date,
) {
  return subDays(renewal, subscription.cancellation_notice_days ?? 0);
}

export function providerBillingUrl(subscription: Subscription) {
  const value = subscription.billing_url || subscription.website_url;
  if (!value) return null;
  try {
    const url = new URL(value);
    return ["https:", "http:"].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

export function getAttention(
  subscriptions: Subscription[],
  reviews: RenewalReview[],
  tasks: CancellationTask[],
  today = new Date(),
) {
  const pending = tasks
    .flatMap((task) => {
      const subscription = subscriptions.find(
        (sub) => sub.id === task.subscription_id,
      );
      if (
        !subscription ||
        task.status !== "pending" ||
        ["ending", "cancelled"].includes(subscription.lifecycle_status)
      )
        return [];
      return [
        {
          task,
          subscription,
          daysUntil: differenceInCalendarDays(
            parseDateOnly(task.deadline),
            startOfDay(today),
          ),
        },
      ];
    })
    .sort((a, b) => a.task.deadline.localeCompare(b.task.deadline));
  const overview = getRenewalOverview(subscriptions, reviews, today);
  const decisions = overview.attention.filter(
    (item) =>
      !pending.some(
        ({ subscription }) => subscription.id === item.subscription.id,
      ),
  );
  return {
    pending,
    decisions,
    count: pending.length + decisions.length,
    overview,
  };
}

export function getWeekCharges(
  subscriptions: Subscription[],
  today = new Date(),
) {
  const start = startOfDay(today);
  const end = addDays(start, 7);
  const nextMonth = addMonths(start, 1);
  const occurrences = [
    ...getOccurrencesInMonth(
      subscriptions,
      start.getFullYear(),
      start.getMonth(),
    ),
    ...getOccurrencesInMonth(
      subscriptions,
      nextMonth.getFullYear(),
      nextMonth.getMonth(),
    ),
  ]
    .filter(
      (item) =>
        item.kind === "renewal" && item.date >= start && item.date < end,
    )
    .sort((a, b) => a.date.getTime() - b.date.getTime());
  return {
    occurrences,
    total: occurrences.reduce(
      (sum, item) => sum + item.subscription.amount_cents,
      0,
    ),
  };
}
