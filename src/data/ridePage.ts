// What a ride's own page says (src/layouts/RideLayout.astro). Facts and prices come from
// brief/05_site_facts.json through trails.ts; only which rules apply to which ride is decided here.
import { useTranslations, type Locale } from "../i18n";
import { describe, fill, latinRun, lengthText, trails, usd, type Trail } from "./trails";

/** Title, description and share image of a page that is not in pageMeta.ts. */
export type OwnMeta = { title: string; description: string; image: string; imageAlt: string };

/** One page per ride, in the owner's order. */
export const ridePaths = () => trails.map((trail) => ({ params: { ride: trail.id }, props: { trail } }));

export function rideMeta(trail: Trail, locale: Locale): OwnMeta {
  const t = useTranslations(locale);
  const length = lengthText(trail, t);
  return {
    title: fill(t("meta.ride.title"), { ride: trail.name }),
    description: [
      describe(trail, t).replace(/[^.!?؟]$/, "$&."),
      length && fill(t("meta.ride.length"), { length }),
      trail.priceUsd !== null && fill(t("meta.ride.price"), { price: latinRun(usd(trail.priceUsd), locale) }),
      t("meta.ride.included"),
    ]
      .filter(Boolean)
      .join(" "),
    image: `/images/share/${trail.id}.jpg`,
    imageAlt: fill(t("meta.ride.imageAlt"), { ride: latinRun(trail.name, locale) }),
  };
}

export const rideIncluded = ["ride.included.guide", "ride.included.horse", "ride.included.gear", "ride.included.briefing"];

/** The owner's rules for riders, as string keys. The deposit is asked for short rides only. */
export function rideRules(trail: Trail): string[] {
  const rules = ["ride.rule.weight", "ride.rule.helmet", "ride.rule.early", "ride.rule.waiver", "ride.rule.horse"];
  return trail.durationMinutes === null ? rules : [...rules, "ride.rule.deposit"];
}

/** Rides that can last a day or more: what is eaten and where one sleeps is settled when booking. */
export const asksAboutMeals = (trail: Trail): boolean => trail.group === "multiday" || trail.group === "private";

/** The next three rides in the owner's order, starting again at the top. */
export function moreRides(trail: Trail): Trail[] {
  const at = trails.indexOf(trail);
  return [1, 2, 3].map((step) => trails[(at + step) % trails.length]!);
}
