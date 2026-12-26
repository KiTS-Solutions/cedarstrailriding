import siteFacts from "../../brief/05_site_facts.json";
import { DIR, type Locale } from "../i18n";

export type Difficulty = "Beginner-Friendly" | "Scenic Ride" | "Adventure/Challenging" | null;

/**
 * Where a trail sits on the site (brief/05_site_facts.json `offerings.trail_rides[].group`):
 * shouf = daily trails around Samqaniyeh/Beiteddine, historical = Beiteddine historical trails,
 * special = longer one-off trails, multiday = treks, private = private tours on request.
 */
export type TrailGroup = "shouf" | "historical" | "special" | "multiday" | "private";

export type Trail = {
  id: string;
  name: string;
  group: TrailGroup;
  difficulty: Difficulty;
  /** Free-text duration for multi-day items ("1 to 3 days"); null when `durationMinutes` is set or unknown. */
  duration: string | null;
  durationMinutes: number | null;
  /** USD per person; null = price on request. */
  priceUsd: number | null;
  feature: boolean;
  /** English fallback for the card body when no `trail.<id>.descriptor` string exists. */
  summary: string;
  features: string | null;
  /** Card still base path, without the "-640.webp" / "-960.webp" suffix. */
  image?: string;
};

const featured = new Set(["Barouk Cedars Trail", "Marj Bisri Trail"]);

// Representative card stills from CTR's own footage (scripts/encode-card-stills.sh), until the
// owner sends a photo per trail. Rider-forward frames where the landscape is incidental: they
// are not claims about where a trail goes. A trail missing here keeps the drawn ridge.
const cardStills = new Set([
  "mini-trail",
  "wild-pines",
  "pines-wild-pines",
  "rocky-trail",
  "green-fields",
  "panoramic-trail",
  "mir-amin-palace",
  "beiteddine-palace",
  "barouk-cedars-trail",
  "marj-bisri-trail",
  "north-to-south",
  "private-tours",
]);

function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export const trails: Trail[] = siteFacts.offerings.trail_rides.map((trail) => ({
  id: slugify(trail.name),
  image: cardStills.has(slugify(trail.name)) ? `/images/cards/${slugify(trail.name)}` : undefined,
  name: trail.name,
  group: trail.group as TrailGroup,
  difficulty: (trail.difficulty as Difficulty) ?? null,
  duration: trail.duration ?? null,
  durationMinutes: trail.duration_minutes ?? null,
  priceUsd: trail.price_usd ?? null,
  feature: featured.has(trail.name),
  summary: trail.features ?? "",
  features: trail.features ?? null,
}));

export function trailsIn(...groups: TrailGroup[]): Trail[] {
  return trails.filter((trail) => groups.includes(trail.group));
}

export const pricing = siteFacts.offerings.pricing;
export const riderPolicies = siteFacts.offerings.rider_policies;
export const lebanonBySaddle = siteFacts.offerings.lebanon_by_saddle;

/** "$40": USD, whole dollars, Latin digits in every locale (how Lebanese customers read prices). */
export function usd(amount: number): string {
  return `$${amount}`;
}

/** Replace `{name}` placeholders in a translated string. */
export function fill(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (match, name: string) => values[name] ?? match);
}

/**
 * Localized duration from minutes. Templates come from i18n (`duration.minutes`, `duration.hours`,
 * `duration.hoursMinutes`) with `{h}`, `{m}` and `{total}` placeholders, so a locale can pick its
 * own style (AR uses total minutes throughout).
 */
export function formatDuration(minutes: number, t: (key: string) => string): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  const key = h === 0 ? "duration.minutes" : m === 0 ? "duration.hours" : "duration.hoursMinutes";
  return fill(t(key), { h: String(h), m: String(m), total: String(minutes) });
}

type T = (key: string) => string;

/** A ride's length in words, or null when the owner has not given one. */
export function lengthText(trail: Trail, t: T): string | null {
  if (trail.durationMinutes !== null) return formatDuration(trail.durationMinutes, t);
  if (!trail.duration) return null;
  const key = `trail.${trail.id}.duration`;
  return t(key) === key ? trail.duration : t(key);
}

const levelKey: Record<NonNullable<Difficulty>, string> = {
  "Beginner-Friendly": "chip.beginner",
  "Scenic Ride": "chip.scenic",
  "Adventure/Challenging": "chip.adventure",
};

/** A ride's level in words, or null when the owner has not given one. */
export function levelText(trail: Trail, t: T): string | null {
  return trail.difficulty && t(levelKey[trail.difficulty]);
}

/** One or two sentences about the ride. */
export function describe(trail: Trail, t: T): string {
  const key = `trail.${trail.id}.descriptor`;
  return t(key) === key ? trail.summary : t(key);
}

/** The ride's own page, without the locale prefix. */
export function rideHref(trail: Trail): string {
  return `/trails/${trail.id}/`;
}

/** The booking form, with this ride (or "group") already chosen when given. */
export function bookHref(choice?: string): string {
  return choice ? `/contact/?ride=${choice}#booking-form` : "/contact/";
}

const knownPrices = trails.flatMap((trail) => (trail.priceUsd === null ? [] : [trail.priceUsd]));

/** Values any price/policy string may reference: `{dailyFirstHour}`, `{maxWeight}`, … */
export const priceTokens: Record<string, string> = {
  dailyFirstHour: usd(pricing.daily_program.first_hour),
  dailyExtra30: usd(pricing.daily_program.per_extra_30_min),
  saddleFirstHour: usd(pricing.lebanon_by_saddle.first_hour),
  saddleExtraHour: usd(pricing.lebanon_by_saddle.per_extra_hour),
  fromPrice: usd(Math.min(...knownPrices)),
  maxWeight: String(riderPolicies.max_rider_weight_kg),
  arriveEarly: String(riderPolicies.arrive_early_minutes),
};

// Unicode isolates (LRI … PDI): the plain-text twin of <bdi dir="ltr">. Inside Arabic sentences a
// bare "$40" can lose its "$" to the wrong side or swap places with a neighbouring Latin run.
const LRI = "\u2066";
const PDI = "\u2069";
const rtlPriceTokens: Record<string, string> = Object.fromEntries(
  Object.entries(priceTokens).map(([name, value]) => [name, `${LRI}${value}${PDI}`]),
);

/** A Latin run (a ride's name, an address) for a plain-text sentence in this language. */
export function latinRun(text: string, locale: Locale): string {
  return DIR[locale] === "rtl" ? `${LRI}${text}${PDI}` : text;
}

/** Translate `key` and fill any price/policy tokens in it (isolated as LTR runs on RTL locales). */
export function withPrices(t: (key: string) => string, locale: Locale = "en"): (key: string) => string {
  const tokens = DIR[locale] === "rtl" ? rtlPriceTokens : priceTokens;
  return (key) => fill(t(key), tokens);
}
