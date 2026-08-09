import { Check } from "lucide-react";
import type { Account, Category, Subscription } from "@/lib/types";
import { formatCad } from "@/lib/format";
import { monthlyEquivalent } from "@/lib/subscriptions";

type FilterItem = Category | Account;

export function FilterPanel({
  title,
  items,
  selected,
  subscriptions,
  kind,
  onToggle,
}: {
  title: string;
  items: FilterItem[];
  selected: Set<string>;
  subscriptions: Subscription[];
  kind: "category" | "account";
  onToggle: (id: string) => void;
}) {
  return (
    <section>
      <div className="mb-3 flex items-center justify-between">
        <h3 className="font-mono text-[9px] font-extrabold uppercase tracking-[0.16em] text-[var(--app-subtle)]">
          {title}
        </h3>
        <span className="font-mono text-[8px] font-semibold uppercase tracking-wide text-[var(--app-faint)]">Avg/mo</span>
      </div>
      <div className="space-y-1">
        {items.map((item) => {
          const active = selected.has(item.id);
          const total = subscriptions
            .filter((subscription) =>
              subscription.is_active &&
              ["trial", "active"].includes(subscription.lifecycle_status) &&
              (kind === "category"
                ? subscription.category_id === item.id
                : subscription.account_id === item.id),
            )
            .reduce((sum, subscription) => sum + monthlyEquivalent(subscription), 0);
          const color = "color" in item ? item.color : "#A6AEA8";

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onToggle(item.id)}
              className="flex w-full items-center gap-2.5 rounded-[11px] px-2 py-2 text-left transition hover:bg-[var(--app-hover)]"
            >
              <span
                className={`grid size-4 shrink-0 place-items-center rounded-[5px] border transition ${
                  active ? "border-transparent" : "border-[var(--app-border)] bg-[var(--app-input)]"
                }`}
                style={active ? { backgroundColor: color } : undefined}
              >
                {active && <Check className="size-3 text-white" strokeWidth={3} />}
              </span>
              <span className="min-w-0 flex-1 truncate text-xs font-semibold text-[var(--app-ink-soft)]">
                {item.name}
              </span>
              <span className="text-[11px] font-bold text-[var(--app-muted)]">
                {formatCad(Math.round(total))}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
