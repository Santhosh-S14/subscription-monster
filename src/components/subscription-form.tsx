"use client";

import { useState } from "react";
import { Loader2, Plus, Trash2, X } from "lucide-react";
import type {
  Account,
  BillingCycle,
  Category,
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
  const [cycle, setCycle] = useState<BillingCycle>(
    subscription?.billing_cycle ?? "monthly",
  );
  const [billingDay, setBillingDay] = useState(
    String(subscription?.billing_day ?? 1),
  );
  const [billingMonth, setBillingMonth] = useState(
    String(subscription?.billing_month ?? new Date().getMonth() + 1),
  );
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
  const [error, setError] = useState("");

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const amountCents = Math.round(Number(amount) * 100);
    if (!name.trim() || !Number.isFinite(amountCents) || amountCents < 0) {
      setError("Enter a name and a valid amount.");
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
      await onSave({
        id: subscription?.id,
        name: name.trim(),
        amount_cents: amountCents,
        billing_cycle: cycle,
        billing_day: Number(billingDay),
        billing_month: cycle === "annual" ? Number(billingMonth) : null,
        starts_on: startsOn,
        ends_on: endsOn || null,
        category_id: categoryId,
        account_id: accountId,
        website_url: websiteUrl.trim() || null,
        icon_url: subscription?.icon_url ?? null,
        is_active: true,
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
            <Field label="Amount (CAD)">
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
            <Field label="Billing cycle">
              <select
                value={cycle}
                onChange={(event) => setCycle(event.target.value as BillingCycle)}
                className="input"
              >
                <option value="monthly">Monthly</option>
                <option value="annual">Annual</option>
              </select>
            </Field>
            <Field label="Billing day">
              <input
                type="number"
                min={1}
                max={31}
                value={billingDay}
                onChange={(event) => setBillingDay(event.target.value)}
                className="input"
              />
            </Field>
            {cycle === "annual" && (
              <Field label="Renewal month">
                <select
                  value={billingMonth}
                  onChange={(event) => setBillingMonth(event.target.value)}
                  className="input"
                >
                  {Array.from({ length: 12 }, (_, index) => (
                    <option key={index + 1} value={index + 1}>
                      {new Intl.DateTimeFormat("en-CA", { month: "long" }).format(
                        new Date(2025, index, 1),
                      )}
                    </option>
                  ))}
                </select>
              </Field>
            )}
          </div>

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
