import { differenceInCalendarDays } from "date-fns";
import {
  cancellationDeadline,
  getAttention,
  getWeekCharges,
} from "@/lib/attention";
import { parseDateOnly, toDateOnlyString } from "@/lib/subscriptions";
import { formatCad } from "@/lib/format";
import type {
  CancellationTask,
  NotificationPreferences,
  RenewalReview,
  Subscription,
} from "@/lib/types";

export function dateInTimezone(now: Date, timezone: string) {
  // Work in calendar dates, never compare a server's midnight with the user's midnight.
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(now);
    const part = (type: string) =>
      parts.find((item) => item.type === type)!.value;
    return parseDateOnly(`${part("year")}-${part("month")}-${part("day")}`);
  } catch {
    return parseDateOnly(now.toISOString().slice(0, 10));
  }
}

export function isAlertDay(days: number) {
  return [7, 1, 0].includes(days) || (days < 0 && days % 7 === 0);
}

export function buildReminder(
  subscriptions: Subscription[],
  reviews: RenewalReview[],
  tasks: CancellationTask[],
  preferences: NotificationPreferences,
  today: Date,
  appUrl: string,
) {
  const weekly = preferences.weekly_email_enabled && today.getDay() === 1;
  const attention = getAttention(subscriptions, reviews, tasks, today);
  const pending = attention.pending.filter((item) =>
    isAlertDay(item.daysUntil),
  );
  const decisions = attention.decisions.filter((item) =>
    isAlertDay(
      differenceInCalendarDays(
        cancellationDeadline(item.subscription, item.scheduledFor),
        today,
      ),
    ),
  );
  const deadlineAlert =
    preferences.deadline_email_enabled &&
    (pending.length > 0 || decisions.length > 0);
  if (!weekly && !deadlineAlert) return null;
  const week = getWeekCharges(subscriptions, today);
  const lines = ["Subscription Monster", ""];
  if (weekly) {
    lines.push(
      `Your next seven days: ${formatCad(week.total)} scheduled (including tax).`,
      "",
    );
    for (const item of week.occurrences)
      lines.push(
        `${toDateOnlyString(item.date)} · ${item.subscription.name} · ${formatCad(item.subscription.amount_cents)}`,
      );
    if (!week.occurrences.length) lines.push("No charges scheduled this week.");
    lines.push("");
  }
  // A weekly briefing includes all open decisions, even outside the alert days.
  const cancellationItems = weekly ? attention.pending : pending;
  const decisionItems = weekly ? attention.decisions : decisions;
  if (cancellationItems.length || decisionItems.length)
    lines.push("Needs attention:");
  for (const { task, subscription } of cancellationItems)
    lines.push(
      `${subscription.name}: cancellation still needs confirmation. Act by ${task.deadline}. Charges remain expected until confirmed.`,
    );
  for (const item of decisionItems)
    lines.push(
      `${item.subscription.name}: ${item.kind === "trial_end" ? "trial ends" : "renews"} ${toDateOnlyString(item.scheduledFor)} at ${formatCad(item.subscription.amount_cents)}. Decide by ${toDateOnlyString(cancellationDeadline(item.subscription, item.scheduledFor))}.`,
    );
  if (!attention.count && weekly) lines.push("Nothing needs your attention.");
  const url = new URL("/subscriptions/renewals", appUrl).href;
  lines.push(
    "",
    `Review and act: ${url}`,
    "",
    "These are scheduled charges from your tracker, not verified payments. Cancel directly with the provider, then record confirmation in the app.",
    "",
    `Manage or turn off these emails: ${url}#email-settings`,
  );
  return {
    subject: weekly
      ? "Your subscription week"
      : "Your subscriptions need attention",
    text: lines.join("\n"),
    weekly,
    deadlineAlert,
  };
}
