import {
  addMonths,
  compareAsc,
  differenceInCalendarDays,
  endOfMonth,
  isAfter,
  isBefore,
  isSameDay,
  startOfDay,
} from "date-fns";
import type {
  Category,
  ChargeOccurrence,
  RenewalItem,
  RenewalReview,
  RenewalReviewKind,
  Subscription,
} from "@/lib/types";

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

export function parseDateOnly(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

export function toDateOnlyString(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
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
  if (subscription.lifecycle_status === "trial" && subscription.trial_ends_on && isBefore(date, parseDateOnly(subscription.trial_ends_on))) return null;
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

function findReview(
  reviews: RenewalReview[],
  subscriptionId: string,
  kind: RenewalReviewKind,
  scheduledFor: Date,
) {
  const date = toDateOnlyString(scheduledFor);
  return (
    reviews.find(
      (review) =>
        review.subscription_id === subscriptionId &&
        review.kind === kind &&
        review.scheduled_for === date,
    ) ?? null
  );
}

export function getRenewalItems(
  subscriptions: Subscription[],
  reviews: RenewalReview[],
  today = new Date(),
  horizonDays = 30,
): RenewalItem[] {
  const comparisonDay = startOfDay(today);
  const items = subscriptions.flatMap((subscription): RenewalItem[] => {
    if (
      !subscription.is_active ||
      ["paused", "ending", "cancelled"].includes(subscription.lifecycle_status)
    ) {
      return [];
    }

    if (subscription.lifecycle_status === "trial" && subscription.trial_ends_on) {
      const scheduledFor = parseDateOnly(subscription.trial_ends_on);
      const daysUntil = differenceInCalendarDays(scheduledFor, comparisonDay);
      if (daysUntil - (subscription.cancellation_notice_days ?? 0) > horizonDays) return [];
      const kind = "trial_end" as const;
      return [
        {
          id: `${subscription.id}:${kind}:${toDateOnlyString(scheduledFor)}`,
          subscription,
          kind,
          scheduledFor,
          daysUntil,
          requiresDecision: true,
          review: findReview(reviews, subscription.id, kind, scheduledFor),
        },
      ];
    }

    const scheduledFor = getNextChargeDate(subscription, comparisonDay);
    if (!scheduledFor) return [];
    const daysUntil = differenceInCalendarDays(scheduledFor, comparisonDay);
    if (daysUntil < 0 || daysUntil - (subscription.cancellation_notice_days ?? 0) > horizonDays) return [];
    const kind = subscription.review_before_renewal
      ? ("annual_renewal" as const)
      : ("upcoming_renewal" as const);
    return [
      {
        id: `${subscription.id}:${kind}:${toDateOnlyString(scheduledFor)}`,
        subscription,
        kind,
        scheduledFor,
        daysUntil,
        requiresDecision: kind !== "upcoming_renewal",
        review:
          kind === "upcoming_renewal"
            ? null
            : findReview(reviews, subscription.id, kind, scheduledFor),
      },
    ];
  });

  return items.sort((a, b) => compareAsc(a.scheduledFor, b.scheduledFor));
}

export function getRenewalOverview(
  subscriptions: Subscription[],
  reviews: RenewalReview[],
  today = new Date(),
  horizonDays = 30,
) {
  const comparisonDay = startOfDay(today);
  const timeline = getRenewalItems(
    subscriptions,
    reviews,
    comparisonDay,
    horizonDays,
  );
  const attention: RenewalItem[] = [];
  const snoozed: RenewalItem[] = [];
  const resolved: RenewalItem[] = [];
  const upcoming: RenewalItem[] = [];

  timeline.forEach((item) => {
    if (!item.requiresDecision) {
      upcoming.push(item);
      return;
    }
    if (!item.review) {
      attention.push(item);
      return;
    }
    if (item.review.status === "snoozed") {
      const snoozedUntil = item.review.snoozed_until
        ? parseDateOnly(item.review.snoozed_until)
        : comparisonDay;
      if (isAfter(snoozedUntil, comparisonDay)) snoozed.push(item);
      else attention.push(item);
      return;
    }
    resolved.push(item);
  });

  return { timeline, attention, snoozed, resolved, upcoming };
}
