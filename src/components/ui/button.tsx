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
        "inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d3a2c]/30 disabled:pointer-events-none disabled:opacity-50",
        variant === "primary" &&
          "bg-[#18392c] text-white shadow-[0_8px_20px_rgba(24,57,44,0.16)] hover:bg-[#102b20]",
        variant === "secondary" &&
          "border border-[#deddd5] bg-white text-[#1e2823] hover:bg-[#f5f4ef]",
        variant === "ghost" && "text-[#667068] hover:bg-[#eeeee8]",
        variant === "danger" &&
          "bg-[#fff0ed] text-[#b74232] hover:bg-[#ffe2dc]",
        size === "sm" && "h-9 px-3 text-sm",
        size === "md" && "h-11 px-4 text-sm",
        size === "icon" && "size-10 p-0",
        className,
      )}
      {...props}
    />
  );
}
