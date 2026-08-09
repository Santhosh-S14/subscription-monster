"use client";

import { useMemo, useState } from "react";
import { ArrowUpDown, MoreHorizontal } from "lucide-react";
import type { Account, Category, Subscription } from "@/lib/types";
import { formatCad, formatShortDate } from "@/lib/format";
import { getNextChargeDate } from "@/lib/subscriptions";

type SortMode = "next" | "name" | "amount";

export function ListView({
  subscriptions,
  categories,
  accounts,
  onEdit,
  variant = "active",
}: {
  subscriptions: Subscription[];
  categories: Category[];
  accounts: Account[];
  onEdit: (subscription: Subscription) => void;
  variant?: "active" | "history";
}) {
  const [sort, setSort] = useState<SortMode>("next");
  const rows = useMemo(() => {
    return [...subscriptions].sort((a, b) => {
      if (sort === "name") return a.name.localeCompare(b.name);
      if (sort === "amount") return b.amount_cents - a.amount_cents;
      return (
        (getNextChargeDate(a)?.getTime() ?? Number.MAX_SAFE_INTEGER) -
        (getNextChargeDate(b)?.getTime() ?? Number.MAX_SAFE_INTEGER)
      );
    });
  }, [subscriptions, sort]);

  return (
    <div className="overflow-hidden rounded-[20px] border border-[var(--app-border)] bg-[var(--app-surface)] shadow-[0_16px_45px_color-mix(in_srgb,var(--app-ink)_6%,transparent)]">
      <div className="flex items-center justify-between border-b border-[var(--app-border-soft)] px-5 py-4">
        <p className="font-['Bodoni_72','Bodoni_MT',Georgia,serif] text-lg font-semibold tracking-[-0.025em] text-[var(--app-ink)]">
          {subscriptions.length} {variant === "history" ? "cancelled" : "active"} subscriptions
        </p>
        <label className="flex items-center gap-2 font-mono text-[9px] font-bold uppercase tracking-wide text-[var(--app-muted)]">
          <ArrowUpDown className="size-3.5" />
          Sort
          <select
            value={sort}
            onChange={(event) => setSort(event.target.value as SortMode)}
            className="rounded-lg border border-[var(--app-border)] bg-[var(--app-input)] px-2 py-1.5 text-xs normal-case tracking-normal text-[var(--app-ink)] outline-none"
          >
            <option value="next">Next charge</option>
            <option value="name">Name</option>
            <option value="amount">Amount</option>
          </select>
        </label>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] text-left">
          <thead>
            <tr className="bg-[var(--app-surface-soft)] font-mono text-[9px] uppercase tracking-[0.13em] text-[var(--app-subtle)]">
              <th className="px-5 py-3 font-bold">Subscription</th>
              <th className="px-4 py-3 font-bold">Amount</th>
              <th className="px-4 py-3 font-bold">Schedule</th>
              <th className="px-4 py-3 font-bold">Next charge</th>
              <th className="px-4 py-3 font-bold">Category</th>
              <th className="px-4 py-3 font-bold">Account</th>
              <th className="px-4 py-3 font-bold">Status</th>
              <th className="w-12 px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            {rows.map((subscription) => {
              const category = categories.find(
                (item) => item.id === subscription.category_id,
              );
              const account = accounts.find(
                (item) => item.id === subscription.account_id,
              );
              const nextDate = getNextChargeDate(subscription);

              return (
                <tr
                  key={subscription.id}
                  className="border-t border-[var(--app-border-soft)] text-sm text-[var(--app-ink-soft)] transition hover:bg-[var(--app-hover)]"
                >
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-3">
                      <span
                        className="grid size-9 place-items-center rounded-[12px_12px_12px_5px] text-xs font-black text-white shadow-sm"
                        style={{
                          backgroundColor: category?.color ?? "#9aa49d",
                          backgroundImage: subscription.icon_url
                            ? `url(${subscription.icon_url})`
                            : undefined,
                          backgroundPosition: "center",
                          backgroundRepeat: "no-repeat",
                          backgroundSize: "cover",
                        }}
                      >
                        {!subscription.icon_url &&
                          subscription.name.slice(0, 1).toUpperCase()}
                      </span>
                      <span className="font-bold text-[var(--app-ink)]">
                        {subscription.name}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-4 font-bold text-[var(--app-ink)]">
                    {formatCad(subscription.amount_cents)}
                  </td>
                  <td className="px-4 py-4 capitalize">
                    Every {subscription.renewal_interval_months} {subscription.renewal_interval_months === 1 ? "month" : "months"}
                  </td>
                  <td className="px-4 py-4">
                    {nextDate ? formatShortDate(nextDate) : variant === "history" ? "Ended" : "—"}
                  </td>
                  <td className="px-4 py-4">
                    <span className="inline-flex items-center gap-2">
                      <span
                        className="size-2 rounded-full"
                        style={{ backgroundColor: category?.color }}
                      />
                      {category?.name ?? "Uncategorized"}
                    </span>
                  </td>
                  <td className="px-4 py-4">{account?.name ?? "—"}</td>
                  <td className="px-4 py-4 capitalize">{subscription.lifecycle_status}</td>
                  <td className="px-4 py-4">
                    <button
                      type="button"
                      onClick={() => onEdit(subscription)}
                      aria-label={`Edit ${subscription.name}`}
                      className="grid size-8 place-items-center rounded-lg text-[var(--app-muted)] hover:bg-[var(--app-hover)] hover:text-[var(--app-ink)]"
                    >
                      <MoreHorizontal className="size-4" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
