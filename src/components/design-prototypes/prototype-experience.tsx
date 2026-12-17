import type { CSSProperties } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  List,
  Plus,
  Route,
  ShieldCheck,
  TicketCheck,
} from "lucide-react";
import styles from "./prototype-experience.module.css";

export const prototypeIds = ["1", "2", "3", "4", "5"] as const;
export type PrototypeId = (typeof prototypeIds)[number];
type PrototypeView = "subscriptions" | "renewals";

export function isPrototypeId(value: string): value is PrototypeId {
  return prototypeIds.includes(value as PrototypeId);
}

const concepts: Record<
  PrototypeId,
  { name: string; shortName: string; className: string; note: string }
> = {
  "1": {
    name: "Forest Ledger",
    shortName: "Ledger",
    className: "forest",
    note: "The closest evolution of the current calendar.",
  },
  "2": {
    name: "Night Transit",
    shortName: "Transit",
    className: "transit",
    note: "Every renewal is a stop on the monthly route.",
  },
  "3": {
    name: "Receipt Roll",
    shortName: "Receipts",
    className: "receipt",
    note: "A tactile record of what landed and what comes next.",
  },
  "4": {
    name: "Card Cabinet",
    shortName: "Cards",
    className: "cabinet",
    note: "A light personal organizer built around billing weeks.",
  },
  "5": {
    name: "Quiet Signal",
    shortName: "Quiet",
    className: "quiet",
    note: "A calm interface where only important items use color.",
  },
};

const charges = [
  { day: 2, name: "Notion", amount: "$13.50", category: "Software", tone: "blue" },
  { day: 5, name: "Figma", amount: "$22.00", category: "Software", tone: "blue" },
  { day: 11, name: "Netflix", amount: "$24.99", category: "Entertainment", tone: "coral" },
  { day: 14, name: "Adobe CC", amount: "$77.99", category: "Software", tone: "violet" },
  { day: 18, name: "Vercel Pro", amount: "$27.00", category: "Cloud", tone: "mint" },
  { day: 24, name: "Spotify", amount: "$12.69", category: "Entertainment", tone: "coral" },
  { day: 29, name: "1Password", amount: "$47.88", category: "Security", tone: "amber" },
] as const;

const runwayItems = [
  { name: "Netflix", days: 1, amount: "$24.99", decision: false },
  { name: "Adobe CC", days: 4, amount: "$77.99", decision: false },
  { name: "Vercel", days: 8, amount: "$27.00", decision: false },
  { name: "Spotify", days: 14, amount: "$12.69", decision: false },
  { name: "1Password", days: 19, amount: "$47.88", decision: true },
  { name: "Notion", days: 23, amount: "$13.50", decision: false },
  { name: "Figma", days: 26, amount: "$22.00", decision: false },
] as const;

const weekDays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const calendarCells = Array.from({ length: 42 }, (_, index) => {
  if (index < 6) return { label: 26 + index, current: false };
  if (index <= 36) return { label: index - 5, current: true };
  return { label: index - 36, current: false };
});

function PrototypeSwitcher({ active }: { active: PrototypeId }) {
  return (
    <nav className={styles.switcher} aria-label="Switch design prototype">
      <span>Design</span>
      {prototypeIds.map((id) => (
        <Link key={id} href={`/${id}`} data-active={id === active}>
          {id}
          <span>{concepts[id].shortName}</span>
        </Link>
      ))}
    </nav>
  );
}

function PrototypeHeader({ concept, view }: { concept: PrototypeId; view: PrototypeView }) {
  const meta = concepts[concept];
  return (
    <>
      <header className={styles.header}>
        <Link className={styles.brand} href={`/${concept}`}>
          <span>M</span>
          <strong>Subscription Monster</strong>
        </Link>
        <nav className={styles.viewNav} aria-label={`${meta.name} views`}>
          <Link href={`/${concept}`} data-active={view === "subscriptions"}>
            <CalendarDays /> Calendar
          </Link>
          <Link href={`/${concept}/renewals`} data-active={view === "renewals"}>
            <Clock3 /> Renewals <i>1</i>
          </Link>
        </nav>
        <button className={styles.addButton} type="button">
          <Plus /> <span>Add subscription</span>
        </button>
      </header>
      <PrototypeSwitcher active={concept} />
    </>
  );
}

function DecisionBanner({ concept }: { concept: PrototypeId }) {
  return (
    <Link className={styles.decisionBanner} href={`/${concept}/renewals`}>
      <span className={styles.decisionIcon}>
        {concept === "2" ? <Route /> : concept === "3" ? <TicketCheck /> : <Clock3 />}
      </span>
      <span className={styles.decisionCopy}>
        <strong>{concept === "2" ? "Next stop: 1Password" : "1 renewal decision waiting"}</strong>
        <small>Review before the $47.88 charge on August 29</small>
      </span>
      <span className={styles.reviewAction}>Review <ArrowRight /></span>
    </Link>
  );
}

