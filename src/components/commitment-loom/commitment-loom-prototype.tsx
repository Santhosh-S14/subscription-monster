"use client";

import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  BellRing,
  Check,
  ChevronDown,
  CircleDollarSign,
  Clock3,
  ExternalLink,
  Moon,
  Pause,
  Plus,
  Search,
  Scissors,
  Sun,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import styles from "./commitment-loom-prototype.module.css";

type View = "timeline" | "renewals";
type MarkerKind = "posted" | "upcoming" | "decision" | "price";
type ServiceGroup = "attention" | "this-month" | "later" | "annual";

type Service = {
  id: string;
  name: string;
  cadence: string;
  amount: number;
  color: string;
  initials: string;
  next: string;
  days: number;
  status: MarkerKind;
  annual?: boolean;
  previousAmount?: number;
  category: string;
  account: string;
};

const services: Service[] = [
  {
    id: "netflix",
    name: "Netflix",
    cadence: "Monthly",
    amount: 23.09,
    color: "#e65a50",
    initials: "N",
    next: "Aug 24",
    days: 1,
    status: "upcoming",
    category: "Entertainment",
    account: "Visa",
  },
  {
    id: "notion",
    name: "Notion",
    cadence: "Monthly",
    amount: 14.5,
    color: "#7258b6",
    initials: "Nt",
    next: "Aug 26",
    days: 3,
    status: "upcoming",
    category: "Productivity",
    account: "Mastercard",
  },
  {
    id: "adobe",
    name: "Adobe Photography",
    cadence: "Monthly",
    amount: 16.99,
    color: "#c44d54",
    initials: "Ad",
    next: "Aug 28",
    days: 5,
    status: "upcoming",
    category: "Creative",
    account: "Visa",
  },
  {
    id: "vercel",
    name: "Vercel",
    cadence: "Monthly",
    amount: 27.39,
    color: "#202b35",
    initials: "V",
    next: "Aug 31",
    days: 8,
    status: "upcoming",
    category: "Developer",
    account: "Mastercard",
  },
  {
    id: "spotify",
    name: "Spotify",
    cadence: "Monthly · price changed",
    amount: 13.99,
    previousAmount: 12.69,
    color: "#238667",
    initials: "S",
    next: "Aug 27",
    days: 4,
    status: "price",
    category: "Entertainment",
    account: "Visa",
  },
  {
    id: "onepassword",
    name: "1Password",
    cadence: "Annual · decision needed",
    amount: 47.88,
    color: "#3155c6",
    initials: "1P",
    next: "Aug 30",
    days: 7,
    status: "decision",
    annual: true,
    category: "Productivity",
    account: "Visa",
  },
  {
    id: "icloud",
    name: "iCloud+",
    cadence: "Monthly",
    amount: 3.99,
    color: "#5d83d6",
    initials: "iC",
    next: "Sep 18",
    days: 26,
    status: "upcoming",
    category: "Cloud",
    account: "Apple Pay",
  },
  {
    id: "chatgpt",
    name: "ChatGPT Plus",
    cadence: "Monthly",
    amount: 27,
    color: "#277a70",
    initials: "AI",
    next: "Sep 23",
    days: 31,
    status: "upcoming",
    category: "Productivity",
    account: "Mastercard",
  },
  {
    id: "youtube",
    name: "YouTube Premium",
    cadence: "Monthly",
    amount: 14.99,
    color: "#d44940",
    initials: "YT",
    next: "Sep 28",
    days: 36,
    status: "upcoming",
    category: "Entertainment",
    account: "Visa",
  },
  {
    id: "copilot",
    name: "GitHub Copilot",
    cadence: "Monthly",
    amount: 13.5,
    color: "#4b5968",
    initials: "GH",
    next: "Oct 5",
    days: 43,
    status: "upcoming",
    category: "Developer",
    account: "Mastercard",
  },
  {
    id: "dropbox",
    name: "Dropbox",
    cadence: "Monthly",
    amount: 15.99,
    color: "#3974cf",
    initials: "Db",
    next: "Oct 12",
    days: 50,
    status: "upcoming",
    category: "Cloud",
    account: "Visa",
  },
  {
    id: "nintendo",
    name: "Nintendo Switch Online",
    cadence: "Annual",
    amount: 24.99,
    color: "#dc554d",
    initials: "NS",
    next: "Oct 27",
    days: 65,
    status: "upcoming",
    annual: true,
    category: "Entertainment",
    account: "Mastercard",
  },
  {
    id: "todoist",
    name: "Todoist Pro",
    cadence: "Annual",
    amount: 48,
    color: "#d85a4f",
    initials: "Td",
    next: "Nov 9",
    days: 78,
    status: "upcoming",
    annual: true,
    category: "Productivity",
    account: "Visa",
  },
  {
    id: "carrd",
    name: "Carrd Pro",
    cadence: "Annual",
    amount: 25,
    color: "#7182c9",
    initials: "Cr",
    next: "Dec 11",
    days: 110,
    status: "upcoming",
    annual: true,
    category: "Developer",
    account: "Mastercard",
  },
  {
    id: "calm",
    name: "Calm",
    cadence: "Annual",
    amount: 76.99,
    color: "#487aa0",
    initials: "C",
    next: "Jan 20",
    days: 150,
    status: "upcoming",
    annual: true,
    category: "Wellness",
    account: "Apple Pay",
  },
];

