import { ChevronRight } from "lucide-react";
import { formatCad, formatShortDate } from "@/lib/format";
import { toDateOnlyString } from "@/lib/subscriptions";
import type { Account, Category, Subscription } from "@/lib/types";
import styles from "@/components/receipt-row.module.css";

const weekday = new Intl.DateTimeFormat("en-CA", { weekday: "short" });
const shortMonth = new Intl.DateTimeFormat("en-CA", { month: "short" });

export function ReceiptRow({
  subscription,
  date,
  category,
  account,
  detail,
  mode = "charge",
  dueToday = false,
  onEdit,
}: {
  subscription: Subscription;
  date: Date | null;
  category?: Category;
  account?: Account;
  detail: string;
  mode?: "charge" | "subscription";
  dueToday?: boolean;
  onEdit: (subscription: Subscription) => void;
}) {
  const schedule = mode === "subscription";
  return (
    <li className={styles.item}>
      <button className={styles.row} type="button" onClick={() => onEdit(subscription)}>
        <span className={styles.date}>
          {date ? (
            <>
              <time dateTime={toDateOnlyString(date)} className="sr-only">
                {schedule && "Next charge "}{formatShortDate(date)}
              </time>
              <span aria-hidden="true">{schedule ? shortMonth.format(date) : weekday.format(date)}</span>
              <strong aria-hidden="true">{String(date.getDate()).padStart(2, "0")}</strong>
            </>
          ) : (
            <><span className="sr-only">No upcoming charge</span><strong aria-hidden="true">—</strong></>
          )}
        </span>
        <span className={styles.mark} aria-hidden="true" style={{ "--service-color": category?.color } as React.CSSProperties}>
          {subscription.name.trim().slice(0, 2).toUpperCase()}
        </span>
        <span className={styles.service}>
          <strong>{subscription.name}</strong>
          <span>{[category?.name, account?.name].filter(Boolean).join(" · ")}</span>
        </span>
        <span className={styles.value}>
          <strong>{formatCad(subscription.amount_cents)}</strong>
          <span data-today={dueToday}>{detail}</span>
        </span>
        <ChevronRight size={16} className={styles.arrow} aria-hidden="true" />
      </button>
    </li>
  );
}
