import { Archive, List, ReceiptText } from "lucide-react";
import { cn } from "@/lib/utils";

export type ViewMode = "month" | "list" | "history";

export function ViewToggle({
  value,
  onChange,
}: {
  value: ViewMode;
  onChange: (value: ViewMode) => void;
}) {
  return (
    <div
      className="flex min-w-0 rounded-[13px] border border-[var(--app-border)] bg-[var(--app-surface-soft)] p-0.5 sm:p-1"
      aria-label="Choose dashboard view"
    >
      {([
        ["month", ReceiptText, "Monthly"],
        ["list", List, "List"],
        ["history", Archive, "History"],
      ] as const).map(([mode, Icon, label]) => (
        <button
          key={mode}
          type="button"
          onClick={() => onChange(mode)}
          aria-pressed={value === mode}
          aria-label={label}
          title={label}
          className={cn(
            "flex h-10 min-w-10 flex-auto items-center justify-center gap-1.5 rounded-[9px] px-1.5 whitespace-nowrap transition sm:h-9 sm:gap-2 sm:px-3",
            value === mode
              ? "bg-[var(--app-surface)] text-[var(--app-ink)] shadow-sm"
              : "text-[var(--app-muted)] hover:text-[var(--app-ink)]",
          )}
        >
          <Icon className="size-4 shrink-0 min-[361px]:max-sm:hidden" aria-hidden="true" />
          <span className="text-xs font-semibold max-[360px]:sr-only sm:text-sm">{label}</span>
        </button>
      ))}
    </div>
  );
}
