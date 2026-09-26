"use client";

import { useState } from "react";
import type { NotificationPreferences } from "@/lib/types";
import { createClient } from "@/lib/supabase/client";
import styles from "@/components/renewal-center.module.css";

export function NotificationSettings({
  initial,
  userId,
  demoMode,
  ready,
}: {
  initial?: NotificationPreferences;
  userId?: string;
  demoMode: boolean;
  ready: boolean;
}) {
  const [preferences, setPreferences] = useState<NotificationPreferences>({
    weekly_email_enabled: initial?.weekly_email_enabled ?? false,
    deadline_email_enabled: initial?.deadline_email_enabled ?? false,
  });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function change(key: keyof NotificationPreferences, value: boolean) {
    setBusy(true);
    setMessage("");
    const next = { ...preferences, [key]: value };
    try {
      if (!demoMode) {
        const { error, data } = await createClient()
          .from("profiles")
          .update({
            ...next,
            timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
          })
          .eq("user_id", userId!)
          .select("user_id")
          .single();
        if (error || !data) {
          setMessage("Preferences could not be saved. Please try again.");
          setBusy(false);
          return;
        }
      }
      setPreferences(next);
      setMessage(
        demoMode
          ? "Preview preference saved for this session."
          : "Email preferences saved.",
      );
    } catch {
      setMessage("Preferences could not be saved. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className={styles.sideCard} id="email-settings">
      <h2>Email reminders</h2>
      <p className="mb-3 text-xs leading-5 text-[var(--app-muted)]">
        One Monday briefing, plus separate alerts for trials, annual renewals
        and unfinished cancellations. Routine monthly charges stay in the
        briefing.
      </p>
      {(
        [
          ["weekly_email_enabled", "Weekly briefing"],
          ["deadline_email_enabled", "Deadline alerts"],
        ] as const
      ).map(([key, label]) => (
        <label className={styles.preference} key={key}>
          <input
            type="checkbox"
            checked={preferences[key]}
            disabled={busy || (!demoMode && !ready && !preferences[key])}
            onChange={(event) => change(key, event.target.checked)}
          />
          {label}
        </label>
      ))}
      <p className="mt-3 text-xs leading-5 text-[var(--app-muted)]">
        Deadline alerts arrive 7 days before, the day before, and on the
        deadline. Unfinished cancellations get a weekly follow-up.
      </p>
      {!ready && !demoMode && (
        <p className="mt-3 text-xs text-[var(--app-muted)]">
          Email delivery hasn’t been set up yet. You can still manage everything
          here.
        </p>
      )}
      {message && (
        <p className="mt-3 text-xs" role="status">
          {message}
        </p>
      )}
    </section>
  );
}