const groupMeta: Array<{ id: ServiceGroup; label: string; description: string }> = [
  { id: "attention", label: "Needs attention", description: "Price changes and renewal decisions" },
  { id: "this-month", label: "August charges", description: "Everything still charging this month" },
];

function getServiceGroup(service: Service): ServiceGroup {
  if (service.status === "decision" || service.status === "price") return "attention";
  if (service.annual) return "annual";
  if (service.days <= 8) return "this-month";
  return "later";
}

const formatCad = (amount: number) =>
  new Intl.NumberFormat("en-CA", {
    style: "currency",
    currency: "CAD",
  }).format(amount);

const monthLabels = ["AUG 23", "AUG 25", "AUG 27", "AUG 29", "AUG 31"];

function Brand() {
  return (
    <Link className={styles.brand} href="/loom" aria-label="Subscription Monster prototype home">
      <span className={styles.brandMark} aria-hidden="true">
        <span />
        <span />
        <span />
      </span>
      <span>
        Subscription <strong>Monster</strong>
      </span>
    </Link>
  );
}

function PrototypeHeader({
  view,
  dark,
  onToggleTheme,
  onAdd,
}: {
  view: View;
  dark: boolean;
  onToggleTheme: () => void;
  onAdd: () => void;
}) {
  return (
    <header className={styles.header}>
      <Brand />
      <nav className={styles.primaryNav} aria-label="Prototype navigation">
        <Link data-active={view === "timeline"} href="/loom">
          Loom
        </Link>
        <Link data-active={view === "renewals"} href="/loom/renewals">
          Renewals <span className={styles.navCount}>1</span>
        </Link>
      </nav>
      <div className={styles.headerActions}>
        <button
          className={styles.iconButton}
          type="button"
          onClick={onToggleTheme}
          aria-label={`Switch to ${dark ? "light" : "dark"} prototype theme`}
        >
          {dark ? <Sun size={17} /> : <Moon size={17} />}
        </button>
        <Link className={styles.backToApp} href="/subscriptions">
          Current app <ExternalLink size={13} />
        </Link>
        <button className={styles.addButton} type="button" onClick={onAdd}>
          <Plus size={16} /> Add subscription
        </button>
      </div>
    </header>
  );
}

function Marker({ service, selected, onSelect }: { service: Service; selected: boolean; onSelect: () => void }) {
  const markerLabel = `${service.name}, ${formatCad(service.amount)}, ${service.next}`;
  return (
    <button
      className={`${styles.marker} ${styles[`marker_${service.status}`]} ${selected ? styles.markerSelected : ""}`}
      style={{ "--marker-color": service.color } as React.CSSProperties}
      type="button"
      onClick={onSelect}
      aria-label={markerLabel}
    >
      <span className={styles.markerCore}>{service.initials}</span>
      {service.status === "decision" && <span className={styles.decisionOrbit} aria-hidden="true" />}
      {service.status === "price" && <span className={styles.priceDelta}>+10%</span>}
    </button>
  );
}

