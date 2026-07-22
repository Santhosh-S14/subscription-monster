import type { Category, Subscription } from "@/lib/types";
import { formatCad } from "@/lib/format";

export function SubscriptionPill({
  subscription,
  category,
  onClick,
}: {
  subscription: Subscription;
  category?: Category;
  onClick: () => void;
}) {
  const color = category?.color ?? "#9EA7A0";

  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex w-full items-center gap-2 rounded-lg border px-2 py-1.5 text-left transition hover:-translate-y-0.5 hover:shadow-sm"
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
      <span className="min-w-0 flex-1 truncate text-xs font-bold text-[#26312b]">
        {subscription.name}
      </span>
      <span className="text-[11px] font-bold text-[#59625d]">
        {formatCad(subscription.amount_cents)}
      </span>
    </button>
  );
}
