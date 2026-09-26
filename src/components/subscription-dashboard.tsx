"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { addMonths, startOfMonth } from "date-fns";
import {
  ArrowRight,
  CalendarClock,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Plus,
} from "lucide-react";
import type {
  Account,
  CancellationTask,
  Category,
  RenewalReview,
  Subscription,
  SubscriptionDraft,
} from "@/lib/types";
import { formatMonth } from "@/lib/format";
import { getOccurrencesInMonth } from "@/lib/subscriptions";
import { getAttention } from "@/lib/attention";
import { createClient } from "@/lib/supabase/client";
import { AppHeader } from "@/components/app-header";
import { Button } from "@/components/ui/button";
import { ViewToggle, type ViewMode } from "@/components/view-toggle";
import { CalendarView } from "@/components/calendar-view";
import { ListView } from "@/components/list-view";
import { SidebarSummary } from "@/components/sidebar-summary";
import { SubscriptionForm } from "@/components/subscription-form";
import styles from "@/components/subscription-dashboard.module.css";

const categoryColors = ["#8B9BFF", "#73C7A2", "#FF9C92", "#F2C66D", "#C99BEA"];

export function SubscriptionDashboard({
  initialSubscriptions,
  initialCategories,
  initialAccounts,
  initialReviews = [],
  initialTasks = [],
  userEmail,
  userId,
  demoMode,
}: {
  initialSubscriptions: Subscription[];
  initialCategories: Category[];
  initialAccounts: Account[];
  initialReviews?: RenewalReview[];
  initialTasks?: CancellationTask[];
  userEmail?: string;
  userId?: string;
  demoMode: boolean;
}) {
  const [subscriptions, setSubscriptions] = useState(initialSubscriptions);
  const [categories, setCategories] = useState(initialCategories);
  const [accounts, setAccounts] = useState(initialAccounts);
  const [month, setMonth] = useState(() => startOfMonth(new Date()));
  const [view, setView] = useState<ViewMode>("calendar");
  const [selectedCategories, setSelectedCategories] = useState(
    () => new Set(initialCategories.map((item) => item.id)),
  );
  const [selectedAccounts, setSelectedAccounts] = useState(
    () => new Set(initialAccounts.map((item) => item.id)),
  );
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Subscription | null>(null);

  useEffect(() => {
    if (demoMode || !userId) return;
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
    void createClient()
      .from("profiles")
      .update({ timezone })
      .eq("user_id", userId)
      .neq("timezone", timezone);
  }, [demoMode, userId]);

  const filteredSubscriptions = useMemo(
    () =>
      subscriptions.filter(
        (subscription) =>
          subscription.is_active &&
          subscription.lifecycle_status !== "cancelled" &&
          selectedCategories.has(subscription.category_id) &&
          selectedAccounts.has(subscription.account_id),
      ),
    [subscriptions, selectedCategories, selectedAccounts],
  );
  const cancelledSubscriptions = useMemo(
    () => subscriptions.filter((subscription) => subscription.lifecycle_status === "cancelled"),
    [subscriptions],
  );
  const occurrences = useMemo(
    () =>
      getOccurrencesInMonth(
        filteredSubscriptions,
        month.getFullYear(),
        month.getMonth(),
      ),
    [filteredSubscriptions, month],
  );
  const renewalOverview = useMemo(
    () => getAttention(subscriptions, initialReviews, initialTasks),
    [subscriptions, initialReviews, initialTasks],
  );

  function toggleSet(
    setter: React.Dispatch<React.SetStateAction<Set<string>>>,
    id: string,
  ) {
    setter((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function resetFilters() {
    setSelectedCategories(new Set(categories.map((item) => item.id)));
    setSelectedAccounts(new Set(accounts.map((item) => item.id)));
  }

  function openCreate() {
    setEditing(null);
    setFormOpen(true);
  }

  function openEdit(subscription: Subscription) {
    setEditing(subscription);
    setFormOpen(true);
  }

  async function saveSubscription(draft: SubscriptionDraft) {
    let categoryId = draft.category_id;
    let accountId = draft.account_id;
    let iconUrl = draft.icon_url;
    if (!iconUrl && draft.website_url) {
      try {
        iconUrl = `${new URL(draft.website_url).origin}/favicon.ico`;
      } catch {
        iconUrl = null;
      }
    }

    if (demoMode) {
      if (draft.new_category_name) {
        const category: Category = {
          id: crypto.randomUUID(),
          name: draft.new_category_name,
          color: categoryColors[categories.length % categoryColors.length],
        };
        setCategories((current) => [...current, category]);
        setSelectedCategories((current) => new Set(current).add(category.id));
        categoryId = category.id;
      }
      if (draft.new_account_name) {
        const account: Account = {
          id: crypto.randomUUID(),
          name: draft.new_account_name,
        };
        setAccounts((current) => [...current, account]);
        setSelectedAccounts((current) => new Set(current).add(account.id));
        accountId = account.id;
      }

      const saved: Subscription = {
        id: draft.id ?? crypto.randomUUID(),
        name: draft.name,
        amount_cents: draft.amount_cents,
        cancellation_notice_days: draft.cancellation_notice_days ?? 0,
        billing_url: draft.billing_url ?? null,
        currency: "CAD",
        billing_cycle: draft.billing_cycle,
        billing_day: draft.billing_day,
        billing_month: draft.billing_month,
        renewal_interval_months: draft.renewal_interval_months,
        next_renewal_on: draft.next_renewal_on,
        lifecycle_status: draft.lifecycle_status,
        trial_ends_on: draft.trial_ends_on,
        cancellation_requested_on: draft.cancellation_requested_on,
        access_ends_on: draft.access_ends_on,
        cancelled_on: draft.cancelled_on,
        review_before_renewal: draft.review_before_renewal,
        starts_on: draft.starts_on,
        ends_on: draft.ends_on,
        category_id: categoryId,
        account_id: accountId,
        website_url: draft.website_url,
        icon_url: iconUrl,
        is_active: draft.is_active,
      };
      setSubscriptions((current) =>
        draft.id
          ? current.map((item) => (item.id === draft.id ? saved : item))
          : [...current, saved],
      );
      return;
    }

    const supabase = createClient();
    if (draft.new_category_name) {
      const { data, error } = await supabase
        .from("categories")
        .insert({
          name: draft.new_category_name,
          color: categoryColors[categories.length % categoryColors.length],
        })
        .select("id,name,color")
        .single();
      if (error) throw error;
      const category = data as Category;
      setCategories((current) => [...current, category]);
      setSelectedCategories((current) => new Set(current).add(category.id));
      categoryId = category.id;
    }
    if (draft.new_account_name) {
      const { data, error } = await supabase
        .from("accounts")
        .insert({ name: draft.new_account_name })
        .select("id,name")
        .single();
      if (error) throw error;
      const account = data as Account;
      setAccounts((current) => [...current, account]);
      setSelectedAccounts((current) => new Set(current).add(account.id));
      accountId = account.id;
    }

    const record = {
      name: draft.name,
      amount_cents: draft.amount_cents,
      cancellation_notice_days: draft.cancellation_notice_days ?? 0,
      billing_url: draft.billing_url ?? null,
      currency: "CAD",
      billing_cycle: draft.billing_cycle,
      billing_day: draft.billing_day,
      billing_month: draft.billing_month,
      renewal_interval_months: draft.renewal_interval_months,
      next_renewal_on: draft.next_renewal_on,
      lifecycle_status: draft.lifecycle_status,
      trial_ends_on: draft.trial_ends_on,
      cancellation_requested_on: draft.cancellation_requested_on,
      access_ends_on: draft.access_ends_on,
      cancelled_on: draft.cancelled_on,
      review_before_renewal: draft.review_before_renewal,
      starts_on: draft.starts_on,
      ends_on: draft.ends_on,
      category_id: categoryId,
      account_id: accountId,
      website_url: draft.website_url,
      icon_url: iconUrl,
      is_active: draft.is_active,
    };
    const query = draft.id
      ? supabase.from("subscriptions").update(record).eq("id", draft.id)
      : supabase.from("subscriptions").insert(record);
    const { data, error } = await query.select("*").single();
    if (error) throw error;
    const saved = data as Subscription;
    setSubscriptions((current) =>
      draft.id
        ? current.map((item) => (item.id === draft.id ? saved : item))
        : [...current, saved],
    );
  }

  async function deleteSubscription(subscription: Subscription) {
    if (!demoMode) {
      const { error } = await createClient()
        .from("subscriptions")
        .delete()
        .eq("id", subscription.id);
      if (error) throw error;
    }
    setSubscriptions((current) =>
      current.filter((item) => item.id !== subscription.id),
    );
  }

  return (
    <div className={styles.shell}>
      <AppHeader
        userEmail={userEmail}
        demoMode={demoMode}
        renewalCount={renewalOverview.count}
      />

      <main className="mx-auto max-w-[1540px] px-4 py-7 sm:px-6 lg:px-8 lg:py-10">
        {demoMode && (
          <div className={styles.demoBanner}>
            <p>
              <strong>This is your working local calendar.</strong> Add Supabase
              credentials when you are ready for login and cloud sync.
            </p>
            <a href="/login" className="shrink-0 font-extrabold underline underline-offset-4">
              Connect Supabase
            </a>
          </div>
        )}

        <div className="mb-6 flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
          <div>
            <p className={styles.kicker}>
              Your recurring calendar
            </p>
            <h1 className={styles.title}>
              Subscriptions
            </h1>
            <p className="mt-2 max-w-xl text-sm font-medium leading-6 text-[var(--app-muted)]">
              What has landed, what is next, and what the month costs.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <ViewToggle value={view} onChange={setView} />
            <Button onClick={openCreate} className={styles.addButton}>
              <Plus className="size-4" /> Add subscription
            </Button>
          </div>
        </div>

        {renewalOverview.count > 0 && (
          <Link href="/subscriptions/renewals" className={styles.attentionStrip}>
            <span className={styles.attentionIcon}>
              <CalendarClock className="size-5" />
            </span>
            <span className="min-w-0 flex-1">
              <strong>
                {renewalOverview.count} {renewalOverview.count === 1 ? "item needs" : "items need"} attention
              </strong>
              <span>
                {renewalOverview.pending[0]?.subscription.name ?? renewalOverview.decisions[0]?.subscription.name} · {renewalOverview.pending.length ? "cancellation still needs confirmation" : "review before the charge"}
              </span>
            </span>
            <span className={styles.attentionAction}>
              Review <ArrowRight className="size-4" />
            </span>
          </Link>
        )}

        <div
          className={
            view === "history"
              ? "grid gap-5"
              : "grid gap-5 lg:grid-cols-[minmax(0,1fr)_310px]"
          }
        >
          <section className="min-w-0">
            {view !== "history" && <div className={styles.monthNav}>
              <button
                type="button"
                onClick={() => setMonth((value) => addMonths(value, -1))}
                className={styles.monthArrow}
                aria-label="Previous month"
              >
                <ChevronLeft className="size-5" />
              </button>
              <button
                type="button"
                onClick={() => setMonth(startOfMonth(new Date()))}
                className={styles.monthTitle}
                title="Return to current month"
              >
                <span>Billing calendar</span>
                {formatMonth(month)}
              </button>
              <button
                type="button"
                onClick={() => setMonth((value) => addMonths(value, 1))}
                className={styles.monthArrow}
                aria-label="Next month"
              >
                <ChevronRight className="size-5" />
              </button>
            </div>}

            {view === "history" ? (
              <ListView
                subscriptions={cancelledSubscriptions}
                categories={categories}
                accounts={accounts}
                onEdit={openEdit}
                variant="history"
              />
            ) : filteredSubscriptions.length === 0 ? (
              <div className={styles.emptyState}>
                <div>
                  <div className={styles.emptyIcon}>
                    <CalendarDays className="size-6" />
                  </div>
                  <h2 className={styles.emptyTitle}>Your calendar is clear</h2>
                  <p className="mx-auto mt-2 max-w-sm text-sm text-[var(--app-muted)]">
                    Reset your filters, or add the first recurring charge you
                    want to keep an eye on.
                  </p>
                  <Button className="mt-5" onClick={openCreate}>
                    <Plus className="size-4" /> Add subscription
                  </Button>
                </div>
              </div>
            ) : view === "calendar" ? (
              <div className="overflow-x-auto pb-2">
                <div className="min-w-[760px]">
                  <CalendarView
                    month={month}
                    occurrences={occurrences}
                    categories={categories}
                    onEdit={openEdit}
                  />
                </div>
              </div>
            ) : (
              <ListView
                subscriptions={filteredSubscriptions}
                categories={categories}
                accounts={accounts}
                onEdit={openEdit}
              />
            )}
          </section>

          {view !== "history" && (
            <SidebarSummary
              month={month}
              filteredSubscriptions={filteredSubscriptions}
              allSubscriptions={subscriptions}
              categories={categories}
              accounts={accounts}
              selectedCategories={selectedCategories}
              selectedAccounts={selectedAccounts}
              onToggleCategory={(id) => toggleSet(setSelectedCategories, id)}
              onToggleAccount={(id) => toggleSet(setSelectedAccounts, id)}
              onReset={resetFilters}
            />
          )}
        </div>
      </main>

      {formOpen && (
        <SubscriptionForm
          key={editing?.id ?? "new"}
          subscription={editing}
          categories={categories}
          accounts={accounts}
          onClose={() => setFormOpen(false)}
          onSave={saveSubscription}
          onDelete={deleteSubscription}
        />
      )}
    </div>
  );
}