function TimelineDetail({ service }: { service: Service }) {
  const yearly = service.amount * (service.annual ? 1 : 12);
  return (
    <aside className={styles.detailPanel} aria-live="polite">
      <div className={styles.detailTopline}>
        <span className={styles.serviceAvatar} style={{ background: service.color }}>
          {service.initials}
        </span>
        <span className={styles.detailState}>{service.status === "decision" ? "Decision pending" : "Selected thread"}</span>
      </div>
      <h2>{service.name}</h2>
      <p className={styles.detailCadence}>{service.cadence}</p>
      <div className={styles.detailAmount}>
        <strong>{formatCad(service.amount)}</strong>
        <span>{service.annual ? "per year" : "per month"}</span>
      </div>
      <dl className={styles.detailFacts}>
        <div>
          <dt>Next charge</dt>
          <dd>{service.next}</dd>
        </div>
        <div>
          <dt>12-month cost</dt>
          <dd>{formatCad(yearly)}</dd>
        </div>
      </dl>
      {service.previousAmount && (
        <div className={styles.changeNote}>
          <span><ArrowRight size={15} /> Price changed</span>
          <strong>{formatCad(service.previousAmount)} → {formatCad(service.amount)}</strong>
          <p>This adds {formatCad((service.amount - service.previousAmount) * 12)} over the next year.</p>
        </div>
      )}
      {service.status === "decision" ? (
        <Link className={styles.panelCta} href="/loom/renewals">
          Review renewal <ArrowRight size={15} />
        </Link>
      ) : (
        <button className={styles.panelCta} type="button">
          View subscription <ArrowRight size={15} />
        </button>
      )}
    </aside>
  );
}

