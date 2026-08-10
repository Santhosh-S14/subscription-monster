import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { isSupabaseConfigured } from "@/lib/env";
import {
  demoAccounts,
  demoCategories,
  demoSubscriptions,
} from "@/lib/demo-data";
import type { Account, Category, RenewalReview, Subscription } from "@/lib/types";
import { createClient } from "@/lib/supabase/server";
import { SubscriptionDashboard } from "@/components/subscription-dashboard";

export const metadata: Metadata = { title: "Subscriptions" };

export default async function SubscriptionsPage() {
  if (!isSupabaseConfigured()) {
    return (
      <SubscriptionDashboard
        initialSubscriptions={demoSubscriptions}
        initialCategories={demoCategories}
        initialAccounts={demoAccounts}
        demoMode
      />
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [categoryResult, accountResult, subscriptionResult, reviewResult] = await Promise.all([
    supabase.from("categories").select("id,name,color").order("name"),
    supabase.from("accounts").select("id,name").order("name"),
    supabase.from("subscriptions").select("*").order("name"),
    supabase.from("renewal_reviews").select("*").order("scheduled_for"),
  ]);
  const reviewSchemaMissing = ["42P01", "PGRST205"].includes(
    reviewResult.error?.code ?? "",
  );
  const firstError =
    categoryResult.error ??
    accountResult.error ??
    subscriptionResult.error ??
    (reviewSchemaMissing ? null : reviewResult.error);
  if (firstError) throw firstError;

  return (
    <SubscriptionDashboard
      initialSubscriptions={(subscriptionResult.data ?? []) as Subscription[]}
      initialCategories={(categoryResult.data ?? []) as Category[]}
      initialAccounts={(accountResult.data ?? []) as Account[]}
      initialReviews={(reviewResult.data ?? []) as RenewalReview[]}
      userEmail={user.email}
      userId={user.id}
      demoMode={false}
    />
  );
}
