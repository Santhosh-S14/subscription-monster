export type BillingCycle = "monthly" | "annual" | "custom";
export type LifecycleStatus = "trial" | "active" | "paused" | "ending" | "cancelled";
export type RenewalReviewKind = "annual_renewal" | "trial_end";
export type RenewalReviewStatus = "kept" | "cancel_planned" | "snoozed";

export type Category = {
  id: string;
  name: string;
  color: string;
};

export type Account = {
  id: string;
  name: string;
};

export type Subscription = {
  id: string;
  name: string;
  amount_cents: number;
  currency: "CAD";
  billing_cycle: BillingCycle;
  billing_day: number;
  billing_month: number | null;
  renewal_interval_months: number;
  next_renewal_on: string;
  lifecycle_status: LifecycleStatus;
  trial_ends_on: string | null;
  cancellation_requested_on: string | null;
  access_ends_on: string | null;
  cancelled_on: string | null;
  review_before_renewal: boolean;
  starts_on: string;
  ends_on: string | null;
  category_id: string;
  account_id: string;
  website_url: string | null;
  icon_url: string | null;
  is_active: boolean;
  cancellation_notice_days?: number;
  billing_url?: string | null;
};

export type SubscriptionDraft = Omit<Subscription, "id" | "currency"> & {
  id?: string;
  currency?: "CAD";
  new_category_name?: string;
  new_account_name?: string;
};

export type ChargeOccurrence = {
  subscription: Subscription;
  date: Date;
  kind: "renewal" | "trial_end" | "access_end";
};

export type RenewalReview = {
  id: string;
  subscription_id: string;
  kind: RenewalReviewKind;
  scheduled_for: string;
  status: RenewalReviewStatus;
  snoozed_until: string | null;
  resolved_at: string | null;
};

export type RenewalItem = {
  id: string;
  subscription: Subscription;
  kind: RenewalReviewKind | "upcoming_renewal";
  scheduledFor: Date;
  daysUntil: number;
  requiresDecision: boolean;
  review: RenewalReview | null;
};

export type CancellationTask = {
  id: string;
  subscription_id: string;
  status: "pending" | "confirmed" | "dismissed";
  deadline: string;
  confirmed_on: string | null;
  access_ends_on: string | null;
};

export type NotificationPreferences = {
  weekly_email_enabled: boolean;
  deadline_email_enabled: boolean;
};
