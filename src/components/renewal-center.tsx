"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { addDays } from "date-fns";
import {
  ArrowLeft,
  Ban,
  Check,
  CheckCircle2,
  Clock3,
  Loader2,
} from "lucide-react";
import { AppHeader } from "@/components/app-header";
import { formatCad, formatShortDate } from "@/lib/format";
import {
  getRenewalOverview,
  toDateOnlyString,
} from "@/lib/subscriptions";
import { createClient } from "@/lib/supabase/client";
import type {
  RenewalItem,
  RenewalReview,
  RenewalReviewStatus,
  Subscription,
} from "@/lib/types";
import styles from "@/components/renewal-center.module.css";
import theme from "@/components/billing-workspace.module.css";

function timingLabel(daysUntil: number) {
  if (daysUntil < 0) return `${Math.abs(daysUntil)} days overdue`;
  if (daysUntil === 0) return "Today";
  if (daysUntil === 1) return "Tomorrow";
  return `In ${daysUntil} days`;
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
  userEmail,
  demoMode,
  schemaReady,
}: {
  initialSubscriptions: Subscription[];
  initialReviews: RenewalReview[];
  userEmail?: string;
  demoMode: boolean;
  schemaReady: boolean;
}) {
  const [subscriptions, setSubscriptions] = useState(initialSubscriptions);
  const [reviews, setReviews] = useState(initialReviews);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [snoozeId, setSnoozeId] = useState<string | null>(null);
  const [cancelId, setCancelId] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState("");
  const today = useMemo(() => new Date(), []);
  const overview = useMemo(
    () => getRenewalOverview(subscriptions, reviews, today),
    [subscriptions, reviews, today],
  );

  async function recordDecision(
    item: RenewalItem,
    status: RenewalReviewStatus,
    snoozeDays?: number,
  ) {
    if (!schemaReady || item.kind === "upcoming_renewal") return;
    setBusyId(item.id);
    setNotice("");
    setErrors((current) => ({ ...current, [item.id]: "" }));
    const scheduledFor = toDateOnlyString(item.scheduledFor);
    const snoozedUntil =
      status === "snoozed" && snoozeDays
        ? toDateOnlyString(addDays(today, snoozeDays))
        : null;
    try {
      let savedReview: RenewalReview;
      if (demoMode) {
        savedReview = {
          id: item.review?.id ?? crypto.randomUUID(),
          subscription_id: item.subscription.id,
          kind: item.kind,
          scheduled_for: scheduledFor,
          status,
          snoozed_until: snoozedUntil,
          resolved_at: status === "snoozed" ? null : new Date().toISOString(),
        };
      } else {
        const { data, error } = await createClient().rpc(
          "record_renewal_review",
          {
            p_subscription_id: item.subscription.id,
            p_kind: item.kind,
            p_scheduled_for: scheduledFor,
            p_status: status,
            p_snoozed_until: snoozedUntil,
          },
        );
        if (error) throw error;
        const record = Array.isArray(data) ? data[0] : data;
        savedReview = record as RenewalReview;
      }

      setReviews((current) => [
        ...current.filter(
          (review) =>
            !(
              review.subscription_id === item.subscription.id &&
              review.kind === item.kind &&
              review.scheduled_for === scheduledFor
            ),
        ),
        savedReview,
      ]);

      if (status === "kept" && item.kind === "trial_end") {
        setSubscriptions((current) =>
          current.map((subscription) =>
            subscription.id === item.subscription.id
              ? { ...subscription, lifecycle_status: "active", trial_ends_on: null }
              : subscription,
          ),
        );
      }
      if (status === "cancel_planned") {
        setSubscriptions((current) =>
          current.map((subscription) =>
            subscription.id === item.subscription.id
              ? {
                  ...subscription,
                  lifecycle_status: "ending",
                  cancellation_requested_on: toDateOnlyString(today),
                  access_ends_on: scheduledFor,
                  ends_on: scheduledFor,
                }
              : subscription,
          ),
        );
      }
      setNotice(
        status === "snoozed"
          ? `${item.subscription.name} will return for review in ${snoozeDays} ${snoozeDays === 1 ? "day" : "days"}.`
          : status === "cancel_planned"
            ? `Cancellation planned for ${item.subscription.name}. Access is marked to end ${formatShortDate(item.scheduledFor)}.`
            : `${item.subscription.name} is marked to keep for this renewal.`,
      );
      setSnoozeId(null);
      setCancelId(null);
    } catch (cause) {
      setErrors((current) => ({
        ...current,
        [item.id]: cause instanceof Error ? cause.message : "The decision could not be saved.",
      }));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className={styles.shell}>
      <AppHeader
        userEmail={userEmail}
        demoMode={demoMode}
        renewalCount={overview.attention.length}
        compact
      />
      <main className={`${theme.canvas} ${styles.workspace}`}>
        <header className={styles.toolbar}>
          <div className={styles.pageTitle}>
            <h1>Renewals</h1>
            {demoMode && <span>Demo</span>}
          </div>
          <Link href="/subscriptions" className={styles.backLink}>
            <ArrowLeft className="size-4" aria-hidden="true" /> Back to monthly
          </Link>
        </header>

        {!schemaReady && (
          <div className={styles.schemaNotice}>
            Apply Supabase migration 003 to save renewal decisions. The preview remains available until then.
          </div>
        )}

        {notice && (
          <p className={styles.notice} role="status">
            <CheckCircle2 className="size-4" /> {notice}
          </p>
        )}

        <div className={styles.contentGrid}>
          <section className={styles.decisionPanel} data-pending={overview.attention.length > 0} aria-labelledby="renewal-decisions-heading">
            <div className={styles.sectionHeading}>
              <h2 id="renewal-decisions-heading">Needs a decision</h2>
              <span>{overview.attention.length} waiting</span>
            </div>
            {overview.attention.length === 0 ? (
              <div className={styles.empty}>
                <CheckCircle2 className="size-5" aria-hidden="true" />
                <p>You’re caught up. No renewal decisions are waiting.</p>
              </div>
            ) : (
              <div className={styles.reviewList}>
                {overview.attention.map((item) => {
                  const busy = busyId === item.id;
                  return (
                    <article key={item.id} id={`review-${item.subscription.id}`} tabIndex={-1} className={styles.reviewCard}>
                      <div className={styles.reviewTop}>
                        <span className={styles.serviceIcon} aria-hidden="true">{item.subscription.name.slice(0, 2).toUpperCase()}</span>
                        <div className={styles.reviewIdentity}>
                          <h3>{item.subscription.name}</h3>
                          <p>
                            {item.kind === "trial_end" ? "Trial ends" : "Renews"}{" "}
                            <time dateTime={toDateOnlyString(item.scheduledFor)}>{formatShortDate(item.scheduledFor)}</time>
                          </p>
                        </div>
                        <div className={styles.reviewAmount}>
                          <strong>{formatCad(item.subscription.amount_cents)}</strong>
                          <span className={styles.timing} data-overdue={item.daysUntil < 0}>
                            {item.kind === "trial_end" ? "After trial · " : ""}{timingLabel(item.daysUntil)}
                          </span>
                        </div>
                      </div>

                      <div className={styles.actions}>
                        <button className={styles.keepButton} disabled={busy || !schemaReady} onClick={() => recordDecision(item, "kept")}>
                          {busy ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />} Keep
                        </button>
                        <button className={styles.snoozeButton} disabled={busy || !schemaReady} aria-expanded={snoozeId === item.id} onClick={() => { setSnoozeId(snoozeId === item.id ? null : item.id); setCancelId(null); }}>
                          <Clock3 className="size-4" /> Remind me
                        </button>
                        <button className={styles.cancelButton} disabled={busy || !schemaReady} aria-expanded={cancelId === item.id} onClick={() => { setCancelId(cancelId === item.id ? null : item.id); setSnoozeId(null); }}>
                          <Ban className="size-4" /> Plan cancellation
                        </button>
                      </div>

                      {snoozeId === item.id && (
                        <div className={styles.inlinePanel}>
                          <p>When should this review return?</p>
                          <div className={styles.actions}>
                            {[1, 3, 7].map((days) => (
                              <button key={days} className={styles.snoozeButton} disabled={busy} onClick={() => recordDecision(item, "snoozed", days)}>
                                {days === 1 ? "Tomorrow" : `In ${days} days`}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {cancelId === item.id && (
                        <div className={styles.inlinePanel}>
                          <p>Plan cancellation now? Access will be marked to end on {formatShortDate(item.scheduledFor)}. You can adjust it from the subscription later.</p>
                          <div className={styles.actions}>
                            <button className={styles.cancelButton} disabled={busy} onClick={() => recordDecision(item, "cancel_planned")}>Confirm cancellation plan</button>
                            <button className={styles.snoozeButton} onClick={() => setCancelId(null)}>Go back</button>
                          </div>
                        </div>
                      )}

                      {errors[item.id] && <p className={styles.error} role="alert">{errors[item.id]}</p>}
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          <aside className={styles.sideColumn}>
            <RenewalRunway timeline={overview.timeline} attention={overview.attention} />

            <section className={styles.sideCard}>
              <header className={styles.panelHeading}>
                <h2>Upcoming charges</h2>
                <span>{overview.upcoming.length} scheduled</span>
              </header>
              <div className={styles.compactList}>
                {overview.upcoming.length === 0 ? (
                  <p>No routine renewals in the next 30 days.</p>
                ) : overview.upcoming.map((item) => (
                  <div key={item.id} className={styles.compactItem}>
                    <time dateTime={toDateOnlyString(item.scheduledFor)}>
                      {formatShortDate(item.scheduledFor)}
                    </time>
                    <strong>{item.subscription.name}</strong>
                    <span>{formatCad(item.subscription.amount_cents)}</span>
                  </div>
                ))}
              </div>
            </section>

            {overview.snoozed.length > 0 && (
              <section className={styles.sideCard}>
                <header className={styles.panelHeading}><h2>Snoozed</h2></header>
                <div className={styles.compactList}>
                  {overview.snoozed.map((item) => (
                    <div key={item.id} className={styles.compactItem}>
                      <strong>{item.subscription.name}</strong>
                      <span>Returns {item.review?.snoozed_until ? formatShortDate(new Date(`${item.review.snoozed_until}T00:00:00`)) : "soon"}</span>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {overview.resolved.length > 0 && (
              <section className={styles.sideCard}>
                <header className={styles.panelHeading}><h2>Decided</h2></header>
                <div className={styles.compactList}>
                  {overview.resolved.map((item) => (
                    <div key={item.id} className={styles.compactItem}>
                      <strong>{item.subscription.name}</strong>
                      <span>{item.review?.status === "kept" ? "Kept" : "Cancellation planned"}</span>
                    </div>
                  ))}
                </div>
              </section>
            )}

          </aside>
        </div>
      </main>
    </div>
  );
}
