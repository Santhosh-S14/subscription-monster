"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { addDays, differenceInCalendarDays } from "date-fns";
import { ArrowLeft, Ban, Check, CheckCircle2, Clock3, ExternalLink } from "lucide-react";
import { AppHeader } from "@/components/app-header";
import { NotificationSettings } from "@/components/notification-settings";
import { formatCad, formatShortDate } from "@/lib/format";
import {
  getNextChargeDate,
  parseDateOnly,
  toDateOnlyString,
} from "@/lib/subscriptions";
import {
  cancellationDeadline,
  getAttention,
  getWeekCharges,
  providerBillingUrl,
} from "@/lib/attention";
import { createClient } from "@/lib/supabase/client";
import type {
  CancellationTask,
  NotificationPreferences,
  RenewalItem,
  RenewalReview,
  Subscription,
} from "@/lib/types";
import styles from "@/components/renewal-center.module.css";
import theme from "@/components/billing-workspace.module.css";

function timingLabel(days: number) {
  return days < 0
    ? `${Math.abs(days)}d overdue`
    : days === 0
      ? "Today"
      : days === 1
        ? "Tomorrow"
        : `In ${days} days`;
}

const runwayRanges = [[0, 7], [8, 14], [15, 21], [22, 30]] as const;

function RenewalRunway({ timeline, attention }: { timeline: RenewalItem[]; attention: RenewalItem[] }) {
  const scheduled = timeline.filter((item) => item.daysUntil >= 0);
  const pendingIds = new Set(attention.map((item) => item.id));

  return (
    <section className={styles.sideCard} aria-labelledby="renewal-runway-heading">
      <header className={styles.panelHeading}>
        <h2 id="renewal-runway-heading">Renewal runway</h2>
        <span>Next 30 days</span>
      </header>
      <ul className={styles.runway}>
        {runwayRanges.map(([start, end]) => {
          const items = scheduled.filter((item) => item.daysUntil >= start && item.daysUntil <= end);
          const pending = items.filter((item) => pendingIds.has(item.id)).length;
          return (
            <li key={start} data-pending={pending > 0} data-scheduled={items.length > 0}>
              <span>{start}–{end} days</span>
              <strong>{items.length}<span className="sr-only"> scheduled</span></strong>
              <span className={styles.runwayPending}>{pending > 0 ? `${pending} to review` : ""}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function RenewalCenter({
  initialSubscriptions,
  initialReviews,
  initialTasks = [],
  userEmail,
  userId,
  demoMode,
  schemaReady,
  emailReady = false,
  preferences,
}: {
  initialSubscriptions: Subscription[];
  initialReviews: RenewalReview[];
  initialTasks?: CancellationTask[];
  userEmail?: string;
  userId?: string;
  demoMode: boolean;
  schemaReady: boolean;
  emailReady?: boolean;
  preferences?: NotificationPreferences;
}) {
  const router = useRouter();
  const planRef = useRef<HTMLElement>(null);
  const [subscriptions, setSubscriptions] = useState(initialSubscriptions);
  const [reviews, setReviews] = useState(initialReviews);
  const [tasks, setTasks] = useState(initialTasks);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [planning, setPlanning] = useState("");
  const [deadline, setDeadline] = useState("");
  const [confirming, setConfirming] = useState("");
  const [accessEnd, setAccessEnd] = useState("");
  const [snoozing, setSnoozing] = useState("");
  const today = useMemo(() => new Date(), []);
  const attention = useMemo(
    () => getAttention(subscriptions, reviews, tasks, today),
    [subscriptions, reviews, tasks, today],
  );
  const week = useMemo(
    () => getWeekCharges(subscriptions, today),
    [subscriptions, today],
  );
  const available = subscriptions.filter(
    (sub) =>
      sub.is_active &&
      ["active", "trial"].includes(sub.lifecycle_status) &&
      !attention.pending.some(({ subscription }) => subscription.id === sub.id),
  );

  function startPlan(id: string) {
    const sub = subscriptions.find((item) => item.id === id);
    if (!sub) return;
    const renewal =
      sub.lifecycle_status === "trial" && sub.trial_ends_on
        ? parseDateOnly(sub.trial_ends_on)
        : getNextChargeDate(sub, today);
    setPlanning(id);
    const existing = tasks.find(
      (task) => task.subscription_id === id && task.status === "pending",
    );
    setDeadline(
      existing?.deadline ??
        toDateOnlyString(renewal ? cancellationDeadline(sub, renewal) : today),
    );
    setError("");
    planRef.current?.focus({ preventScroll: true });
    planRef.current?.scrollIntoView({
      block: "center",
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }

  async function cancellation(
    sub: Subscription,
    action: "plan" | "confirm" | "dismiss",
  ) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      let saved: { task: CancellationTask; subscription: Subscription };
      if (demoMode) {
        const previous = tasks.find((task) => task.subscription_id === sub.id);
        const day = toDateOnlyString(today);
        saved = {
          task: {
            id: previous?.id ?? crypto.randomUUID(),
            subscription_id: sub.id,
            status:
              action === "plan"
                ? "pending"
                : action === "confirm"
                  ? "confirmed"
                  : "dismissed",
            deadline: action === "plan" ? deadline : previous!.deadline,
            confirmed_on: action === "confirm" ? day : null,
            access_ends_on: action === "confirm" ? accessEnd || null : null,
          },
          subscription:
            action === "confirm"
              ? {
                  ...sub,
                  lifecycle_status: accessEnd > day ? "ending" : "cancelled",
                  is_active: accessEnd > day,
                  cancellation_requested_on: day,
                  cancelled_on: day,
                  access_ends_on: accessEnd || null,
                  ends_on: accessEnd || null,
                }
              : sub,
        };
      } else {
        const result = await createClient().rpc("manage_cancellation", {
          p_subscription_id: sub.id,
          p_action: action,
          p_deadline: action === "plan" ? deadline : null,
          p_access_ends_on: action === "confirm" ? accessEnd || null : null,
        });
        if (result.error) throw result.error;
        saved = result.data;
      }
      setTasks((current) => [
        ...current.filter((task) => task.subscription_id !== sub.id),
        saved.task,
      ]);
      setSubscriptions((current) =>
        current.map((item) => (item.id === sub.id ? saved.subscription : item)),
      );
      if (action === "dismiss")
        setReviews((current) =>
          current.filter(
            (review) =>
              !(
                review.subscription_id === sub.id &&
                review.status === "cancel_planned"
              ),
          ),
        );
      setPlanning("");
      setConfirming("");
      setNotice(
        action === "plan"
          ? `${sub.name} is on your cancellation checklist. Charges remain scheduled until you confirm cancellation.`
          : action === "confirm"
            ? `${sub.name}: cancellation recorded. No future renewals are expected.`
            : `${sub.name}: cancellation plan removed. Your subscription is unchanged.`,
      );
      if (!demoMode) router.refresh();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : ((cause as { message?: string })?.message ??
              "Could not save. Please try again."),
      );
    } finally {
      setBusy(false);
    }
  }

  async function decide(
    item: RenewalItem,
    status: "kept" | "snoozed",
    days = 1,
  ) {
    if (item.kind === "upcoming_renewal") return;
    setBusy(true);
    setError("");
    setNotice("");
    const date = toDateOnlyString(item.scheduledFor);
    const until =
      status === "snoozed" ? toDateOnlyString(addDays(today, days)) : null;
    try {
      let saved: RenewalReview = {
        id: item.review?.id ?? crypto.randomUUID(),
        subscription_id: item.subscription.id,
        kind: item.kind,
        scheduled_for: date,
        status,
        snoozed_until: until,
        resolved_at: status === "kept" ? new Date().toISOString() : null,
      };
      if (!demoMode) {
        const { data, error } = await createClient().rpc(
          "record_renewal_review",
          {
            p_subscription_id: item.subscription.id,
            p_kind: item.kind,
            p_scheduled_for: date,
            p_status: status,
            p_snoozed_until: until,
          },
        );
        if (error) throw error;
        saved = Array.isArray(data) ? data[0] : data;
      }
      setReviews((current) => [
        ...current.filter(
          (review) =>
            !(
              review.subscription_id === saved.subscription_id &&
              review.kind === saved.kind &&
              review.scheduled_for === date
            ),
        ),
        saved,
      ]);
      if (status === "kept" && item.kind === "trial_end")
        setSubscriptions((current) =>
          current.map((sub) =>
            sub.id === item.subscription.id
              ? { ...sub, lifecycle_status: "active", trial_ends_on: null }
              : sub,
          ),
        );
      setNotice(
        status === "kept"
          ? `${item.subscription.name} marked to keep.`
          : `Review returns ${until}.`,
      );
      setSnoozing("");
      if (!demoMode) router.refresh();
    } catch (cause) {
      setError(
        (cause as { message?: string })?.message ??
          "Could not save your decision.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.shell}>
      <AppHeader
        userEmail={userEmail}
        demoMode={demoMode}
        renewalCount={attention.count}
        compact
      />
      <main className={`${theme.canvas} ${styles.workspace}`}>
        <header className={styles.toolbar}>
          <div className={styles.pageTitle}>
            <h1>Renewals</h1>
            {demoMode && <span title="Demo changes last until reload.">Demo</span>}
          </div>
          <Link href="/subscriptions" className={styles.backLink}>
            <ArrowLeft className="size-4" aria-hidden="true" /> Back to monthly
          </Link>
        </header>
        {!schemaReady && (
          <p className={styles.schemaNotice}>
            Saving this workflow is unavailable until the app update is
            finished.
          </p>
        )}
        {notice && (
          <p className={styles.notice} role="status">
            <CheckCircle2 className="size-4 shrink-0" />
            {notice}
          </p>
        )}
        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}

        <div className={styles.contentGrid}>
          <div className={styles.sideColumn}>
            <section className={styles.decisionPanel} data-pending={attention.count > 0}>
            <div className={styles.sectionHeading}>
              <h2>Needs a decision</h2>
              <span>{attention.count} waiting</span>
            </div>
            <div className={styles.reviewList}>
              {attention.pending.map(
                ({ task, subscription: sub, daysUntil }) => {
                  const url = providerBillingUrl(sub);
                  return (
                    <article
                      key={task.id}
                      id={`review-${sub.id}`}
                      tabIndex={-1}
                      className={styles.reviewCard}
                    >
                      <div className={styles.reviewTop}>
                        <span className={styles.serviceIcon} aria-hidden="true">{sub.name.slice(0, 2).toUpperCase()}</span>
                        <div className="min-w-0 flex-1">
                          <p className={styles.taskLabel}>
                            Cancellation pending
                          </p>
                          <h3>{sub.name}</h3>
                          <p>
                            Act by{" "}
                            {formatShortDate(parseDateOnly(task.deadline))}.
                            Charges are still expected until you confirm.
                          </p>
                        </div>
                        <span
                          className={styles.timing}
                          data-overdue={daysUntil < 0}
                        >
                          {timingLabel(daysUntil)}
                        </span>
                      </div>
                      <ol className={styles.checklist}>
                        <li>
                          <span>1</span>
                          {url ? (
                            <a
                              href={url}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              Cancel with the provider{" "}
                              <ExternalLink className="inline size-3" />
                            </a>
                          ) : (
                            "Cancel on the provider’s website. Add its billing link in the subscription editor."
                          )}
                        </li>
                        <li>
                          <span>2</span>Return here and record the confirmation.
                        </li>
                      </ol>
                      <div className={styles.actions}>
                        <button
                          className={styles.keepButton}
                          disabled={busy || !schemaReady}
                          onClick={() => {
                            setConfirming(sub.id);
                            setAccessEnd("");
                          }}
                        >
                          I’ve cancelled with the provider
                        </button>
                        <button
                          className={styles.snoozeButton}
                          disabled={busy || !schemaReady}
                          onClick={() => cancellation(sub, "dismiss")}
                        >
                          Keep subscription
                        </button>
                        <button
                          className={styles.snoozeButton}
                          disabled={busy || !schemaReady}
                          onClick={() => startPlan(sub.id)}
                        >
                          Edit deadline
                        </button>
                      </div>
                      {confirming === sub.id && (
                        <form
                          className={styles.inlinePanel}
                          onSubmit={(event) => {
                            event.preventDefault();
                            void cancellation(sub, "confirm");
                          }}
                        >
                          <p>
                            Confirm only after the provider has accepted your
                            cancellation. This app does not cancel it for you.
                          </p>
                          <label className={styles.field}>
                            Access ends (optional)
                            <input
                              className="input"
                              type="date"
                              min={sub.starts_on}
                              value={accessEnd}
                              onChange={(event) =>
                                setAccessEnd(event.target.value)
                              }
                            />
                          </label>
                          <p>
                            Leave blank if you don’t know. Future renewals will
                            stop in your tracker.
                          </p>
                          <div className={styles.actions}>
                            <button
                              className={styles.keepButton}
                              disabled={busy}
                            >
                              Record cancellation
                            </button>
                            <button
                              type="button"
                              className={styles.snoozeButton}
                              disabled={busy}
                              onClick={() => setConfirming("")}
                            >
                              Go back
                            </button>
                          </div>
                        </form>
                      )}
                    </article>
                  );
                },
              )}
              {attention.decisions.map((item) => {
                const due = cancellationDeadline(
                  item.subscription,
                  item.scheduledFor,
                );
                const days = differenceInCalendarDays(due, today);
                return (
                  <article key={item.id} id={`review-${item.subscription.id}`} tabIndex={-1} className={styles.reviewCard}>
                    <div className={styles.reviewTop}>
                      <span className={styles.serviceIcon} aria-hidden="true">{item.subscription.name.slice(0, 2).toUpperCase()}</span>
                      <div className="min-w-0 flex-1">
                        <h3>{item.subscription.name}</h3>
                        <p>
                          {item.kind === "trial_end" ? "Trial ends" : "Renews"}{" "}
                          {formatShortDate(item.scheduledFor)}
                        </p>
                        <p>
                          Decide by {formatShortDate(due)}
                          {item.subscription.cancellation_notice_days
                            ? ` · ${item.subscription.cancellation_notice_days} days’ notice`
                            : ""}
                        </p>
                      </div>
                      <div className={styles.reviewAmount}>
                        <strong>{formatCad(item.subscription.amount_cents)}</strong>
                        <span className={styles.timing} data-overdue={days < 0}>{timingLabel(days)}</span>
                      </div>
                    </div>
                    <div className={styles.actions}>
                      <button
                        className={styles.keepButton}
                        disabled={busy || !schemaReady}
                        onClick={() => decide(item, "kept")}
                      >
                        <Check className="size-4" aria-hidden="true" /> Keep
                      </button>
                      <button
                        className={styles.cancelButton}
                        disabled={busy || !schemaReady}
                        onClick={() => startPlan(item.subscription.id)}
                      >
                        <Ban className="size-4" aria-hidden="true" /> Plan cancellation
                      </button>
                      <button
                        className={styles.snoozeButton}
                        disabled={busy || !schemaReady}
                        aria-expanded={snoozing === item.id}
                        onClick={() => setSnoozing(snoozing === item.id ? "" : item.id)}
                      >
                        <Clock3 className="size-4" aria-hidden="true" /> Remind me
                      </button>
                    </div>
                    {snoozing === item.id && (
                      <div className={styles.inlinePanel}>
                        <p>
                          Choose when this review returns. Its deadline stays
                          the same.
                        </p>
                        <div className={styles.actions}>
                          {[1, 3, 7]
                            .filter((day) => day <= days)
                            .map((day) => (
                              <button
                                key={day}
                                disabled={busy}
                                className={styles.snoozeButton}
                                onClick={() => decide(item, "snoozed", day)}
                              >
                                In {day} {day === 1 ? "day" : "days"}
                              </button>
                            ))}
                          {days < 1 && (
                            <p>
                              The deadline is today or has passed. Decide now to
                              avoid another charge.
                            </p>
                          )}
                          <button
                            className={styles.snoozeButton}
                            onClick={() => setSnoozing("")}
                          >
                            Close
                          </button>
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
              {attention.count === 0 && (
                <div className={styles.empty}>
                  <CheckCircle2 className="size-5" aria-hidden="true" />
                  <p>You’re caught up. No renewals or cancellations need attention.</p>
                </div>
              )}
            </div>
            </section>

            <section
              ref={planRef}
              tabIndex={-1}
              className={styles.formCard}
            >
              <h2>Plan a cancellation</h2>
              <p className="text-sm text-[var(--app-muted)]">
                Monthly subscriptions belong here too. Pick one to add to your
                checklist.
              </p>
              <label className={styles.field}>
                Subscription
                <select
                  className="input"
                  disabled={busy || !schemaReady}
                  value={planning}
                  onChange={(event) =>
                    event.target.value
                      ? startPlan(event.target.value)
                      : setPlanning("")
                  }
                >
                  <option value="">Choose a subscription</option>
                  {subscriptions
                    .filter(
                      (sub) =>
                        available.some((item) => item.id === sub.id) ||
                        sub.id === planning,
                    )
                    .map((sub) => (
                      <option key={sub.id} value={sub.id}>
                        {sub.name}
                      </option>
                    ))}
                </select>
              </label>
              {planning && (
                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    void cancellation(
                      subscriptions.find((sub) => sub.id === planning)!,
                      "plan",
                    );
                  }}
                >
                  <label className={styles.field}>
                    Act by
                    <input
                      className="input"
                      type="date"
                      required
                      value={deadline}
                      onChange={(event) => setDeadline(event.target.value)}
                    />
                  </label>
                  <p className="text-xs text-[var(--app-muted)]">
                    Check the provider’s terms. This saves a task; it does not
                    stop your subscription.
                  </p>
                  <div className={styles.actions}>
                    <button
                      className={styles.keepButton}
                      disabled={busy || !schemaReady}
                    >
                      Save cancellation plan
                    </button>
                    <button
                      type="button"
                      className={styles.snoozeButton}
                      disabled={busy}
                      onClick={() => setPlanning("")}
                    >
                      Close
                    </button>
                  </div>
                </form>
              )}
            </section>
          </div>

          <aside className={styles.sideColumn}>
            <RenewalRunway timeline={attention.overview.timeline} attention={attention.decisions} />
            <section className={styles.formCard}>
              <h2>Your next seven days</h2>
              <p className={styles.weekTotal}>
                {formatCad(week.total)} <span>scheduled · including tax</span>
              </p>
              <div className={styles.compactList}>
                {week.occurrences.length === 0 ? (
                  <p className="text-sm text-[var(--app-muted)]">
                    No charges scheduled this week.
                  </p>
                ) : (
                  week.occurrences.map((item) => (
                    <div
                      key={`${item.subscription.id}:${item.date.toISOString()}`}
                      className={styles.compactItem}
                    >
                      <strong>{item.subscription.name}</strong>
                      <span>
                        {formatShortDate(item.date)} ·{" "}
                        {formatCad(item.subscription.amount_cents)}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </section>
            <NotificationSettings
              initial={preferences}
              userId={userId}
              demoMode={demoMode}
              ready={schemaReady && emailReady}
            />
            {attention.overview.snoozed.length > 0 && (
              <section className={styles.formCard}>
                <h2>Remind later</h2>
                {attention.overview.snoozed.map((item) => (
                  <div className={styles.compactItem} key={item.id}>
                    <strong>{item.subscription.name}</strong>
                    <span>Returns {item.review?.snoozed_until}</span>
                  </div>
                ))}
              </section>
            )}
            {tasks.some((task) => task.status === "confirmed") && (
              <section className={styles.formCard}>
                <h2>Cancellation confirmed</h2>
                {tasks
                  .filter((task) => task.status === "confirmed")
                  .map((task) => (
                    <div className={styles.compactItem} key={task.id}>
                      <strong>
                        {
                          subscriptions.find(
                            (sub) => sub.id === task.subscription_id,
                          )?.name
                        }
                      </strong>
                      <span>
                        {task.access_ends_on
                          ? `Access ends ${formatShortDate(parseDateOnly(task.access_ends_on))}`
                          : "Access end unknown"}
                      </span>
                    </div>
                  ))}
              </section>
            )}
          </aside>
        </div>
      </main>
    </div>
  );
}