function MonthHeading({ eyebrow = "Your recurring calendar" }: { eyebrow?: string }) {
  return (
    <div className={styles.monthHeading}>
      <div>
        <p>{eyebrow}</p>
        <h1>August 2026</h1>
      </div>
      <div className={styles.monthControls}>
        <button type="button" aria-label="Previous month"><ChevronLeft /></button>
        <span>Today</span>
        <button type="button" aria-label="Next month"><ChevronRight /></button>
      </div>
    </div>
  );
}

function CalendarGrid({ compact = false }: { compact?: boolean }) {
  return (
    <section className={styles.calendar} data-compact={compact} aria-label="August 2026 subscription calendar">
      <div className={styles.weekDays}>
        {weekDays.map((day) => <span key={day}>{day}</span>)}
      </div>
      <div className={styles.calendarCells}>
        {calendarCells.map((cell, index) => {
          const charge = cell.current ? charges.find((item) => item.day === cell.label) : undefined;
          return (
            <div className={styles.calendarCell} data-outside={!cell.current} key={`${cell.label}-${index}`}>
              <span className={styles.dayNumber}>{cell.label}</span>
              {charge && (
                <div className={styles.charge} data-tone={charge.tone}>
                  <i>{charge.name.slice(0, 1)}</i>
                  <span><strong>{charge.name}</strong><small>{charge.amount}</small></span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

function SummaryPanel() {
  return (
    <aside className={styles.summary}>
      <p>This month</p>
      <strong>$226.05</strong>
      <small>$182.16 monthly average</small>
      <div className={styles.progress}><span /></div>
      <div className={styles.summarySplit}>
        <span><small>Posted</small><strong>$35.50</strong></span>
        <span><small>Coming</small><strong>$190.55</strong></span>
      </div>
      <div className={styles.filterList}>
        <p>Categories</p>
        <span><i data-tone="blue" /> Software <b>$113.49</b></span>
        <span><i data-tone="coral" /> Entertainment <b>$37.68</b></span>
        <span><i data-tone="mint" /> Cloud hosting <b>$27.00</b></span>
        <span><i data-tone="amber" /> Security <b>$3.99</b></span>
      </div>
    </aside>
  );
}

function StandardCalendarLayout({ concept }: { concept: PrototypeId }) {
  return (
    <>
      <MonthHeading eyebrow={concept === "2" ? "Monthly service map" : undefined} />
      <DecisionBanner concept={concept} />
      {concept === "2" && <TransitLine />}
      <div className={styles.dashboardGrid}>
        <CalendarGrid />
        <SummaryPanel />
      </div>
    </>
  );
}

function TransitLine() {
  return (
    <section className={styles.transitLine} aria-label="Upcoming renewal route">
      <div className={styles.transitTrack} />
      {runwayItems.slice(0, 5).map((item) => (
        <div
          className={styles.transitStop}
          data-decision={item.decision || undefined}
          key={item.name}
          style={{ "--position": `${5 + (item.days / 21) * 90}%` } as CSSProperties}
        >
          <i />
          <span>{item.name}<small>{item.days}d</small></span>
        </div>
      ))}
    </section>
  );
}

function ReceiptLayout({ concept }: { concept: PrototypeId }) {
  return (
    <>
      <MonthHeading eyebrow="August charge roll" />
      <DecisionBanner concept={concept} />
      <div className={styles.receiptGrid}>
        <section className={styles.receiptRoll}>
          <header><span>Date</span><span>Subscription</span><span>Amount</span></header>
          {charges.map((charge) => (
            <article key={charge.name}>
              <time>Aug {String(charge.day).padStart(2, "0")}</time>
              <span><i>{charge.name.slice(0, 1)}</i><strong>{charge.name}</strong><small>{charge.category}</small></span>
              <b>{charge.amount}</b>
              <em>{charge.day < 11 ? "Posted" : "Upcoming"}</em>
            </article>
          ))}
          <footer><span>7 recurring charges</span><strong>$226.05</strong></footer>
        </section>
        <div className={styles.receiptAside}>
          <CalendarGrid compact />
          <SummaryPanel />
        </div>
      </div>
    </>
  );
}

function CabinetLayout({ concept }: { concept: PrototypeId }) {
  const weeks = [
    { label: "Aug 02 — 08", items: charges.filter((item) => item.day <= 8) },
    { label: "Aug 09 — 15", items: charges.filter((item) => item.day >= 9 && item.day <= 15) },
    { label: "Aug 16 — 22", items: charges.filter((item) => item.day >= 16 && item.day <= 22) },
    { label: "Aug 23 — 29", items: charges.filter((item) => item.day >= 23) },
  ];
  return (
    <>
      <MonthHeading eyebrow="Filed by billing week" />
      <div className={styles.cabinetTabs}>
        {['All charges', 'Software', 'Entertainment', 'Accounts'].map((item, index) => (
          <button data-active={index === 0} type="button" key={item}>{item}</button>
        ))}
      </div>
      <DecisionBanner concept={concept} />
      <div className={styles.cabinetGrid}>
        <section className={styles.weekCards}>
          {weeks.map((week, weekIndex) => (
            <article className={styles.weekCard} key={week.label} style={{ "--week": weekIndex } as CSSProperties}>
              <header><span>Week {weekIndex + 1}</span><strong>{week.label}</strong></header>
              <div>
                {week.items.map((item) => (
                  <button type="button" className={styles.indexCard} data-tone={item.tone} key={item.name}>
                    <i>{String(item.day).padStart(2, '0')}</i>
                    <span><strong>{item.name}</strong><small>{item.category}</small></span>
                    <b>{item.amount}</b>
                  </button>
                ))}
              </div>
            </article>
          ))}
        </section>
        <SummaryPanel />
      </div>
    </>
  );
}

function QuietLayout({ concept }: { concept: PrototypeId }) {
  return (
    <div className={styles.quietWrap}>
      <MonthHeading eyebrow="Seven charges this month" />
      <div className={styles.quietTotal}><span>Scheduled</span><strong>$226.05</strong></div>
      <DecisionBanner concept={concept} />
      <CalendarGrid />
      <div className={styles.quietFooter}>
        <span><i /> $35.50 posted</span>
        <span><i /> $190.55 still coming</span>
        <button type="button">Open filters <List /></button>
      </div>
    </div>
  );
}

function Runway({ concept }: { concept: PrototypeId }) {
  return (
    <section className={styles.runway} aria-label="Thirty day renewal runway">
      <header><strong>{concept === "2" ? "Renewal line R30" : "Renewal runway"}</strong><span>7 scheduled</span></header>
      <div className={styles.runwayTrack} />
      {runwayItems.map((item) => (
        <div
          className={styles.runwayStop}
          data-decision={item.decision || undefined}
          key={item.name}
          style={{ "--position": `${5 + (item.days / 30) * 90}%` } as CSSProperties}
        >
          <span>{item.name}</span><i /><small>{item.days}d</small>
        </div>
      ))}
      <div className={styles.runwayTicks}><span>Today</span><span>7d</span><span>14d</span><span>21d</span><span>30d</span></div>
    </section>
  );
}

function DecisionCard({ concept }: { concept: PrototypeId }) {
  return (
    <article className={styles.decisionCard}>
      <div className={styles.serviceMark}>1</div>
      <div className={styles.decisionDetails}>
        <p>Annual renewal · in 19 days</p>
        <h2>Keep 1Password?</h2>
        <span>$47.88 renews on August 29. Make a decision before the charge.</span>
      </div>
      <div className={styles.decisionButtons}>
        <button type="button"><Check /> Keep it</button>
        <button type="button">Plan cancellation</button>
        <button type="button"><Clock3 /> Remind later</button>
      </div>
      {concept === "3" && <div className={styles.paidStamp}>Decision slip</div>}
    </article>
  );
}

function ComingUp() {
  return (
    <aside className={styles.comingUp}>
      <header><span>Coming up</span><small>Next 30 days</small></header>
      {runwayItems.filter((item) => !item.decision).slice(0, 5).map((item) => (
        <div key={item.name}>
          <i>{item.name.slice(0, 1)}</i>
          <span><strong>{item.name}</strong><small>In {item.days} days</small></span>
          <b>{item.amount}</b>
        </div>
      ))}
    </aside>
  );
}

function RenewalsView({ concept }: { concept: PrototypeId }) {
  return (
    <>
      <Link className={styles.backLink} href={`/${concept}`}><ArrowLeft /> Back to calendar</Link>
      <div className={styles.renewalHeading}>
        <p>Your next 30 days</p>
        <h1>{concept === "2" ? "Every charge has a next stop." : concept === "5" ? "One decision needs you." : "Decide before the charge."}</h1>
        <span>Routine renewals stay visible. Annual plans and trials wait here until you decide.</span>
      </div>
      <Runway concept={concept} />
      <div className={styles.renewalGrid}>
        <section>
          <div className={styles.sectionHeading}><h2>Needs a decision</h2><span>1 waiting</span></div>
          <DecisionCard concept={concept} />
        </section>
        <ComingUp />
      </div>
    </>
  );
}

function SubscriptionsView({ concept }: { concept: PrototypeId }) {
  if (concept === "3") return <ReceiptLayout concept={concept} />;
  if (concept === "4") return <CabinetLayout concept={concept} />;
  if (concept === "5") return <QuietLayout concept={concept} />;
  return <StandardCalendarLayout concept={concept} />;
}

export function PrototypeExperience({ concept, view }: { concept: PrototypeId; view: PrototypeView }) {
  const meta = concepts[concept];
  return (
    <main className={`${styles.prototype} ${styles[meta.className]}`}>
      <div className={styles.atmosphere} aria-hidden="true" />
      <PrototypeHeader concept={concept} view={view} />
      <div className={styles.content}>
        <div className={styles.conceptNote}>
          <span>Concept {concept} · {meta.name}</span>
          <p>{meta.note}</p>
        </div>
        {view === "subscriptions" ? <SubscriptionsView concept={concept} /> : <RenewalsView concept={concept} />}
      </div>
      <footer className={styles.footer}>
        <span><ShieldCheck /> Static design prototype</span>
        <Link href={concept === "5" ? "/1" : `/${Number(concept) + 1}`}>
          Next concept <ArrowRight />
        </Link>
      </footer>
    </main>
  );
}
