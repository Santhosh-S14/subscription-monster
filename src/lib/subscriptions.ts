import {
  addMonths,
  compareAsc,
  endOfMonth,
  isAfter,
  isBefore,
  isSameDay,
  startOfDay,
} from "date-fns";
import type { Category, ChargeOccurrence, Subscription } from "@/lib/types";

const CATEGORY_RULES = [
  {
    categoryNames: ["cloud hosting", "cloud"],
    keywords: [
      "aws",
      "amazon web services",
      "azure",
      "cloudflare",
      "digitalocean",
      "firebase",
      "fly.io",
      "heroku",
      "netlify",
      "render.com",
      "vercel",
    ],
  },
  {
    categoryNames: ["entertainment", "entertainment streaming", "streaming"],
    keywords: [
      "apple music",
      "crave",
      "disney",
      "hbo",
      "hulu",
      "netflix",
      "paramount",
      "prime video",
      "spotify",
      "youtube premium",
    ],
  },
  {
    categoryNames: ["marketing tools", "marketing"],
    keywords: [
      "ahrefs",
      "buffer",
      "convertkit",
      "hootsuite",
      "hubspot",
      "mailchimp",
      "semrush",
      "typeform",
    ],
  },
  {
    categoryNames: ["security"],
    keywords: [
      "1password",
      "bitwarden",
      "dashlane",
      "lastpass",
      "nordvpn",
      "proton",
    ],
  },
  {
    categoryNames: ["software", "software saas", "saas"],
    keywords: [
      "adobe",
      "canva",
      "chatgpt",
      "dropbox",
      "figma",
      "github",
      "google workspace",
      "microsoft 365",
      "notion",
      "openai",
      "slack",
      "zoom",
    ],
  },
] as const;

export function suggestCategoryId(
  name: string,
  websiteUrl: string,
  categories: Category[],
) {
  const haystack = `${name} ${websiteUrl}`.toLowerCase();
  const rule = CATEGORY_RULES.find((candidate) =>
    candidate.keywords.some((keyword) => haystack.includes(keyword)),
  );
  const matchingCategory = rule
    ? categories.find((category) =>
        rule.categoryNames.some(
          (categoryName) =>
            categoryName === category.name.trim().toLowerCase(),
        ),
      )
    : undefined;

  return (
    matchingCategory?.id ??
    categories.find((category) => category.name.trim().toLowerCase() === "other")
      ?.id ??
    categories[0]?.id ??
    ""
  );
}

function parseDateOnly(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

export function getOccurrenceInMonth(
  subscription: Subscription,
  year: number,
  month: number,
) {
  if (!subscription.is_active) return null;
  if (
    subscription.billing_cycle === "annual" &&
    subscription.billing_month !== month + 1
  ) {
    return null;
  }

  const lastDay = endOfMonth(new Date(year, month, 1)).getDate();
  const date = new Date(
    year,
    month,
    Math.min(subscription.billing_day, lastDay),
  );
  const startsOn = parseDateOnly(subscription.starts_on);
  const endsOn = subscription.ends_on
    ? parseDateOnly(subscription.ends_on)
    : null;

  if (isBefore(date, startsOn)) return null;
  if (endsOn && isAfter(date, endsOn)) return null;

  return date;
}

export function getOccurrencesInMonth(
  subscriptions: Subscription[],
  year: number,
  month: number,
): ChargeOccurrence[] {
  return subscriptions
    .map((subscription) => {
      const date = getOccurrenceInMonth(subscription, year, month);
      return date ? { subscription, date } : null;
    })
    .filter((item): item is ChargeOccurrence => item !== null)
    .sort((a, b) => compareAsc(a.date, b.date));
}

export function monthlyEquivalent(subscription: Subscription) {
  return subscription.billing_cycle === "annual"
    ? subscription.amount_cents / 12
    : subscription.amount_cents;
}

export function getNextChargeDate(
  subscription: Subscription,
  today = new Date(),
) {
  const day = startOfDay(today);

  for (let offset = 0; offset < 25; offset += 1) {
    const candidateMonth = addMonths(day, offset);
    const occurrence = getOccurrenceInMonth(
      subscription,
      candidateMonth.getFullYear(),
      candidateMonth.getMonth(),
    );
    if (occurrence && (!isBefore(occurrence, day) || isSameDay(occurrence, day))) {
      return occurrence;
    }
  }

  return null;
}

export function computeMonthSummary(
  subscriptions: Subscription[],
  year: number,
  month: number,
  today = new Date(),
) {
  const occurrences = getOccurrencesInMonth(subscriptions, year, month);
  const comparisonDay = startOfDay(today);
  const scheduled = occurrences.reduce(
    (sum, item) => sum + item.subscription.amount_cents,
    0,
  );
  const estimatedPosted = occurrences.reduce(
    (sum, item) =>
      !isAfter(item.date, comparisonDay)
        ? sum + item.subscription.amount_cents
        : sum,
    0,
  );
  const averageMonthly = Math.round(
    subscriptions
      .filter((subscription) => subscription.is_active)
      .reduce((sum, subscription) => sum + monthlyEquivalent(subscription), 0),
  );

  return {
    scheduled,
    estimatedPosted,
    upcoming: scheduled - estimatedPosted,
    averageMonthly,
    occurrences,
  };
}
