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
    <div className="overflow-hidden rounded-2xl border border-[#deddd5] bg-white">
      <div className="grid grid-cols-7 border-b border-[#e6e4dc] bg-[#faf9f5]">
        {weekDays.map((day) => (
          <div
            key={day}
            className="px-3 py-3 text-center text-[11px] font-bold uppercase tracking-[0.14em] text-[#8a908b]"
          >
            {day}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {days.map((day) => {
          const items = byDay.get(dayKey(day)) ?? [];
          const total = items.reduce(
            (sum, item) => sum + item.subscription.amount_cents,
            0,
          );
          const upcoming = isAfter(day, today) && !isSameDay(day, today);

          return (
            <div
              key={day.toISOString()}
              className="min-h-[112px] border-b border-r border-[#eceae3] p-2.5 last:border-r-0 sm:min-h-[132px]"
            >
              <div className="mb-2 flex items-start justify-between gap-1">
                <span
                  className={
                    isSameDay(day, today)
                      ? "grid size-7 place-items-center rounded-full bg-[#18392c] text-xs font-bold text-white"
                      : `text-xs font-semibold ${
                          isSameMonth(day, month)
                            ? "text-[#4d5751]"
                            : "text-[#c0c3bf]"
                        }`
                  }
                >
                  {format(day, "d")}
                </span>
                {total > 0 && (
                  <span
                    className={`text-[10px] font-extrabold ${
                      upcoming ? "text-[#3976d2]" : "text-[#27905f]"
                    }`}
                  >
                    {formatCad(total)}
                  </span>
                )}
              </div>
              <div className="space-y-1.5">
                {items.map(({ subscription }) => (
                  <SubscriptionPill
                    key={subscription.id}
                    subscription={subscription}
                    category={categories.find(
                      (category) => category.id === subscription.category_id,
                    )}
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
