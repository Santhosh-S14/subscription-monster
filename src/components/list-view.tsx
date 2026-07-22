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
}: {
  subscriptions: Subscription[];
  categories: Category[];
  accounts: Account[];
  onEdit: (subscription: Subscription) => void;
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
    <div className="overflow-hidden rounded-2xl border border-[#deddd5] bg-white">
      <div className="flex items-center justify-between border-b border-[#eceae3] px-5 py-4">
        <p className="text-sm font-bold text-[#26312b]">
          {subscriptions.length} active subscriptions
        </p>
        <label className="flex items-center gap-2 text-xs font-semibold text-[#707871]">
          <ArrowUpDown className="size-3.5" />
          Sort
          <select
            value={sort}
            onChange={(event) => setSort(event.target.value as SortMode)}
            className="rounded-lg border border-[#deddd5] bg-[#faf9f5] px-2 py-1.5 text-[#26312b] outline-none"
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
            <tr className="bg-[#faf9f5] text-[10px] uppercase tracking-[0.14em] text-[#929791]">
              <th className="px-5 py-3 font-bold">Subscription</th>
              <th className="px-4 py-3 font-bold">Amount</th>
              <th className="px-4 py-3 font-bold">Cycle</th>
              <th className="px-4 py-3 font-bold">Next charge</th>
              <th className="px-4 py-3 font-bold">Category</th>
              <th className="px-4 py-3 font-bold">Account</th>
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
                  className="border-t border-[#eeece6] text-sm text-[#4f5953] hover:bg-[#fbfaf7]"
                >
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-3">
                      <span
                        className="grid size-9 place-items-center rounded-xl text-xs font-black text-white"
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
                      <span className="font-bold text-[#26312b]">
                        {subscription.name}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-4 font-bold text-[#26312b]">
                    {formatCad(subscription.amount_cents)}
                  </td>
                  <td className="px-4 py-4 capitalize">
                    {subscription.billing_cycle}
                  </td>
                  <td className="px-4 py-4">
                    {nextDate ? formatShortDate(nextDate) : "—"}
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
                  <td className="px-4 py-4">
                    <button
                      type="button"
                      onClick={() => onEdit(subscription)}
                      aria-label={`Edit ${subscription.name}`}
                      className="grid size-8 place-items-center rounded-lg text-[#7d837e] hover:bg-[#eeeee8] hover:text-[#26312b]"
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