function TimelineView({ onAdd }: { onAdd: () => void }) {
  const [selectedId, setSelectedId] = useState("onepassword");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All categories");
  const [account, setAccount] = useState("All accounts");

  const monthServices = useMemo(() => services.filter((service) => service.days <= 8), []);
  const categoryOptions = useMemo(
    () => ["All categories", ...Array.from(new Set(monthServices.map((service) => service.category))).sort()],
    [monthServices],
  );
  const accountOptions = useMemo(
    () => ["All accounts", ...Array.from(new Set(monthServices.map((service) => service.account))).sort()],
    [monthServices],
  );
  const visibleServices = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return monthServices.filter((service) => {
      const matchesQuery = !normalizedQuery || `${service.name} ${service.category} ${service.account}`.toLowerCase().includes(normalizedQuery);
      const matchesCategory = category === "All categories" || service.category === category;
      const matchesAccount = account === "All accounts" || service.account === account;
      return matchesQuery && matchesCategory && matchesAccount;
    });
  }, [account, category, monthServices, query]);
  const groupedServices = useMemo(
    () => groupMeta
      .map((group) => ({ ...group, services: visibleServices.filter((service) => getServiceGroup(service) === group.id) }))
      .filter((group) => group.services.length > 0),
    [visibleServices],
  );
  const selected = visibleServices.find((service) => service.id === selectedId) ?? visibleServices[0];
  const remainingThisMonth = visibleServices.reduce((total, service) => total + service.amount, 0);

  const markerPosition = (service: Service) => `${Math.min(91, 7 + (service.days / 8) * 84)}%`;

  return (
    <main className={styles.main}>
      <section className={styles.intro}>
        <div>
          <p className={styles.eyebrow}>August overview</p>
          <h1>This month</h1>
        </div>
        <div className={styles.currentMonth} aria-label="Current month">
          <span>Viewing</span>
          <strong>August 2026</strong>
        </div>
      </section>

      <section className={styles.summaryBand} aria-label="August subscription summary">
        <div>
          <span>{visibleServices.length} charges remaining</span>
          <strong>{formatCad(remainingThisMonth)}</strong>
        </div>
        <div>
          <span>Compared with July</span>
          <strong className={styles.trendDown}>↓ {formatCad(12.4)}</strong>
        </div>
        <Link href="/loom/renewals">
          <span className={styles.summaryPulse} />
          Review 1 renewal
          <ArrowRight size={15} />
        </Link>
      </section>

      <section className={styles.loomTools} aria-label="Filter subscriptions">
        <label className={styles.searchField}>
          <Search size={15} aria-hidden="true" />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find an August charge" aria-label="Find an August charge" />
        </label>
        <label className={styles.filterField}>
          <span>Category</span>
          <select value={category} onChange={(event) => setCategory(event.target.value)}>
            {categoryOptions.map((option) => <option key={option}>{option}</option>)}
          </select>
          <ChevronDown size={13} aria-hidden="true" />
        </label>
        <label className={styles.filterField}>
          <span>Paid with</span>
          <select value={account} onChange={(event) => setAccount(event.target.value)}>
            {accountOptions.map((option) => <option key={option}>{option}</option>)}
          </select>
          <ChevronDown size={13} aria-hidden="true" />
        </label>
        <span className={styles.resultCount}>{visibleServices.length} due · {services.length} active</span>
        <button className={styles.toolAdd} type="button" onClick={onAdd}><Plus size={14} /> Add</button>
      </section>

      <section className={styles.loomShell}>
        {visibleServices.length === 0 ? (
          <div className={styles.emptyLoom}>
            <span className={styles.emptyKnot} aria-hidden="true" />
            <h2>No threads match these filters.</h2>
            <p>Clear a filter or search for a different subscription.</p>
            <button type="button" onClick={() => { setQuery(""); setCategory("All categories"); setAccount("All accounts"); }}>Show all subscriptions</button>
          </div>
        ) : (
          <>
            <div className={styles.desktopLoom}>
              <div className={styles.columnLabel}>Services</div>
              <div className={styles.columnLabel}>Commitment loom</div>
              <div className={styles.columnLabel}>Selected thread</div>

              <div className={styles.serviceLabels}>
                {groupedServices.map((group) => (
                  <div className={styles.loomGroup} key={group.id}>
                    <div className={styles.groupLabel} data-group={group.id}><span>{group.label}</span><small>{group.description}</small><b>{group.services.length}</b></div>
                    {group.services.map((service) => (
                      <button
                        key={service.id}
                        className={selected?.id === service.id ? styles.serviceLabelActive : ""}
                        type="button"
                        onClick={() => setSelectedId(service.id)}
                      >
                        <span className={styles.serviceDot} style={{ background: service.color }} />
                        <span>
                          <strong>{service.name}</strong>
                          <small>{service.category} · {service.account}</small>
                        </span>
                        <b>{formatCad(service.amount)}</b>
                      </button>
                    ))}
                  </div>
                ))}
              </div>

              <div className={styles.loomCanvas}>
                <div className={styles.axis}>
                  {monthLabels.map((label) => <span key={label}>{label}</span>)}
                </div>
                <div className={styles.todayNeedle}>
                  <span>Today</span>
                </div>
                {groupedServices.map((group) => (
                  <div className={styles.canvasGroup} key={group.id}>
                    <div className={styles.canvasGroupLabel} data-group={group.id}><span>{group.label}</span></div>
                    {group.services.map((service) => (
                      <div
                        className={`${styles.threadRow} ${selected?.id === service.id ? styles.threadRowSelected : ""}`}
                        key={service.id}
                        style={{ "--row": Math.min(services.indexOf(service), 8) } as React.CSSProperties}
                      >
                        <span className={styles.thread} style={{ "--thread-color": service.color } as React.CSSProperties} />
                        <div className={styles.markerSlot} style={{ left: markerPosition(service) }}>
                          <Marker service={service} selected={selected?.id === service.id} onSelect={() => setSelectedId(service.id)} />
                          <span className={styles.markerDate}>{service.next}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                ))}
              </div>

              {selected && <TimelineDetail service={selected} />}
            </div>
            <div className={styles.mobileTimeline}>
              <div className={styles.mobileToday}><span /> Today · Aug 23</div>
              {groupedServices.map((group) => (
                <div className={styles.mobileGroup} key={group.id}>
                  <div className={styles.mobileGroupHeading} data-group={group.id}><span>{group.label}</span><b>{group.services.length}</b></div>
                  {group.services.map((service) => (
                    <button key={service.id} className={styles.mobileEvent} type="button" onClick={() => setSelectedId(service.id)}>
                      <span className={styles.mobileRail} />
                      <span className={styles.mobileWhen}>{service.days === 1 ? "Tomorrow" : `In ${service.days} days`}</span>
                      <span className={styles.mobileEventMain}>
                        <span className={styles.serviceAvatar} style={{ background: service.color }}>{service.initials}</span>
                        <span><strong>{service.name}</strong><small>{service.next} · {service.category}</small></span>
                        <b>{formatCad(service.amount)}</b>
                      </span>
                      {service.status === "decision" && <span className={styles.mobileFlag}>Review renewal</span>}
                      {service.status === "price" && <span className={styles.mobileFlagPrice}>Price changed</span>}
                    </button>
                  ))}
                </div>
              ))}
              <button className={styles.mobileAdd} type="button" onClick={onAdd}><Plus size={16} /> Add subscription</button>
            </div>
          </>
        )}
      </section>
    </main>
  );
}

function RenewalView() {
  const [decision, setDecision] = useState<"open" | "kept" | "remind" | "cancel">("open");
  const [reminder, setReminder] = useState("7 days before");

  const statusCopy = useMemo(() => {
    if (decision === "kept") return "You’re keeping 1Password through this renewal.";
    if (decision === "remind") return `We’ll bring this back ${reminder.toLowerCase()}.`;
    if (decision === "cancel") return "Cancellation is planned. It stays visible until you confirm it is cancelled.";
    return "Decide before August 30 so this renewal does not surprise you.";
  }, [decision, reminder]);

  return (
    <main className={styles.main}>
      <section className={styles.renewalIntro}>
        <div>
          <Link href="/loom" className={styles.textBack}><ArrowLeft size={14} /> Back to the loom</Link>
          <p className={styles.eyebrow}>Renewal runway</p>
          <h1>One decision, before it becomes a charge.</h1>
          <p>Review only what needs judgment. Routine renewals stay out of the way.</p>
        </div>
        <div className={styles.decisionCounter}>
          <span>Open decisions</span>
          <strong>1</strong>
          <small>next 30 days</small>
        </div>
      </section>

      <section className={styles.gateShell}>
        <div className={styles.gateRail} aria-label="30-day renewal runway">
          <div className={styles.gateProgress} />
          <span className={styles.gateStart}><i />Today<small>Aug 23</small></span>
          <span className={styles.gateReminder}><BellRing size={14} />Reminder<small>Aug 26</small></span>
          <span className={styles.gateDecision}><i />Decide<small>Aug 28</small></span>
          <span className={styles.gateCharge}><CircleDollarSign size={16} />Charge<small>Aug 30</small></span>
        </div>

        <article className={styles.decisionCard}>
          <div className={styles.decisionHeading}>
            <span className={styles.serviceAvatar} style={{ background: "#3155c6" }}>1P</span>
            <div>
              <span className={styles.decisionBadge}>Annual renewal</span>
              <h2>Is 1Password still worth keeping?</h2>
              <p>It renews for <strong>{formatCad(47.88)}</strong> on August 30.</p>
            </div>
          </div>

          <div className={styles.decisionContext}>
            <div><span>Last reviewed</span><strong>Never</strong></div>
            <div><span>Used for</span><strong>Passwords</strong></div>
            <div><span>Cost per month</span><strong>{formatCad(3.99)}</strong></div>
          </div>

          <div className={styles.decisionMessage} data-state={decision}>
            {decision === "kept" && <Check size={18} />}
            {decision === "remind" && <Clock3 size={18} />}
            {decision === "cancel" && <Scissors size={18} />}
            {decision === "open" && <BellRing size={18} />}
            <span>{statusCopy}</span>
          </div>

          {decision === "remind" && (
            <label className={styles.reminderSelect}>
              Remind me
              <span>
                <select value={reminder} onChange={(event) => setReminder(event.target.value)}>
                  <option>7 days before</option>
                  <option>3 days before</option>
                  <option>1 day before</option>
                </select>
                <ChevronDown size={14} aria-hidden="true" />
              </span>
            </label>
          )}

          <div className={styles.decisionActions}>
            <button data-selected={decision === "kept"} type="button" onClick={() => setDecision("kept")}><Check size={16} /> Keep it</button>
            <button data-selected={decision === "remind"} type="button" onClick={() => setDecision("remind")}><Clock3 size={16} /> Remind me</button>
            <button data-selected={decision === "cancel"} type="button" onClick={() => setDecision("cancel")}><Pause size={16} /> Plan cancellation</button>
          </div>
          {decision !== "open" && <button className={styles.undoDecision} type="button" onClick={() => setDecision("open")}>Undo decision</button>}
        </article>

        <aside className={styles.upNext}>
          <span className={styles.columnLabel}>After this gate</span>
          <h3>Nothing else needs a decision.</h3>
          <p>Your next routine charges can stay routine.</p>
          <ul>
            <li><span className={styles.serviceAvatar} style={{ background: "#5d83d6" }}>iC</span><span><strong>iCloud+</strong><small>Sep 18</small></span><b>{formatCad(3.99)}</b></li>
            <li><span className={styles.serviceAvatar} style={{ background: "#e65a50" }}>N</span><span><strong>Netflix</strong><small>Sep 24</small></span><b>{formatCad(23.09)}</b></li>
          </ul>
          <Link href="/loom">See all commitments <ArrowRight size={14} /></Link>
        </aside>
      </section>
    </main>
  );
}

function AddComposer({ onClose }: { onClose: () => void }) {
  const [saved, setSaved] = useState(false);
  return (
    <div className={styles.scrim} role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className={styles.composer} role="dialog" aria-modal="true" aria-labelledby="composer-title">
        <button className={styles.closeComposer} type="button" onClick={onClose} aria-label="Close add subscription"><X size={18} /></button>
        <p className={styles.eyebrow}>Weave in a commitment</p>
        <h2 id="composer-title">Add it the way you would say it.</h2>
        <div className={styles.sentenceEditor}>
          <input defaultValue="Spotify" aria-label="Subscription name" /> costs
          <span className={styles.moneyInput}>$<input defaultValue="13.99" aria-label="Price" /></span>
          <select defaultValue="CAD" aria-label="Currency"><option>CAD</option></select> every
          <select defaultValue="1 month" aria-label="Billing schedule"><option>1 month</option><option>3 months</option><option>1 year</option></select>, next charging
          <input defaultValue="September 24" aria-label="Next charge date" />,
          paid with <select defaultValue="Visa" aria-label="Payment account"><option>Visa</option><option>Mastercard</option><option>Debit</option></select>.
        </div>
        <p className={styles.composerHint}>Tax is included in the price you enter.</p>
        {saved && <p className={styles.savedMessage}><Check size={16} /> Prototype saved. No account data was changed.</p>}
        <div className={styles.composerActions}>
          <button type="button" onClick={onClose}>Cancel</button>
          <button type="button" onClick={() => setSaved(true)}>{saved ? "Saved" : "Add to loom"}</button>
        </div>
      </section>
    </div>
  );
}

export function CommitmentLoomPrototype({ view }: { view: View }) {
  const [dark, setDark] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);

  return (
    <div className={styles.prototype} data-theme={dark ? "dark" : "light"} data-view={view}>
      <PrototypeHeader view={view} dark={dark} onToggleTheme={() => setDark((value) => !value)} onAdd={() => setComposerOpen(true)} />
      {view === "timeline" ? <TimelineView onAdd={() => setComposerOpen(true)} /> : <RenewalView />}
      <footer className={styles.footer}>
        <span>Commitment Loom · exploratory prototype</span>
        <span>August 23, 2026 · CAD</span>
      </footer>
      {composerOpen && <AddComposer onClose={() => setComposerOpen(false)} />}
    </div>
  );
}
