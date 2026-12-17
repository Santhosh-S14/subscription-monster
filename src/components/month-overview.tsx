import Link from "next/link";
import { addMonths, isSameDay, isSameMonth, startOfMonth } from "date-fns";
import { ArrowRight, ArrowDown, ArrowUp, CalendarClock, ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { formatCad, formatMonth, formatShortDate } from "@/lib/format";
import { computeMonthSummary, parseDateOnly, toDateOnlyString } from "@/lib/subscriptions";
import type { Account, CancellationTask, Category, RenewalItem, Subscription } from "@/lib/types";
import { ViewToggle, type ViewMode } from "@/components/view-toggle";
import { ReceiptRow } from "@/components/receipt-row";
import styles from "@/components/month-overview.module.css";
import theme from "@/components/billing-workspace.module.css";

const monthName = new Intl.DateTimeFormat("en-CA", { month: "long" });

export function MonthOverview({
  subscriptions,
  categories,
  accounts,
  attention,
  pending,
  month,
  today,
  demoMode,
  onMonthChange,
  onViewChange,
  onAdd,
  onEdit,
}: {
  subscriptions: Subscription[];
  categories: Category[];
  accounts: Account[];
  attention: RenewalItem[];
  pending: { subscription: Subscription; task: CancellationTask }[];
  month: Date;
  today: Date;
  demoMode: boolean;
  onMonthChange: (month: Date) => void;
  onViewChange: (view: ViewMode) => void;
  onAdd: () => void;
  onEdit: (subscription: Subscription) => void;
}) {
  const isCurrentMonth = isSameMonth(month, today);
  const monthLabel = formatMonth(month);
  const selected = computeMonthSummary(subscriptions, month.getFullYear(), month.getMonth(), today);
  const previousMonth = addMonths(month, -1);
  const previous = computeMonthSummary(subscriptions, previousMonth.getFullYear(), previousMonth.getMonth(), today);
  const charges = selected.occurrences.filter((item) => item.kind === "renewal");
  const due = charges.filter((item) => item.date >= today);
  const dueCents = due.reduce((sum, item) => sum + item.subscription.amount_cents, 0);
  const change = selected.scheduled - previous.scheduled;
  const biggestTotal = Math.max(selected.scheduled, previous.scheduled, 1);
  const visibleAttention = isCurrentMonth
    ? attention
    : attention.filter((item) => isSameMonth(item.scheduledFor, month));
  const nextReview = visibleAttention[0];
  const nextCancellation = pending.find(({ task }) =>
    isCurrentMonth || isSameMonth(parseDateOnly(task.deadline), month),
  );

  return (
    <main className={`${theme.canvas} ${styles.workspace}`}>
      <header className={styles.toolbar}>
        <div className={styles.heading}>
          <h1>{isCurrentMonth ? "This month" : "Monthly"}</h1>
          {demoMode && <span>Demo</span>}
        </div>
        <div className={styles.monthPicker} role="group" aria-label="Browse months">
          <button type="button" aria-label="Previous month" title="Previous month" onClick={() => onMonthChange(previousMonth)}>
            <ChevronLeft size={18} aria-hidden="true" />
          </button>
          <div className={styles.pickerDate}>
            <span aria-live="polite">{monthLabel}</span>
            {!isCurrentMonth && (
              <button type="button" onClick={() => onMonthChange(startOfMonth(today))}>
                Back to this month
              </button>
            )}
          </div>
          <button type="button" aria-label="Next month" title="Next month" onClick={() => onMonthChange(addMonths(month, 1))}>
            <ChevronRight size={18} aria-hidden="true" />
          </button>
        </div>
        <div className={styles.controls}>
          <ViewToggle value="month" onChange={onViewChange} />
          <button type="button" className={styles.addButton} onClick={onAdd} aria-label="Add subscription">
            <Plus size={18} aria-hidden="true" /> <span>Add subscription</span>
          </button>
        </div>
      </header>

      <div className={styles.body}>
        <section className={styles.snapshot} aria-label="Monthly spending and renewals">
          <div className={styles.summary}>
            <dl className={styles.totals}>
              <div><dt>Scheduled in {monthName.format(month)}</dt><dd>{formatCad(selected.scheduled)}</dd></div>
              <div><dt>Still due</dt><dd>{formatCad(dueCents)}</dd></div>
            </dl>
            <details className={styles.trend}>
              <summary>
                <span>Estimate vs. {monthName.format(previousMonth)}</span>
                <strong data-direction={change > 0 ? "up" : change < 0 ? "down" : "flat"}>
                  {change > 0 && <ArrowUp size={14} aria-hidden="true" />}
                  {change < 0 && <ArrowDown size={14} aria-hidden="true" />}
                  {change === 0 ? "No change" : `${formatCad(Math.abs(change))} ${change > 0 ? "more" : "less"}`}
                </strong>
              </summary>
              <dl className={styles.comparison}>
                {[
                  { date: previousMonth, total: previous.scheduled },
                  { date: month, total: selected.scheduled },
                ].map(({ date, total }) => (
                  <div key={date.getMonth()}>
                    <dt>{monthName.format(date)}</dt><dd>{formatCad(total)}</dd>
                    <span aria-hidden="true"><i style={{ width: `${(total / biggestTotal) * 100}%` }} /></span>
                  </div>
                ))}
              </dl>
              <p>Estimated from saved schedules and current prices.</p>
            </details>
          </div>

          {nextCancellation && (
            <Link href={`/subscriptions/renewals#review-${nextCancellation.subscription.id}`} className={styles.review}>
              <span className={styles.reviewMark}><CalendarClock size={20} aria-hidden="true" /></span>
              <span className={styles.reviewText}>
                <strong>Review cancellation</strong>
                <span>{nextCancellation.subscription.name} · {formatShortDate(parseDateOnly(nextCancellation.task.deadline))}</span>
              </span>
              <ArrowRight size={18} aria-hidden="true" />
            </Link>
          )}
          {nextReview && (
            <Link href={`/subscriptions/renewals#review-${nextReview.subscription.id}`} className={styles.review}>
              <span className={styles.reviewMark}><CalendarClock size={20} aria-hidden="true" /></span>
              <span className={styles.reviewText}>
                <strong>{visibleAttention.length === 1 ? "Review renewal" : `Review ${visibleAttention.length} renewals`}</strong>
                <span>{nextReview.subscription.name} · {formatShortDate(nextReview.scheduledFor)}</span>
              </span>
              <ArrowRight size={18} aria-hidden="true" />
            </Link>
          )}
        </section>

        <section className={styles.receipt} aria-labelledby="month-charges-heading">
          <div className={styles.receiptHeading}>
            <h2 id="month-charges-heading">Charges</h2>
            <span>{charges.length} scheduled</span>
          </div>
          {charges.length ? (
            <div key={monthLabel} className={styles.chargeScroll} role="region" aria-label="Scheduled charges" tabIndex={0}>
              <ul className={styles.chargeList}>
                {charges.map(({ subscription, date }) => {
                  const dateKey = toDateOnlyString(date);
                  const category = categories.find((item) => item.id === subscription.category_id);
                  const account = accounts.find((item) => item.id === subscription.account_id);
                  const status = isSameDay(date, today) ? "Due today" : date < today ? "Date passed" : "Upcoming";

                  return (
                    <ReceiptRow
                      key={`${subscription.id}:${dateKey}`}
                      subscription={subscription}
                      date={date}
                      category={category}
                      account={account}
                      detail={status}
                      dueToday={status === "Due today"}
                      onEdit={onEdit}
                    />
                  );
                })}
              </ul>
            </div>
          ) : (
            <div className={styles.empty}>
              <p>No charges scheduled for {monthLabel}.</p>
              <button type="button" onClick={onAdd}>Add a subscription <ArrowRight size={16} aria-hidden="true" /></button>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
