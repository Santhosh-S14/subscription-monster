"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { addDays } from "date-fns";
import {
  ArrowLeft,
  Ban,
  CalendarCheck2,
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

function timingLabel(daysUntil: number) {
  if (daysUntil < 0) return `${Math.abs(daysUntil)}d overdue`;
  if (daysUntil === 0) return "Today";
  if (daysUntil === 1) return "Tomorrow";
  return `In ${daysUntil} days`;
}

function reviewSentence(item: RenewalItem) {
  if (item.kind === "trial_end") {
    return `Your trial ends ${formatShortDate(item.scheduledFor)} and may convert at ${formatCad(item.subscription.amount_cents)}.`;
  }
  return `${formatCad(item.subscription.amount_cents)} renews on ${formatShortDate(item.scheduledFor)}.`;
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
      />
      <main className="mx-auto max-w-[1380px] px-4 py-7 sm:px-6 lg:px-8 lg:py-10">
        <Link href="/subscriptions" className={styles.backLink}>
          <ArrowLeft className="size-4" /> Back to calendar
        </Link>
        <p className={styles.kicker}>Your next 30 days</p>
        <h1 className={styles.title}>Decide before the charge.</h1>
        <p className={styles.lede}>
          Routine renewals stay visible. Trials and annual plans wait here until you choose to keep them or plan cancellation.
        </p>

        {!schemaReady && (
          <div className={styles.schemaNotice}>
            Apply Supabase migration 003 to save renewal decisions. The preview remains available until then.
          </div>
        )}

        <section className={styles.runwayFrame} aria-label="Thirty day renewal runway">
          <div className={styles.runway}>
            <div className={styles.runwayHeader}>
              <strong>Renewal runway</strong>
              <span>{overview.timeline.length} scheduled</span>
            </div>
            <div className={styles.rail} />
            {overview.timeline.map((item) => {
              const position = Math.max(0, Math.min(30, item.daysUntil)) / 30;
              return (
                <div
                  key={item.id}
                  className={styles.marker}
                  data-decision={item.requiresDecision}
                  style={{ "--runway-position": position } as React.CSSProperties}
                  title={`${item.subscription.name}: ${timingLabel(item.daysUntil)}`}
                >
                  <span className={styles.markerLabel}>{item.subscription.name}</span>
                  <span className={styles.markerDot} />
                </div>
              );
            })}
            <div className={styles.ticks} aria-hidden="true">
              <span>Today</span><span>7 days</span><span>14 days</span><span>21 days</span><span>30 days</span>
            </div>
          </div>
        </section>

        {notice && (
          <p className={styles.notice} role="status">
            <CheckCircle2 className="size-4" /> {notice}
          </p>
        )}

        <div className={styles.contentGrid}>
          <section>
            <div className={styles.sectionHeading}>
              <h2>Needs a decision</h2>
              <span>{overview.attention.length} waiting</span>
            </div>
            {overview.attention.length === 0 ? (
              <div className={styles.empty}>
                <div>
                  <span className={styles.emptyIcon}><CheckCircle2 className="size-6" /></span>
                  <h3>Nothing waiting on you</h3>
                  <p>Upcoming charges remain on the runway. A card appears here when a trial or annual renewal needs a decision.</p>
                </div>
              </div>
            ) : (
              <div className={styles.reviewList}>
                {overview.attention.map((item) => {
                  const busy = busyId === item.id;
                  return (
                    <article key={item.id} className={styles.reviewCard}>
                      <div className={styles.reviewTop}>
                        <span className={styles.serviceIcon}>{item.subscription.name.slice(0, 1).toUpperCase()}</span>
                        <div className="min-w-0 flex-1">
                          <h3>{item.subscription.name}</h3>
                          <p>{reviewSentence(item)}</p>
                        </div>
                        <span className={styles.timing} data-overdue={item.daysUntil < 0}>{timingLabel(item.daysUntil)}</span>
                      </div>

                      <div className={styles.actions}>
                        <button className={styles.keepButton} disabled={busy || !schemaReady} onClick={() => recordDecision(item, "kept")}>
                          {busy ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />} Keep
                        </button>
                        <button className={styles.cancelButton} disabled={busy || !schemaReady} onClick={() => setCancelId(item.id)}>
                          <Ban className="size-4" /> Plan cancellation
                        </button>
                        <button className={styles.snoozeButton} disabled={busy || !schemaReady} onClick={() => setSnoozeId(item.id)}>
                          <Clock3 className="size-4" /> Remind later
                        </button>
                      </div>

                      {snoozeId === item.id && (
                        <div className={styles.inlinePanel}>
                          <p>When should this review return?</p>
                          <div className={styles.actions}>
                            {[1, 3, 7].map((days) => (
                              <button key={days} className={styles.snoozeButton} onClick={() => recordDecision(item, "snoozed", days)}>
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
                            <button className={styles.cancelButton} onClick={() => recordDecision(item, "cancel_planned")}>Confirm cancellation plan</button>
                            <button className={styles.snoozeButton} onClick={() => setCancelId(null)}>Go back</button>
                          </div>
                        </div>
                      )}

                      {errors[item.id] && <p className={styles.error}>{errors[item.id]}</p>}
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          <aside className={styles.sideColumn}>
            <section className={styles.sideCard}>
              <h2>Coming up</h2>
              <div className={styles.compactList}>
                {overview.upcoming.length === 0 ? (
                  <p className="text-xs font-semibold text-[var(--app-muted)]">No routine renewals in the next 30 days.</p>
                ) : overview.upcoming.map((item) => (
                  <div key={item.id} className={styles.compactItem}>
                    <strong>{item.subscription.name}</strong>
                    <span>{timingLabel(item.daysUntil)}</span>
                  </div>
                ))}
              </div>
            </section>

            {overview.snoozed.length > 0 && (
              <section className={styles.sideCard}>
                <h2>Snoozed</h2>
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
                <h2>Decided</h2>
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

            <section className={styles.sideCard}>
              <h2>How this works</h2>
              <p className="text-xs font-semibold leading-6 text-[var(--app-muted)]">
                Monthly charges stay informational. Trials and annual renewals require a clear decision, and snoozing only postpones it.
              </p>
              <span className="mt-3 inline-flex items-center gap-2 font-mono text-[9px] font-bold uppercase text-[var(--app-link)]">
                <CalendarCheck2 className="size-4" /> Personal review, not another inbox
              </span>
            </section>
          </aside>
        </div>
      </main>
    </div>
  );
}
