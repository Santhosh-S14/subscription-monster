import type { Category, Subscription } from "@/lib/types";
import { formatCad } from "@/lib/format";

export function SubscriptionPill({
  subscription,
  category,
  status,
  kind = "renewal",
  onClick,
}: {
  subscription: Subscription;
  category?: Category;
  status: "posted" | "upcoming";
  kind?: "renewal" | "trial_end" | "access_end";
  onClick: () => void;
}) {
  const color = category?.color ?? "#9EA7A0";

  return (
    <button
      type="button"
      onClick={onClick}
      className={`group flex w-full items-center gap-2 rounded-[13px_13px_13px_5px] border px-2 py-1.5 text-left transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_5px_12px_rgba(31,48,40,0.1)] ${
        status === "posted" ? "opacity-80" : "opacity-100"
      }`}
      style={{ backgroundColor: `${color}1f`, borderColor: `${color}55` }}
      title={`Edit ${subscription.name}`}
    >
      <span
        className="grid size-6 shrink-0 place-items-center rounded-md text-[10px] font-black text-white"
        style={{
          backgroundColor: color,
          backgroundImage: subscription.icon_url
            ? `url(${subscription.icon_url})`
            : undefined,
          backgroundPosition: "center",
          backgroundRepeat: "no-repeat",
          backgroundSize: "cover",
        }}
      >
        {!subscription.icon_url && subscription.name.slice(0, 1).toUpperCase()}
      </span>
      <span className="min-w-0 flex-1 truncate text-xs font-bold text-[var(--app-ink)]">
        {subscription.name}
      </span>
      <span className="flex items-center gap-1.5 text-[10px] font-extrabold text-[var(--app-muted)]">
        <i
          className={`size-1.5 rounded-full ${
            status === "upcoming" ? "bg-[var(--app-upcoming-ink)]" : "bg-[var(--app-success-ink)]"
          }`}
        />
        {kind === "renewal"
          ? formatCad(subscription.amount_cents)
          : kind === "trial_end"
            ? "Trial ends"
            : "Access ends"}
      </span>
    </button>
  );
}
