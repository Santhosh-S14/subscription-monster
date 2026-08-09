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
  if (!subscription.is_active || !["trial", "active"].includes(subscription.lifecycle_status)) return null;
  const anchor = parseDateOnly(subscription.next_renewal_on);
  const monthDifference =
    (year - anchor.getFullYear()) * 12 + (month - anchor.getMonth());
  if (monthDifference % subscription.renewal_interval_months !== 0) return null;
  const targetMonth = new Date(year, month, 1);
  const date = new Date(
    year,
    month,
    Math.min(subscription.billing_day, endOfMonth(targetMonth).getDate()),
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
  const renewals = subscriptions
    .map((subscription): ChargeOccurrence | null => {
      const date = getOccurrenceInMonth(subscription, year, month);
      return date ? { subscription, date, kind: "renewal" as const } : null;
    })
    .filter((item): item is ChargeOccurrence => item !== null);
  const lifecycleEvents = subscriptions.flatMap((subscription) => {
    const events: ChargeOccurrence[] = [];
    const candidates = [
      [subscription.trial_ends_on, "trial_end"],
      [subscription.access_ends_on, "access_end"],
    ] as const;
    candidates.forEach(([value, kind]) => {
      if (!value) return;
      const date = parseDateOnly(value);
      if (date.getFullYear() === year && date.getMonth() === month) {
        events.push({ subscription, date, kind });
      }
    });
    return events;
  });
  return [...renewals, ...lifecycleEvents]
    .sort((a, b) => compareAsc(a.date, b.date));
}

export function monthlyEquivalent(subscription: Subscription) {
  return subscription.amount_cents / subscription.renewal_interval_months;
}

export function getNextChargeDate(
  subscription: Subscription,
  today = new Date(),
) {
  const day = startOfDay(today);

  for (let offset = 0; offset < 121; offset += 1) {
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
  const renewalOccurrences = occurrences.filter((item) => item.kind === "renewal");
  const scheduled = renewalOccurrences.reduce(
    (sum, item) => sum + item.subscription.amount_cents,
    0,
  );
  const estimatedPosted = renewalOccurrences.reduce(
    (sum, item) =>
      !isAfter(item.date, comparisonDay)
        ? sum + item.subscription.amount_cents
        : sum,
    0,
  );
  const averageMonthly = Math.round(
    subscriptions
      .filter(
        (subscription) =>
          subscription.is_active && ["trial", "active"].includes(subscription.lifecycle_status),
      )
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
