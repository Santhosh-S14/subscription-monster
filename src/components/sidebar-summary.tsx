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
  const postedRatio = summary.scheduled
    ? Math.min(100, (summary.estimatedPosted / summary.scheduled) * 100)
    : 0;

  return (
    <aside className="relative h-fit overflow-hidden rounded-[20px] border border-[var(--app-border)] bg-[var(--app-surface)] p-5 shadow-[0_18px_50px_color-mix(in_srgb,var(--app-ink)_7%,transparent)] lg:sticky lg:top-6">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-16 -top-20 size-48 rounded-full border border-[#c4f36a]/50 bg-[#c4f36a]/12"
      />
      <div className="relative border-b border-[var(--app-border-soft)] pb-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-mono text-[9px] font-extrabold uppercase tracking-[0.15em] text-[var(--app-subtle)]">
              This month
            </p>
            <p className="mt-2 font-['Bodoni_72','Bodoni_MT',Georgia,serif] text-[42px] font-semibold leading-none tracking-[-0.055em] text-[var(--app-ink)]">
              {formatCad(summary.scheduled)}
            </p>
          </div>
          {filtersActive && (
            <button
              type="button"
              onClick={onReset}
              className="flex items-center gap-1 font-mono text-[9px] font-bold uppercase tracking-wide text-[var(--app-link)] hover:text-[var(--app-ink)]"
            >
              <RotateCcw className="size-3" /> Reset
            </button>
          )}
        </div>
        <p className="mt-1 text-[11px] font-semibold text-[var(--app-muted)]">
          {formatCad(summary.averageMonthly)} average per month
        </p>
        <div className="mt-5 h-1.5 overflow-hidden rounded-full bg-[var(--app-border-soft)]">
          <div
            className="h-full rounded-full bg-[#4a9c70] transition-[width] duration-500"
            style={{ width: `${postedRatio}%` }}
          />
        </div>
        <div className="mt-2 flex justify-between font-mono text-[8px] font-bold uppercase tracking-wide text-[var(--app-subtle)]">
          <span>Posted</span>
          <span>Still coming</span>
        </div>
        <div className="mt-5 grid grid-cols-2 gap-2">
          <div className="rounded-[14px_14px_14px_6px] border border-[var(--app-success-border)] bg-[var(--app-success-bg)] p-3">
            <span className="mb-2 grid size-7 place-items-center rounded-[9px] bg-[var(--app-surface-raised)] text-[var(--app-success-ink)] shadow-sm">
              <ArrowDownLeft className="size-3.5" />
            </span>
            <p className="text-[10px] font-bold uppercase tracking-wide text-[var(--app-success-ink)] opacity-80">
              Posted
            </p>
            <p className="mt-1 text-sm font-black text-[var(--app-success-ink)]">
              {formatCad(summary.estimatedPosted)}
            </p>
          </div>
          <div className="rounded-[14px_14px_14px_6px] border border-[color-mix(in_srgb,var(--app-upcoming-ink)_28%,transparent)] bg-[var(--app-upcoming-bg)] p-3">
            <span className="mb-2 grid size-7 place-items-center rounded-[9px] bg-[var(--app-surface-raised)] text-[var(--app-upcoming-ink)] shadow-sm">
              <ArrowUpRight className="size-3.5" />
            </span>
            <p className="text-[10px] font-bold uppercase tracking-wide text-[var(--app-upcoming-ink)] opacity-80">
              Upcoming
            </p>
            <p className="mt-1 text-sm font-black text-[var(--app-upcoming-ink)]">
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
