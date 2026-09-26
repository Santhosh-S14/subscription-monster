import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { RenewalCenter } from "@/components/renewal-center";
import { demoSubscriptions } from "@/lib/demo-data";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import type { CancellationTask, RenewalReview, Subscription } from "@/lib/types";
import { reminderConfig } from "@/lib/reminder-config";

export const metadata: Metadata = { title: "Needs attention" };

export default async function RenewalsPage() {
  if (!isSupabaseConfigured()) {
    return (
      <RenewalCenter
        initialSubscriptions={demoSubscriptions}
        initialReviews={[]}
        demoMode
        schemaReady
      />
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [subscriptionResult, reviewResult, taskResult, profileResult] = await Promise.all([
    supabase.from("subscriptions").select("*").order("name"),
    supabase.from("renewal_reviews").select("*").order("scheduled_for"),
    supabase.from("cancellation_tasks").select("*"),
    supabase.from("profiles").select("*").eq("user_id", user.id).single(),
  ]);
  if (subscriptionResult.error) throw subscriptionResult.error;
  const schemaMissing = ["42P01", "PGRST205"].includes(
    reviewResult.error?.code ?? "",
  );
  if (reviewResult.error && !schemaMissing) throw reviewResult.error;
  const tasksMissing = ["42P01", "PGRST205"].includes(taskResult.error?.code ?? "");
  if (taskResult.error && !tasksMissing) throw taskResult.error;
  if (profileResult.error) throw profileResult.error;

  return (
    <RenewalCenter
      initialSubscriptions={(subscriptionResult.data ?? []) as Subscription[]}
      initialReviews={(reviewResult.data ?? []) as RenewalReview[]}
      initialTasks={(taskResult.data ?? []) as CancellationTask[]}
      userId={user.id}
      preferences={profileResult.data}
      emailReady={Boolean(reminderConfig())}
      userEmail={user.email}
      demoMode={false}
      schemaReady={!schemaMissing && !tasksMissing}
    />
  );
}
