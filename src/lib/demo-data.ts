import type { Account, Category, Subscription } from "@/lib/types";

export const demoCategories: Category[] = [
  { id: "cat-software", name: "Software", color: "#8B9BFF" },
  { id: "cat-entertainment", name: "Entertainment", color: "#FF9C92" },
  { id: "cat-cloud", name: "Cloud hosting", color: "#73C7A2" },
  { id: "cat-security", name: "Security", color: "#F2C66D" },
];

export const demoAccounts: Account[] = [
  { id: "acc-visa", name: "Visa ·· 4821" },
  { id: "acc-bank", name: "Primary account" },
];

const year = new Date().getFullYear();
const month = new Date().getMonth() + 1;

function lifecycle(day: number, interval = 1): Pick<
  Subscription,
  | "renewal_interval_months"
  | "next_renewal_on"
  | "lifecycle_status"
  | "trial_ends_on"
  | "cancellation_requested_on"
  | "access_ends_on"
  | "cancelled_on"
  | "review_before_renewal"
> {
  return {
    renewal_interval_months: interval,
    next_renewal_on: `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
    lifecycle_status: "active",
    trial_ends_on: null,
    cancellation_requested_on: null,
    access_ends_on: null,
    cancelled_on: null,
    review_before_renewal: interval === 12,
  };
}

export const demoSubscriptions: Subscription[] = [
  {
    id: "sub-notion",
    name: "Notion",
    amount_cents: 1350,
    currency: "CAD",
    billing_cycle: "monthly",
    billing_day: 2,
    billing_month: null,
    ...lifecycle(2),
    starts_on: `${year - 1}-01-01`,
    ends_on: null,
    category_id: "cat-software",
    account_id: "acc-visa",
    website_url: "https://notion.so",
    icon_url: null,
    is_active: true,
  },
  {
    id: "sub-figma",
    name: "Figma",
    amount_cents: 2200,
    currency: "CAD",
    billing_cycle: "monthly",
    billing_day: 5,
    billing_month: null,
    ...lifecycle(5),
    starts_on: `${year - 1}-01-01`,
    ends_on: null,
    category_id: "cat-software",
    account_id: "acc-visa",
    website_url: "https://figma.com",
    icon_url: null,
    is_active: true,
  },
  {
    id: "sub-netflix",
    name: "Netflix",
    amount_cents: 2499,
    currency: "CAD",
    billing_cycle: "monthly",
    billing_day: 11,
    billing_month: null,
    ...lifecycle(11),
    starts_on: `${year - 1}-01-01`,
    ends_on: null,
    category_id: "cat-entertainment",
    account_id: "acc-bank",
    website_url: "https://netflix.com",
    icon_url: null,
    is_active: true,
  },
  {
    id: "sub-adobe",
    name: "Adobe Creative Cloud",
    amount_cents: 7799,
    currency: "CAD",
    billing_cycle: "monthly",
    billing_day: 14,
    billing_month: null,
    ...lifecycle(14),
    starts_on: `${year - 1}-01-01`,
    ends_on: null,
    category_id: "cat-software",
    account_id: "acc-visa",
    website_url: "https://adobe.com",
    icon_url: null,
    is_active: true,
  },
  {
    id: "sub-vercel",
    name: "Vercel Pro",
    amount_cents: 2700,
    currency: "CAD",
    billing_cycle: "monthly",
    billing_day: 18,
    billing_month: null,
    ...lifecycle(18),
    starts_on: `${year - 1}-01-01`,
    ends_on: null,
    category_id: "cat-cloud",
    account_id: "acc-visa",
    website_url: "https://vercel.com",
    icon_url: null,
    is_active: true,
  },
  {
    id: "sub-spotify",
    name: "Spotify",
    amount_cents: 1269,
    currency: "CAD",
    billing_cycle: "monthly",
    billing_day: 24,
    billing_month: null,
    ...lifecycle(24),
    starts_on: `${year - 1}-01-01`,
    ends_on: null,
    category_id: "cat-entertainment",
    account_id: "acc-bank",
    website_url: "https://spotify.com",
    icon_url: null,
    is_active: true,
  },
  {
    id: "sub-1password",
    name: "1Password",
    amount_cents: 4788,
    currency: "CAD",
    billing_cycle: "annual",
    billing_day: 29,
    billing_month: month,
    ...lifecycle(29, 12),
    starts_on: `${year - 1}-01-01`,
    ends_on: null,
    category_id: "cat-security",
    account_id: "acc-visa",
    website_url: "https://1password.com",
    icon_url: null,
    is_active: true,
  },
];
