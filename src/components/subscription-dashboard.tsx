"use client";

import { useEffect, useMemo, useState } from "react";
import { addMonths, startOfMonth } from "date-fns";
import {
  ChevronLeft,
  ChevronRight,
  LogOut,
  Plus,
  Sparkles,
} from "lucide-react";
import type {
  Account,
  Category,
  Subscription,
  SubscriptionDraft,
} from "@/lib/types";
import { formatMonth } from "@/lib/format";
import { getOccurrencesInMonth } from "@/lib/subscriptions";
import { createClient } from "@/lib/supabase/client";
import { BrandMark } from "@/components/brand-mark";
import { Button } from "@/components/ui/button";
import { ViewToggle, type ViewMode } from "@/components/view-toggle";
import { CalendarView } from "@/components/calendar-view";
import { ListView } from "@/components/list-view";
import { SidebarSummary } from "@/components/sidebar-summary";
import { SubscriptionForm } from "@/components/subscription-form";

const categoryColors = ["#8B9BFF", "#73C7A2", "#FF9C92", "#F2C66D", "#C99BEA"];

export function SubscriptionDashboard({
  initialSubscriptions,
  initialCategories,
  initialAccounts,
  userEmail,
  userId,
  demoMode,
}: {
  initialSubscriptions: Subscription[];
  initialCategories: Category[];
  initialAccounts: Account[];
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
          selectedCategories.has(subscription.category_id) &&
          selectedAccounts.has(subscription.account_id),
      ),
    [subscriptions, selectedCategories, selectedAccounts],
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
        currency: "CAD",
        billing_cycle: draft.billing_cycle,
        billing_day: draft.billing_day,
        billing_month: draft.billing_month,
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
      currency: "CAD",
      billing_cycle: draft.billing_cycle,
      billing_day: draft.billing_day,
      billing_month: draft.billing_month,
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

  async function signOut() {
    if (!demoMode) await createClient().auth.signOut();
    window.location.assign("/login");
  }

  return (
    <div className="min-h-screen bg-[#f4f3ee] text-[#18221d]">
      <header className="border-b border-[#ddddd5] bg-[#f8f7f3]/90 backdrop-blur">
        <div className="mx-auto flex max-w-[1540px] items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <BrandMark compact />
          <div className="flex items-center gap-2 sm:gap-3">
            {demoMode && (
              <span className="hidden items-center gap-1.5 rounded-full bg-[#e8f6d4] px-3 py-1.5 text-[11px] font-extrabold text-[#466b34] sm:flex">
                <Sparkles className="size-3" /> Demo mode
              </span>
            )}
            <div className="hidden text-right md:block">
              <p className="max-w-44 truncate text-xs font-bold text-[#465149]">
                {userEmail ?? "Explore the demo"}
              </p>
              <p className="text-[10px] font-semibold text-[#999e99]">CAD · en-CA</p>
            </div>
            <button
              type="button"
              onClick={signOut}
              className="grid size-10 place-items-center rounded-xl border border-[#deddd5] bg-white text-[#747b75] hover:text-[#18392c]"
              aria-label="Sign out"
            >
              <LogOut className="size-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1540px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        {demoMode && (
          <div className="mb-5 flex flex-col gap-2 rounded-2xl border border-[#d6e9ba] bg-[#f3fae9] px-4 py-3 text-sm text-[#49633f] sm:flex-row sm:items-center sm:justify-between">
            <p>
              <strong>Everything works locally.</strong> Add Supabase credentials to enable login and cloud sync.
            </p>
            <a href="/login" className="shrink-0 font-extrabold underline underline-offset-4">
              Connect Supabase
            </a>
          </div>
        )}

        <div className="mb-6 flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
          <div>
            <p className="mb-1 text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#8c928d]">
              Recurring expenses
            </p>
            <h1 className="text-3xl font-black tracking-[-0.055em] text-[#17231d] sm:text-4xl">
              Your subscriptions
            </h1>
            <p className="mt-2 max-w-xl text-sm font-medium text-[#747b75]">
              See what has landed, what is next, and where your monthly budget goes.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <ViewToggle value={view} onChange={setView} />
            <Button onClick={openCreate}>
              <Plus className="size-4" /> Add subscription
            </Button>
          </div>
        </div>

        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_310px]">
          <section className="min-w-0">
            <div className="mb-4 flex items-center justify-between rounded-2xl border border-[#deddd5] bg-white px-3 py-2.5 shadow-[0_12px_30px_rgba(39,47,42,0.04)] sm:px-4">
              <button
                type="button"
                onClick={() => setMonth((value) => addMonths(value, -1))}
                className="grid size-9 place-items-center rounded-xl text-[#747b75] hover:bg-[#f1f1eb] hover:text-[#18392c]"
                aria-label="Previous month"
              >
                <ChevronLeft className="size-5" />
              </button>
              <button
                type="button"
                onClick={() => setMonth(startOfMonth(new Date()))}
                className="rounded-lg px-3 py-1 text-base font-black tracking-[-0.03em] text-[#27312c] hover:bg-[#f5f4ef]"
                title="Return to current month"
              >
                {formatMonth(month)}
              </button>
              <button
                type="button"
                onClick={() => setMonth((value) => addMonths(value, 1))}
                className="grid size-9 place-items-center rounded-xl text-[#747b75] hover:bg-[#f1f1eb] hover:text-[#18392c]"
                aria-label="Next month"
              >
                <ChevronRight className="size-5" />
              </button>
            </div>

            {filteredSubscriptions.length === 0 ? (
              <div className="grid min-h-[420px] place-items-center rounded-2xl border border-dashed border-[#cacbc4] bg-[#faf9f5] p-8 text-center">
                <div>
                  <div className="mx-auto mb-4 grid size-14 place-items-center rounded-2xl bg-[#e8f6d4] text-2xl">
                    👾
                  </div>
                  <h2 className="text-xl font-black tracking-tight">No charges in sight</h2>
                  <p className="mx-auto mt-2 max-w-sm text-sm text-[#7e847f]">
                    Reset your filters or add a subscription to give this monster something useful to track.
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
