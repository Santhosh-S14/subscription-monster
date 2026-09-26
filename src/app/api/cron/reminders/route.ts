import { timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { buildReminder, dateInTimezone } from "@/lib/reminders";
import { reminderConfig } from "@/lib/reminder-config";
import { toDateOnlyString } from "@/lib/subscriptions";
import type {
  CancellationTask,
  NotificationPreferences,
  RenewalReview,
  Subscription,
} from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

type MailPayload = {
  from: string;
  to: string[];
  subject: string;
  text: string;
};
type Delivery = {
  id: string;
  status: string;
  created_at: string;
  payload: { email: MailPayload; weekly: boolean; deadlineAlert: boolean };
};
type Profile = NotificationPreferences & { user_id: string; timezone: string };

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const received = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret ?? ""}`);
  if (
    !secret ||
    expected.length !== received.length ||
    !timingSafeEqual(expected, received)
  )
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  const config = reminderConfig();
  if (!config)
    return Response.json(
      { error: "Reminder email configuration is incomplete" },
      { status: 503 },
    );
  const db = createClient(config.supabaseUrl, config.serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const now = new Date();
  let sent = 0;
  let failed = 0;
  let skipped = 0;
  // Personal tracker; paginate profiles so additional accounts are never silently dropped.
  for (let offset = 0; ; offset += 100) {
    const profiles = await db
      .from("profiles")
      .select("user_id,timezone,weekly_email_enabled,deadline_email_enabled")
      .or("weekly_email_enabled.eq.true,deadline_email_enabled.eq.true")
      .order("user_id")
      .range(offset, offset + 99);
    if (profiles.error)
      return Response.json(
        { error: "Could not load reminder preferences", sent, failed },
        { status: 500 },
      );
    for (const profile of profiles.data as Profile[]) {
      try {
        const today = dateInTimezone(now, profile.timezone);
        const date = toDateOnlyString(today);
        const existing = await db
          .from("reminder_deliveries")
          .select("*")
          .eq("user_id", profile.user_id)
          .eq("delivery_on", date)
          .maybeSingle();
        if (existing.error) throw existing.error;
        let delivery = existing.data as Delivery | null;
        if (delivery?.status === "sent") {
          skipped++;
          continue;
        }
        const [subs, reviews, tasks, user] = await Promise.all([
          db.from("subscriptions").select("*").eq("user_id", profile.user_id),
          db.from("renewal_reviews").select("*").eq("user_id", profile.user_id),
          db
            .from("cancellation_tasks")
            .select("*")
            .eq("user_id", profile.user_id),
          db.auth.admin.getUserById(profile.user_id),
        ]);
        if (subs.error || reviews.error || tasks.error || user.error)
          throw new Error("Could not load reminder data");
        if (!user.data.user?.email || !user.data.user.email_confirmed_at) {
          skipped++;
          continue;
        }
        const content = buildReminder(
          subs.data as Subscription[],
          reviews.data as RenewalReview[],
          tasks.data as CancellationTask[],
          profile,
          today,
          config.appUrl,
        );
        if (!content) {
          skipped++;
          continue;
        }
        // A failed/uncertain send must not later deliver an obsolete cancellation
        // reminder. A changed snapshot is skipped rather than reused with a new body.
        if (
          delivery &&
          (delivery.payload.email.text !== content.text ||
            delivery.payload.email.to[0] !== user.data.user.email)
        ) {
          skipped++;
          continue;
        }
        if (!delivery) {
          const payload = {
            email: {
              from: config.from,
              to: [user.data.user.email],
              subject: content.subject,
              text: content.text,
            },
            weekly: content.weekly,
            deadlineAlert: content.deadlineAlert,
          };
          const inserted = await db
            .from("reminder_deliveries")
            .insert({ user_id: profile.user_id, delivery_on: date, payload })
            .select("*")
            .single();
          // Another invocation won the insert; it owns the frozen payload for today.
          if (inserted.error?.code === "23505") {
            skipped++;
            continue;
          }
          if (inserted.error) throw inserted.error;
          delivery = inserted.data as Delivery;
        }
        // Never reuse a provider key after its 24-hour retention window.
        if (
          now.getTime() - new Date(delivery.created_at).getTime() >=
          23 * 60 * 60 * 1000
        ) {
          failed++;
          continue;
        }
        const fresh = await db
          .from("profiles")
          .select("weekly_email_enabled,deadline_email_enabled")
          .eq("user_id", profile.user_id)
          .single();
        if (fresh.error) throw fresh.error;
        if (
          (delivery.payload.weekly && !fresh.data.weekly_email_enabled) ||
          (delivery.payload.deadlineAlert && !fresh.data.deadline_email_enabled)
        ) {
          skipped++;
          continue;
        }
        const response = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${config.apiKey}`,
            "Content-Type": "application/json",
            "Idempotency-Key": `subscription-reminder/${delivery.id}`,
          },
          body: JSON.stringify(delivery.payload.email),
          signal: AbortSignal.timeout(10000),
        });
        if (!response.ok) {
          failed++;
          continue;
        }
        const updated = await db
          .from("reminder_deliveries")
          .update({ status: "sent", sent_at: new Date().toISOString() })
          .eq("id", delivery.id);
        if (updated.error) throw updated.error;
        sent++;
      } catch {
        // Do not leak recipient addresses, payloads, or provider credentials to logs.
        failed++;
      }
    }
    if (profiles.data.length < 100) break;
  }
  return Response.json(
    { sent, failed, skipped },
    { status: failed ? 502 : 200 },
  );
}
