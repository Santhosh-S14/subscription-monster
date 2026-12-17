"use client";

import { useState } from "react";
import { Loader2, Plus, Trash2, X } from "lucide-react";
import type {
  Account,
  Category,
  LifecycleStatus,
  Subscription,
  SubscriptionDraft,
} from "@/lib/types";
import { Button } from "@/components/ui/button";
import { suggestCategoryId } from "@/lib/subscriptions";

function todayString() {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
}

export function SubscriptionForm({
  subscription,
  categories,
  accounts,
  onClose,
  onSave,
  onDelete,
}: {
  subscription: Subscription | null;
  categories: Category[];
  accounts: Account[];
  onClose: () => void;
  onSave: (draft: SubscriptionDraft) => Promise<void>;
  onDelete: (subscription: Subscription) => Promise<void>;
}) {
  const [name, setName] = useState(subscription?.name ?? "");
  const [amount, setAmount] = useState(
    subscription ? (subscription.amount_cents / 100).toFixed(2) : "",
  );
  const [intervalMonths, setIntervalMonths] = useState(
    String(subscription?.renewal_interval_months ?? 1),
  );
  const [nextRenewalOn, setNextRenewalOn] = useState(
    subscription?.next_renewal_on ?? todayString(),
  );
  const [lifecycleStatus, setLifecycleStatus] = useState<LifecycleStatus>(
    subscription?.lifecycle_status ?? "active",
  );
  const [trialEndsOn, setTrialEndsOn] = useState(subscription?.trial_ends_on ?? "");
  const [cancellationRequestedOn, setCancellationRequestedOn] = useState(
    subscription?.cancellation_requested_on ?? "",
  );
  const [accessEndsOn, setAccessEndsOn] = useState(subscription?.access_ends_on ?? "");
  const [startsOn, setStartsOn] = useState(
    subscription?.starts_on ?? todayString(),
  );
  const [endsOn, setEndsOn] = useState(subscription?.ends_on ?? "");
  const [categoryId, setCategoryId] = useState(
    subscription?.category_id ?? suggestCategoryId("", "", categories),
  );
  const [categoryTouched, setCategoryTouched] = useState(Boolean(subscription));
  const [accountId, setAccountId] = useState(
    subscription?.account_id ?? accounts[0]?.id ?? "",
  );
  const [websiteUrl, setWebsiteUrl] = useState(
    subscription?.website_url ?? "",
  );
  const [newCategory, setNewCategory] = useState("");
  const [newAccount, setNewAccount] = useState("");
  const [saving, setSaving] = useState(false);
  const [noticeDays, setNoticeDays] = useState(String(subscription?.cancellation_notice_days ?? 0));
  const [billingUrl, setBillingUrl] = useState(subscription?.billing_url ?? "");
  const [error, setError] = useState("");

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const amountCents = Math.round(Number(amount) * 100);
    const interval = Number(intervalMonths);
    const notice = Number(noticeDays);
    if (!Number.isInteger(notice) || notice < 0 || notice > 365) {
      setError("Cancellation notice must be between 0 and 365 days.");
      return;
    }
    if (billingUrl.trim()) {
      try {
        if (!["http:", "https:"].includes(new URL(billingUrl.trim()).protocol)) throw new Error();
      } catch {
        setError("Enter a complete http or https billing page URL.");
        return;
      }
    }
    if (!name.trim() || !Number.isFinite(amountCents) || amountCents < 0) {
      setError("Enter a name and a valid amount.");
      return;
    }
    if (!Number.isInteger(interval) || interval < 1 || interval > 120 || !nextRenewalOn) {
      setError("Enter a renewal interval from 1 to 120 months and a next renewal date.");
      return;
    }
    if (!categoryId && !newCategory.trim()) {
      setError("Choose or create a category.");
      return;
    }
    if (!accountId && !newAccount.trim()) {
      setError("Choose or create an account.");
      return;
    }

    setSaving(true);
    setError("");
    try {
      const renewalDate = new Date(`${nextRenewalOn}T00:00:00`);
      await onSave({
        id: subscription?.id,
        name: name.trim(),
        amount_cents: amountCents,
        cancellation_notice_days: notice,
        billing_url: billingUrl.trim() || null,
        billing_cycle: interval === 12 ? "annual" : interval === 1 ? "monthly" : "custom",
        billing_day:
          subscription?.next_renewal_on === nextRenewalOn
            ? subscription.billing_day
            : renewalDate.getDate(),
        billing_month: interval === 12 ? renewalDate.getMonth() + 1 : null,
        renewal_interval_months: interval,
        next_renewal_on: nextRenewalOn,
        lifecycle_status: lifecycleStatus,
        trial_ends_on: lifecycleStatus === "trial" ? trialEndsOn : null,
        cancellation_requested_on: ["ending", "cancelled"].includes(lifecycleStatus)
          ? cancellationRequestedOn
          : null,
        access_ends_on: ["ending", "cancelled"].includes(lifecycleStatus) ? accessEndsOn || null : null,
        cancelled_on: lifecycleStatus === "cancelled" ? accessEndsOn || cancellationRequestedOn : null,
        review_before_renewal: interval === 12,
        starts_on: startsOn,
        ends_on: endsOn || null,
        category_id: categoryId,
        account_id: accountId,
        website_url: websiteUrl.trim() || null,
        icon_url: subscription?.icon_url ?? null,
        is_active: lifecycleStatus !== "cancelled",
        new_category_name: newCategory.trim() || undefined,
        new_account_name: newAccount.trim() || undefined,
      });
      onClose();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to save.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!subscription || !window.confirm(`Delete ${subscription.name}?`)) return;
    setSaving(true);
    try {
      await onDelete(subscription);
      onClose();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to delete.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#0b2d23]/55 p-0 backdrop-blur-[3px] sm:items-center sm:p-5"
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="subscription-form-title"
        className="max-h-[94vh] w-full overflow-y-auto rounded-t-[28px] bg-[var(--app-bg)] text-[var(--app-ink)] shadow-2xl sm:max-w-2xl sm:rounded-[28px]"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[var(--app-border)] bg-[color-mix(in_srgb,var(--app-bg)_95%,transparent)] px-6 py-5 backdrop-blur">
          <div>
            <p className="font-mono text-[9px] font-extrabold uppercase tracking-[0.15em] text-[var(--app-subtle)]">
              {subscription ? "Update recurring charge" : "Track something new"}
            </p>
            <h2
              id="subscription-form-title"
              className="mt-1 font-['Bodoni_72','Bodoni_MT',Georgia,serif] text-3xl font-semibold tracking-[-0.045em] text-[var(--app-ink)]"
            >
              {subscription ? "Edit subscription" : "Add subscription"}
            </h2>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close">
            <X className="size-5" />
          </Button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 p-6">
          <div className="grid gap-4 sm:grid-cols-[1fr_180px]">
            <Field label="Subscription name">
              <input
                value={name}
                onChange={(event) => {
                  const nextName = event.target.value;
                  setName(nextName);
                  if (!categoryTouched && !newCategory) {
                    setCategoryId(
                      suggestCategoryId(nextName, websiteUrl, categories),
                    );
                  }
                }}
                placeholder="e.g. Notion"
                autoFocus
                className="input"
              />
            </Field>
            <Field label="Amount including tax (CAD)">
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-bold text-[var(--app-muted)]">
                  $
                </span>
                <input
                  value={amount}
                  onChange={(event) => setAmount(event.target.value)}
                  inputMode="decimal"
                  placeholder="0.00"
                  className="input input-with-currency"
                />
              </div>
            </Field>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Renews every">
              <input
                type="number"
                min={1}
                max={120}
                value={intervalMonths}
                onChange={(event) => setIntervalMonths(event.target.value)}
                className="input"
                aria-label="Renewal interval in months"
              />
              <span className="mt-1.5 block text-[11px] font-semibold text-[var(--app-muted)]">
                Number of months between renewals. Use 3 for quarterly and 12 for annual.
              </span>
            </Field>
            <Field label="Next renewal">
              <input
                type="date"
                required
                value={nextRenewalOn}
                onChange={(event) => setNextRenewalOn(event.target.value)}
                className="input"
              />
            </Field>
            <Field label="Lifecycle">
              <select value={lifecycleStatus} onChange={(event) => setLifecycleStatus(event.target.value as LifecycleStatus)} className="input">
                <option value="trial">Trial</option>
                <option value="active">Active</option>
                <option value="paused">Paused</option>
                <option value="ending">Cancelled with provider · access remains</option>
                <option value="cancelled">Cancelled with provider · ended</option>
              </select>
            </Field>
          </div>

          {lifecycleStatus === "trial" && (
            <Field label="Trial ends">
              <input type="date" required value={trialEndsOn} onChange={(event) => setTrialEndsOn(event.target.value)} className="input" />
            </Field>
          )}

          <div className="grid gap-4 sm:grid-cols-[160px_1fr]">
            <Field label="Cancellation notice (days)">
              <input type="number" min={0} max={365} value={noticeDays} onChange={(event) => setNoticeDays(event.target.value)} className="input" />
              <span className="mt-1 block text-xs text-[var(--app-muted)]">Use 0 if no advance notice is required.</span>
            </Field>
            <Field label="Billing or cancellation page (optional)">
              <input type="url" value={billingUrl} onChange={(event) => setBillingUrl(event.target.value)} placeholder="https://…" className="input" />
              {subscription && <a className="mt-2 block text-xs underline" href="/subscriptions/renewals">Plan a cancellation in Needs attention</a>}
            </Field>
          </div>

          {["ending", "cancelled"].includes(lifecycleStatus) && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Cancellation requested">
                <input type="date" required value={cancellationRequestedOn} onChange={(event) => setCancellationRequestedOn(event.target.value)} className="input" />
              </Field>
              <Field label="Access ends (optional)">
                <input type="date" value={accessEndsOn} onChange={(event) => setAccessEndsOn(event.target.value)} className="input" />
              </Field>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Starts on">
              <input
                type="date"
                value={startsOn}
                onChange={(event) => setStartsOn(event.target.value)}
                className="input"
              />
            </Field>
            <Field label="Ends on (optional)">
              <input
                type="date"
                min={startsOn}
                value={endsOn}
                onChange={(event) => setEndsOn(event.target.value)}
                className="input"
              />
            </Field>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Category">
              <select
                value={newCategory ? "__new" : categoryId}
                onChange={(event) => {
                  setCategoryTouched(true);
                  if (event.target.value === "__new") {
                    setNewCategory("New category");
                    setCategoryId("");
                  } else {
                    setNewCategory("");
                    setCategoryId(event.target.value);
                  }
                }}
                className="input"
              >
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
                <option value="__new">+ New category</option>
              </select>
              {!categoryTouched && !newCategory && (
                <span className="mt-1.5 block text-[11px] font-semibold text-[var(--app-link)]">
                  Suggested automatically from the name or website. You can change it.
                </span>
              )}
              {newCategory && (
                <input
                  value={newCategory}
                  onChange={(event) => setNewCategory(event.target.value)}
                  className="input mt-2"
                  aria-label="New category name"
                />
              )}
            </Field>
            <Field label="Account">
              <select
                value={newAccount ? "__new" : accountId}
                onChange={(event) => {
                  if (event.target.value === "__new") {
                    setNewAccount("New account");
                    setAccountId("");
                  } else {
                    setNewAccount("");
                    setAccountId(event.target.value);
                  }
                }}
                className="input"
              >
                {accounts.map((account) => (
                  <option key={account.id} value={account.id}>
                    {account.name}
                  </option>
                ))}
                <option value="__new">+ New account</option>
              </select>
              {newAccount && (
                <input
                  value={newAccount}
                  onChange={(event) => setNewAccount(event.target.value)}
                  className="input mt-2"
                  aria-label="New account name"
                />
              )}
            </Field>
          </div>

          <Field label="Website URL (optional)">
            <input
              type="url"
              value={websiteUrl}
              onChange={(event) => {
                const nextUrl = event.target.value;
                setWebsiteUrl(nextUrl);
                if (!categoryTouched && !newCategory) {
                  setCategoryId(suggestCategoryId(name, nextUrl, categories));
                }
              }}
              placeholder="https://example.com"
              className="input"
            />
          </Field>

          {error && (
            <p className="rounded-xl bg-[var(--app-danger-bg)] px-4 py-3 text-sm font-semibold text-[var(--app-danger-ink)]">
              {error}
            </p>
          )}

          <div className="flex flex-col-reverse justify-between gap-3 border-t border-[var(--app-border-soft)] pt-5 sm:flex-row">
            {subscription ? (
              <Button
                type="button"
                variant="danger"
                onClick={handleDelete}
                disabled={saving}
              >
                <Trash2 className="size-4" /> Delete
              </Button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <Button type="button" variant="secondary" onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Plus className="size-4" />
                )}
                {subscription ? "Save changes" : "Add subscription"}
              </Button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-2 block text-xs font-bold text-[var(--app-ink-soft)]">{label}</span>
      {children}
    </label>
  );
}
