// The rides behind the homepage's three choices (YourTurn.astro). Facts and prices come from
// brief/05_site_facts.json through trails.ts; only the grouping is decided here.
import { pricing, trails, type Trail } from "./trails";

export type GroupOffer = {
  /** An event-price row ("30min", "half-day"…), "private-tours" or "hiking". */
  key: string;
  /** Set for an offer that is itself a ride, whose English name is kept in every language. */
  name?: string;
  minutes: number | null;
  /** USD per person; null = price on request. */
  priceUsd: number | null;
  includesMeals: boolean;
  /** Page and anchor, without the locale prefix. */
  href: string;
};

function ride(id: string): Trail {
  const trail = trails.find((item) => item.id === id);
  if (!trail) throw new Error(`yourTurn: no trail "${id}" in brief/05_site_facts.json`);
  return trail;
}

/** Where a ride is described. Stage 2 gives every ride its own page: only this function changes. */
export function rideHref(trail: Trail): string {
  const page = trail.group === "multiday" || trail.group === "private" ? "/treks/" : "/trails/";
  return `${page}#${trail.id}`;
}

const { events } = pricing;
const privateTours = ride("private-tours");
const onRequest = { minutes: null, priceUsd: null, includesMeals: false };

export const yourTurn: { first: Trail[]; ride: Trail[]; group: GroupOffer[] } = {
  first: ["wild-pines", "beiteddine-palace", "mini-trail"].map(ride),
  ride: ["rocky-trail", "barouk-cedars-trail", "marj-bisri-trail", "north-to-south"].map(ride),
  group: [
    ...events.per_person.map((row) => ({
      key: row.id,
      minutes: row.minutes,
      priceUsd: row.price,
      includesMeals: events.includes_meals_and_transport.includes(row.id),
      href: "/groups/#event-prices",
    })),
    { key: privateTours.id, name: privateTours.name, ...onRequest, href: rideHref(privateTours) },
    { key: "hiking", ...onRequest, href: "/groups/#hiking" },
  ],
};
