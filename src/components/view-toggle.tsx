import { CalendarDays, List } from "lucide-react";
import { cn } from "@/lib/utils";

export type ViewMode = "calendar" | "list";

export function ViewToggle({
  value,
  onChange,
}: {
  value: ViewMode;
  onChange: (value: ViewMode) => void;
}) {
  return (
    <div
      className="flex rounded-xl border border-[#deddd5] bg-[#f4f3ee] p-1"
      aria-label="Choose dashboard view"
    >
      {([
        ["calendar", CalendarDays, "Calendar"],
        ["list", List, "List"],
      ] as const).map(([mode, Icon, label]) => (
        <button
          key={mode}
          type="button"
          onClick={() => onChange(mode)}
          aria-pressed={value === mode}
          className={cn(
            "flex h-9 items-center gap-2 rounded-lg px-3 text-sm font-semibold transition",
            value === mode
              ? "bg-white text-[#18221d] shadow-sm"
              : "text-[#7c827d] hover:text-[#18221d]",
          )}
        >
          <Icon className="size-4" />
          <span className="hidden sm:inline">{label}</span>
        </button>
      ))}
    </div>
  );
}
