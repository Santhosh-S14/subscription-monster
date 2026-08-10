import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { RenewalCenter } from "@/components/renewal-center";
import { demoSubscriptions } from "@/lib/demo-data";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import type { RenewalReview, Subscription } from "@/lib/types";

export const metadata: Metadata = { title: "Renewals" };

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

  const [subscriptionResult, reviewResult] = await Promise.all([
    supabase.from("subscriptions").select("*").order("name"),
    supabase.from("renewal_reviews").select("*").order("scheduled_for"),
  ]);
  if (subscriptionResult.error) throw subscriptionResult.error;
  const schemaMissing = ["42P01", "PGRST205"].includes(
    reviewResult.error?.code ?? "",
  );
  if (reviewResult.error && !schemaMissing) throw reviewResult.error;

  return (
    <RenewalCenter
      initialSubscriptions={(subscriptionResult.data ?? []) as Subscription[]}
      initialReviews={(reviewResult.data ?? []) as RenewalReview[]}
      userEmail={user.email}
      demoMode={false}
      schemaReady={!schemaMissing}
    />
  );
}
