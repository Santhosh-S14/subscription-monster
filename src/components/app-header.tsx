"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarClock, LogOut, Sparkles } from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { ThemeToggle } from "@/components/theme-toggle";
import { createClient } from "@/lib/supabase/client";
import styles from "@/components/app-header.module.css";

export function AppHeader({
  userEmail,
  demoMode,
  renewalCount = 0,
  compact = false,
}: {
  userEmail?: string;
  demoMode: boolean;
  renewalCount?: number;
  compact?: boolean;
}) {
  const pathname = usePathname();

  async function signOut() {
    if (!demoMode) await createClient().auth.signOut();
    window.location.assign("/login");
  }

  return (
    <header className={styles.header}>
      <div className={`mx-auto flex max-w-[1540px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8 ${compact ? "py-2.5" : "py-4"}`}>
        <Link href="/subscriptions" aria-label="Open subscriptions">
          <BrandMark compact inverse />
        </Link>
        <div className="flex items-center gap-2 sm:gap-3">
          {demoMode && (
            <span className={styles.demoBadge}>
              <Sparkles className="size-3" /> Demo mode
            </span>
          )}
          <Link
            href="/subscriptions/renewals"
            className={styles.renewalsLink}
            data-active={pathname === "/subscriptions/renewals"}
            aria-label={
              renewalCount > 0
                ? `Needs attention, ${renewalCount} ${renewalCount === 1 ? "item" : "items"} waiting`
                : "Needs attention"
            }
          >
            <CalendarClock className="size-4" />
            <span className="hidden sm:inline">Needs attention</span>
            {renewalCount > 0 && (
              <span className={styles.count}>{renewalCount}</span>
            )}
          </Link>
          <ThemeToggle inverse />
          <div className="hidden text-right md:block">
            <p className="max-w-44 truncate text-xs font-bold text-white/85">
              {userEmail ?? "Explore the demo"}
            </p>
            <p className="text-[10px] font-semibold text-white/45">CAD · en-CA</p>
          </div>
          <button
            type="button"
            onClick={signOut}
            className={styles.signOut}
            aria-label="Sign out"
          >
            <LogOut className="size-4" />
          </button>
        </div>
      </div>
    </header>
  );
}
