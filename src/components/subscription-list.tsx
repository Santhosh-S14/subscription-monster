import { useMemo, useState } from "react";
import { ChevronDown, Plus, Search, SlidersHorizontal, X } from "lucide-react";
import { ReceiptRow } from "@/components/receipt-row";
import { ViewToggle, type ViewMode } from "@/components/view-toggle";
import { getNextChargeDate } from "@/lib/subscriptions";
import type { Account, Category, Subscription } from "@/lib/types";
import theme from "@/components/billing-workspace.module.css";
import styles from "@/components/subscription-list.module.css";

type SortMode = "next" | "name" | "amount";

function scheduleLabel(subscription: Subscription) {
  const interval = subscription.renewal_interval_months;
  if (interval === 1) return "Monthly";
  if (interval === 12) return "Annual";
  return `Every ${interval} months`;
}

function FilterChoices({
  label,
  options,
  selected,
  onChange,
}: {
  label: string;
  options: Account[];
  selected: string[];
  onChange: (ids: string[]) => void;
}) {
  return (
    <fieldset className={styles.filterGroup}>
      <legend>{label}</legend>
      {options.length ? options.map((option) => (
        <label key={option.id}>
          <input
            type="checkbox"
            checked={selected.includes(option.id)}
            onChange={(event) => onChange(event.target.checked
              ? [...selected, option.id]
              : selected.filter((id) => id !== option.id))}
          />
          <span>{option.name}</span>
        </label>
      )) : <p>No options yet.</p>}
    </fieldset>
  );
}

export function SubscriptionList({
  subscriptions,
  categories,
  accounts,
  today,
  demoMode,
  onViewChange,
  onAdd,
  onEdit,
}: {
  subscriptions: Subscription[];
  categories: Category[];
  accounts: Account[];
  today: Date;
  demoMode: boolean;
  onViewChange: (view: ViewMode) => void;
  onAdd: () => void;
  onEdit: (subscription: Subscription) => void;
}) {
  const [search, setSearch] = useState("");
  const [categoryIds, setCategoryIds] = useState<string[]>([]);
  const [accountIds, setAccountIds] = useState<string[]>([]);
  const [sort, setSort] = useState<SortMode>("next");
  const filterCount = categoryIds.length + accountIds.length;

  const rows = useMemo(() => subscriptions.map((subscription) => ({
    subscription,
    category: categories.find((item) => item.id === subscription.category_id),
    account: accounts.find((item) => item.id === subscription.account_id),
    nextCharge: getNextChargeDate(subscription, today),
  })), [subscriptions, categories, accounts, today]);

  const query = search.trim().toLocaleLowerCase();
  const visibleRows = rows.filter(({ subscription, category, account }) =>
    (!categoryIds.length || categoryIds.includes(subscription.category_id)) &&
    (!accountIds.length || accountIds.includes(subscription.account_id)) &&
    [subscription.name, category?.name, account?.name].some((value) => value?.toLocaleLowerCase().includes(query)),
  ).sort((a, b) => {
    if (sort === "amount") return b.subscription.amount_cents - a.subscription.amount_cents;
    if (sort === "next") {
      const byDate = (a.nextCharge?.getTime() ?? Number.MAX_SAFE_INTEGER) -
        (b.nextCharge?.getTime() ?? Number.MAX_SAFE_INTEGER);
      if (byDate) return byDate;
    }
    return a.subscription.name.localeCompare(b.subscription.name);
  });

  function clearFilters() {
    setCategoryIds([]);
    setAccountIds([]);
  }

  return (
    <main className={`${theme.canvas} ${styles.workspace}`}>
      <header className={styles.toolbar}>
        <div className={styles.heading}>
          <h1>Subscriptions</h1>
          {demoMode && <span>Demo</span>}
        </div>
        <div className={styles.controls}>
          <ViewToggle value="list" onChange={onViewChange} />
          <button type="button" className={styles.addButton} aria-label="Add subscription" onClick={onAdd}>
            <Plus size={18} aria-hidden="true" /> <span>Add subscription</span>
          </button>
        </div>
      </header>

      <section className={styles.receipt} aria-labelledby="subscription-list-heading">
        <div className={styles.searchBar}>
          <div className={styles.searchField}>
            <Search size={17} aria-hidden="true" />
            <input
              type="search"
              aria-label="Search subscriptions"
              placeholder="Search subscriptions"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            {search && (
              <button type="button" aria-label="Clear search" onClick={() => setSearch("")}>
                <X size={16} aria-hidden="true" />
              </button>
            )}
          </div>
          <details
            className={styles.filters}
            onKeyDown={(event) => {
              if (event.key !== "Escape" || !event.currentTarget.open) return;
              event.currentTarget.open = false;
              event.currentTarget.querySelector("summary")?.focus();
            }}
          >
            <summary>
              <SlidersHorizontal size={16} aria-hidden="true" />
              <span>Filters{filterCount > 0 && <span className="sr-only">, {filterCount} selected</span>}</span>
              {filterCount > 0 && <span className={styles.filterCount} aria-hidden="true">{filterCount}</span>}
              <ChevronDown className={styles.filterChevron} size={14} aria-hidden="true" />
            </summary>
            <div className={styles.filterPanel}>
              <div className={styles.filterOptions}>
                <FilterChoices label="Categories" options={categories} selected={categoryIds} onChange={setCategoryIds} />
                <FilterChoices label="Accounts" options={accounts} selected={accountIds} onChange={setAccountIds} />
              </div>
              {filterCount > 0 && <button type="button" onClick={clearFilters}>Clear filters</button>}
            </div>
          </details>
        </div>

        <div className={styles.receiptHeading}>
          <div>
            <h2 id="subscription-list-heading">All subscriptions</h2>
            <p role="status">{visibleRows.length === rows.length ? rows.length : `${visibleRows.length} of ${rows.length}`} shown</p>
          </div>
          <label className={styles.sort}>
            <span>Sort by</span>
            <select value={sort} onChange={(event) => setSort(event.target.value as SortMode)}>
              <option value="next">Next charge</option>
              <option value="name">Name</option>
              <option value="amount">Amount</option>
            </select>
          </label>
        </div>

        {visibleRows.length > 0 ? (
          <div className={styles.scrollArea} role="region" aria-label="Subscription results" tabIndex={0}>
            <ul>
              {visibleRows.map(({ subscription, nextCharge, category, account }) => {
                const status = subscription.lifecycle_status;
                const detail = status === "active" ? scheduleLabel(subscription) : `${scheduleLabel(subscription)} · ${status}`;
                return (
                  <ReceiptRow
                    key={subscription.id}
                    subscription={subscription}
                    date={nextCharge}
                    category={category}
                    account={account}
                    detail={detail}
                    mode="subscription"
                    onEdit={onEdit}
                  />
                );
              })}
            </ul>
          </div>
        ) : (
          <div className={styles.empty}>
            <p>{rows.length ? "No subscriptions match your search and filters." : "No subscriptions yet."}</p>
            {rows.length ? (
              <button type="button" onClick={() => { setSearch(""); clearFilters(); }}>Clear search and filters</button>
            ) : (
              <button type="button" onClick={onAdd}>Add a subscription</button>
            )}
          </div>
        )}
      </section>
    </main>
  );
}
