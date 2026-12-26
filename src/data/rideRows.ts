// One line of a price list (RideRows.astro): a ride or a group offer. A fact the owner has not given
// (level, length, price) is null, and the row leaves it out or says "on request".
import { lengthText, levelText, rideHref, type Trail } from "./trails";

export type Row = {
  name: string;
  /** Ride names stay in English in every language. */
  english: boolean;
  length: string | null;
  note: string | null;
  /** USD per person; null = price on request. */
  price: number | null;
  /** Page and anchor, without the locale prefix. */
  href: string;
};

export const rideRow = (trail: Trail, t: (key: string) => string): Row => ({
  name: trail.name,
  english: true,
  length: lengthText(trail, t),
  note: levelText(trail, t),
  price: trail.priceUsd,
  href: rideHref(trail),
});
