import { cn } from "@/lib/utils";

export function BrandMark({
  compact = false,
  inverse = false,
  adaptive = false,
}: {
  compact?: boolean;
  inverse?: boolean;
  adaptive?: boolean;
}) {
  return (
    <div className="flex items-center gap-3">
      <div
        className={cn(
          "grid size-10 rotate-[-5deg] place-items-center rounded-[14px] bg-[#b9e86f] text-lg font-black text-[#18392c]",
          !adaptive && "shadow-[0_5px_0_#18392c]",
        )}
        style={
          adaptive
            ? { boxShadow: "0 5px 0 var(--adaptive-brand-shadow)" }
            : undefined
        }
      >
        M
      </div>
      <div className={cn(compact && "hidden sm:block")}>
        <p
          className={cn(
            "text-[15px] font-extrabold tracking-[-0.03em]",
            adaptive
              ? "text-[var(--adaptive-brand-text)]"
              : inverse
                ? "text-white"
                : "text-[var(--app-ink)]",
          )}
        >
          Subscription
        </p>
        <p
          className={cn(
            "-mt-1 text-[15px] font-extrabold tracking-[-0.03em]",
            adaptive
              ? "text-[var(--adaptive-brand-text)]"
              : inverse
                ? "text-white"
                : "text-[var(--app-ink)]",
          )}
        >
          Monster
        </p>
      </div>
    </div>
  );
}
