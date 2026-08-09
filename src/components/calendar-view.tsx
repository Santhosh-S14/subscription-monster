import {
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isAfter,
  isSameDay,
  isSameMonth,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import type { Category, ChargeOccurrence, Subscription } from "@/lib/types";
import { formatCad } from "@/lib/format";
import { SubscriptionPill } from "@/components/subscription-pill";

const weekDays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function dayKey(date: Date) {
  return format(date, "yyyy-MM-dd");
}

export function CalendarView({
  month,
  occurrences,
  categories,
  onEdit,
}: {
  month: Date;
  occurrences: ChargeOccurrence[];
  categories: Category[];
  onEdit: (subscription: Subscription) => void;
}) {
  const days = eachDayOfInterval({
    start: startOfWeek(startOfMonth(month)),
    end: endOfWeek(endOfMonth(month)),
  });
  const byDay = new Map<string, ChargeOccurrence[]>();
  occurrences.forEach((occurrence) => {
    const key = dayKey(occurrence.date);
    byDay.set(key, [...(byDay.get(key) ?? []), occurrence]);
  });
  const today = new Date();

  return (
    <div className="overflow-hidden rounded-[20px] border border-[var(--app-border)] bg-[var(--app-surface)] shadow-[0_16px_45px_color-mix(in_srgb,var(--app-ink)_6%,transparent)]">
      <div className="grid grid-cols-7 border-b border-[var(--app-border)] bg-[var(--app-surface-soft)]">
        {weekDays.map((day) => (
          <div
            key={day}
            className="px-3 py-3.5 text-center font-mono text-[9px] font-extrabold uppercase tracking-[0.16em] text-[var(--app-muted)]"
          >
            {day}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {days.map((day) => {
          const items = byDay.get(dayKey(day)) ?? [];
          const total = items.reduce(
            (sum, item) => sum + (item.kind === "renewal" ? item.subscription.amount_cents : 0),
            0,
          );
          const upcoming = isAfter(day, today) && !isSameDay(day, today);

          return (
            <div
              key={day.toISOString()}
              className={`min-h-[112px] border-b border-r border-[var(--app-border-soft)] p-2.5 last:border-r-0 sm:min-h-[132px] ${
                day.getDay() === 0 || day.getDay() === 6
                  ? "bg-[var(--app-weekend)]"
                  : "bg-[var(--app-surface)]"
              }`}
            >
              <div className="mb-2 flex items-start justify-between gap-1">
                <span
                  className={
                    isSameDay(day, today)
                      ? "grid size-7 place-items-center rotate-[-4deg] rounded-[10px] bg-[var(--app-brand)] text-xs font-bold text-[var(--app-accent)] shadow-[2px_2px_0_var(--app-accent)]"
                      : `text-xs font-semibold ${
                          isSameMonth(day, month)
                            ? "text-[var(--app-ink-soft)]"
                            : "text-[var(--app-faint)]"
                        }`
                  }
                >
                  {format(day, "d")}
                </span>
                {total > 0 && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 font-mono text-[8px] font-extrabold ${
                      upcoming
                        ? "bg-[var(--app-upcoming-bg)] text-[var(--app-upcoming-ink)]"
                        : "bg-[var(--app-success-bg)] text-[var(--app-success-ink)]"
                    }`}
                  >
                    {formatCad(total)}
                  </span>
                )}
              </div>
              <div className="space-y-1.5">
                {items.map(({ subscription, kind }) => (
                  <SubscriptionPill
                    key={`${subscription.id}-${kind}`}
                    subscription={subscription}
                    category={categories.find(
                      (category) => category.id === subscription.category_id,
                    )}
                    status={upcoming ? "upcoming" : "posted"}
                    kind={kind}
                    onClick={() => onEdit(subscription)}
                  />
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
