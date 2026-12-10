import siteFacts from "../../brief/05_site_facts.json";
import { reviewsEvidence } from "./siteSettings";
import { trailsIn, type TrailGroup } from "./trails";

/** Trail groups shown as cards and in the ribbon on the home page. */
export const HOME_TRAIL_GROUPS = ["shouf", "historical", "special"] as const satisfies readonly TrailGroup[];

const homeTrails = trailsIn(...HOME_TRAIL_GROUPS);

const rideMinutes = homeTrails.flatMap((trail) => (trail.durationMinutes === null ? [] : [trail.durationMinutes]));

if (rideMinutes.length === 0) {
  throw new Error("homeStats: no home trail has a known duration (brief/05_site_facts.json)");
}

const trekDays = siteFacts.offerings.trek_days;

/** Numbers shown in the home stats row, all derived from `brief/05_site_facts.json`. */
export const homeStats: {
  googleRating: number;
  trailCount: number;
  shortestRideMinutes: number;
  trekDays: { min: number; riverMax: number; max: number };
} = {
  googleRating: reviewsEvidence.google_rating,
  trailCount: homeTrails.length,
  shortestRideMinutes: Math.min(...rideMinutes),
  trekDays: { min: trekDays.min, riverMax: trekDays.river_max, max: trekDays.max },
};
