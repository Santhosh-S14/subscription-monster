import { ArrowDownLeft, ArrowUpRight, RotateCcw } from "lucide-react";
import type { Account, Category, Subscription } from "@/lib/types";
import { formatCad } from "@/lib/format";
import { computeMonthSummary } from "@/lib/subscriptions";
import { FilterPanel } from "@/components/filter-panel";

export function SidebarSummary({
  month,
  filteredSubscriptions,
  allSubscriptions,
  categories,
  accounts,
  selectedCategories,
  selectedAccounts,
  onToggleCategory,
  onToggleAccount,
  onReset,
}: {
  month: Date;
  filteredSubscriptions: Subscription[];
  allSubscriptions: Subscription[];
  categories: Category[];
  accounts: Account[];
  selectedCategories: Set<string>;
  selectedAccounts: Set<string>;
  onToggleCategory: (id: string) => void;
  onToggleAccount: (id: string) => void;
  onReset: () => void;
}) {
  const summary = computeMonthSummary(
    filteredSubscriptions,
    month.getFullYear(),
    month.getMonth(),
  );
  const filtersActive =
    selectedCategories.size !== categories.length ||
    selectedAccounts.size !== accounts.length;

  return (
    <aside className="h-fit rounded-2xl border border-[#deddd5] bg-white p-5 shadow-[0_18px_50px_rgba(39,47,42,0.05)] lg:sticky lg:top-6">
      <div className="border-b border-[#ebe9e2] pb-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-[0.15em] text-[#929791]">
              Scheduled this month
            </p>
            <p className="mt-2 text-3xl font-black tracking-[-0.05em] text-[#18221d]">
              {formatCad(summary.scheduled)}
            </p>
          </div>
          {filtersActive && (
            <button
              type="button"
              onClick={onReset}
              className="flex items-center gap-1 text-[11px] font-bold text-[#568064] hover:text-[#18392c]"
            >
              <RotateCcw className="size-3" /> Reset
            </button>
          )}
        </div>
        <p className="mt-1 text-xs font-semibold text-[#8a908b]">
          {formatCad(summary.averageMonthly)} average per month
        </p>
        <div className="mt-5 grid grid-cols-2 gap-2">
          <div className="rounded-xl bg-[#edf8f1] p-3">
            <span className="mb-2 grid size-7 place-items-center rounded-lg bg-white text-[#27905f] shadow-sm">
              <ArrowDownLeft className="size-3.5" />
            </span>
            <p className="text-[10px] font-bold uppercase tracking-wide text-[#69917a]">
              Est. posted
            </p>
            <p className="mt-1 text-sm font-black text-[#276a4a]">
              {formatCad(summary.estimatedPosted)}
            </p>
          </div>
          <div className="rounded-xl bg-[#eef4ff] p-3">
            <span className="mb-2 grid size-7 place-items-center rounded-lg bg-white text-[#3976d2] shadow-sm">
              <ArrowUpRight className="size-3.5" />
            </span>
            <p className="text-[10px] font-bold uppercase tracking-wide text-[#6f84ad]">
              Upcoming
            </p>
            <p className="mt-1 text-sm font-black text-[#3764a9]">
              {formatCad(summary.upcoming)}
            </p>
          </div>
        </div>
      </div>

      <div className="mt-5 space-y-6">
        <FilterPanel
          title="Categories"
          items={categories}
          selected={selectedCategories}
          subscriptions={allSubscriptions}
          kind="category"
          onToggle={onToggleCategory}
        />
        <FilterPanel
          title="Accounts"
          items={accounts}
          selected={selectedAccounts}
          subscriptions={allSubscriptions}
          kind="account"
          onToggle={onToggleAccount}
        />
      </div>
    </aside>
  );
}
