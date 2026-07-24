import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Check, ShieldCheck } from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { ThemeToggle } from "@/components/theme-toggle";
import styles from "./page.module.css";

export const metadata: Metadata = {
  title: "Your subscriptions, on one calendar",
  description:
    "Add recurring charges manually, see them on a clean monthly calendar, and know what has charged and what is still coming.",
};

const charges = [
  { day: "03", name: "iCloud+", amount: "$3.99" },
  { day: "11", name: "Spotify", amount: "$12.99" },
  { day: "18", name: "Figma", amount: "$20.00" },
  { day: "26", name: "Netflix", amount: "$16.49" },
];

export default function Home() {
  return (
    <main className={styles.page}>
      <div className={styles.grain} aria-hidden="true" />
      <nav className={styles.nav} aria-label="Primary navigation">
        <Link href="/" aria-label="Subscription Monster home">
          <BrandMark adaptive />
        </Link>
        <div className={styles.navActions}>
          <ThemeToggle />
          <Link className={styles.signIn} href="/login">
            Sign in <ArrowUpRight aria-hidden="true" />
          </Link>
        </div>
      </nav>

      <section className={styles.hero}>
        <div className={styles.copy}>
          <p className={styles.eyebrow}>
            <span aria-hidden="true">●</span> Your recurring charges, in order
          </p>
          <h1>
            Your subscriptions.
            <span>One clear calendar.</span>
          </h1>
          <p className={styles.lede}>
            Add each subscription once. See what has charged, what is coming
            next, and what the month costs—without connecting a bank account.
          </p>
          <div className={styles.actions}>
            <Link className={styles.primaryCta} href="/subscriptions">
              Open your calendar <ArrowRight aria-hidden="true" />
            </Link>
            <Link className={styles.secondaryCta} href="/login">
              Create an account
            </Link>
          </div>
          <div className={styles.notes}>
            <span><Check aria-hidden="true" /> Manual entry</span>
            <span><Check aria-hidden="true" /> CAD by default</span>
            <span><Check aria-hidden="true" /> No bank connection</span>
          </div>
        </div>

        <div className={styles.specimen} aria-label="Example July subscription calendar">
          <div className={styles.specimenTop}>
            <span>Month / 07</span>
            <strong>July</strong>
            <span>CAD</span>
          </div>
          <div className={styles.calendar}>
            <div className={styles.week}>
              {["S", "M", "T", "W", "T", "F", "S"].map((day, index) => (
                <span key={`${day}-${index}`}>{day}</span>
              ))}
            </div>
            <div className={styles.days} aria-hidden="true">
              {Array.from({ length: 35 }, (_, index) => {
                const day = index - 1;
                return <span key={index}>{day >= 1 && day <= 31 ? day : ""}</span>;
              })}
            </div>
            <div className={styles.route} aria-hidden="true" />
            {charges.map((charge, index) => (
              <div
                className={styles.charge}
                style={{ "--i": index } as React.CSSProperties}
                key={charge.name}
              >
                <b>{charge.day}</b>
                <span>{charge.name}</span>
                <strong>{charge.amount}</strong>
              </div>
            ))}
          </div>
          <footer className={styles.specimenFooter}>
            <span>4 recurring charges</span>
            <strong>$53.47 this month</strong>
          </footer>
        </div>
      </section>

      <footer className={styles.footer}>
        <div>
          <ShieldCheck aria-hidden="true" />
          <p>
            <strong>Private by design.</strong>
            Your subscription data stays scoped to your account.
          </p>
        </div>
        <p className={styles.footerLine}>Add it. See it. Stay ahead of it.</p>
      </footer>
    </main>
  );
}
