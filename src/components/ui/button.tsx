import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md" | "icon";
};

export function Button({
  className,
  variant = "primary",
  size = "md",
  ...props
}: ButtonProps) {
  return (
    <button
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color-mix(in_srgb,var(--app-accent)_55%,transparent)] disabled:pointer-events-none disabled:opacity-50",
        variant === "primary" &&
          "bg-[var(--app-brand)] text-white shadow-[0_8px_20px_color-mix(in_srgb,var(--app-brand)_28%,transparent)] hover:bg-[var(--app-brand-deep)]",
        variant === "secondary" &&
          "border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-ink)] hover:bg-[var(--app-hover)]",
        variant === "ghost" && "text-[var(--app-muted)] hover:bg-[var(--app-hover)]",
        variant === "danger" &&
          "bg-[var(--app-danger-bg)] text-[var(--app-danger-ink)] hover:brightness-95",
        size === "sm" && "h-9 px-3 text-sm",
        size === "md" && "h-11 px-4 text-sm",
        size === "icon" && "size-10 p-0",
        className,
      )}
      {...props}
    />
  );
}
