import { Archive, CalendarDays, List } from "lucide-react";
import { cn } from "@/lib/utils";

export type ViewMode = "calendar" | "list" | "history";

export function ViewToggle({
  value,
  onChange,
}: {
  value: ViewMode;
  onChange: (value: ViewMode) => void;
}) {
  return (
    <div
      className="flex rounded-[13px] border border-[var(--app-border)] bg-[var(--app-surface-soft)] p-1"
      aria-label="Choose dashboard view"
    >
      {([
        ["calendar", CalendarDays, "Calendar"],
        ["list", List, "List"],
        ["history", Archive, "History"],
      ] as const).map(([mode, Icon, label]) => (
        <button
          key={mode}
          type="button"
          onClick={() => onChange(mode)}
          aria-pressed={value === mode}
          className={cn(
            "flex h-9 items-center gap-2 rounded-[9px] px-3 text-sm font-semibold transition",
            value === mode
              ? "bg-[var(--app-surface)] text-[var(--app-ink)] shadow-sm"
              : "text-[var(--app-muted)] hover:text-[var(--app-ink)]",
          )}
        >
          <Icon className="size-4" />
          <span className="hidden sm:inline">{label}</span>
        </button>
      ))}
    </div>
  );
}
