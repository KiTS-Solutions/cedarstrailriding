import siteFacts from "../../brief/05_site_facts.json";
import { trails } from "./trails";

const minutes = trails.flatMap((trail) => (trail.durationMinutes === null ? [] : [trail.durationMinutes]));
if (minutes.length === 0) {
  throw new Error("homeStats: no ride has a known duration (brief/05_site_facts.json)");
}

/** The numbers in the homepage's opening line, all from `brief/05_site_facts.json`. */
export const homeStats = {
  shortestRideMinutes: Math.min(...minutes),
  longestTrekDays: siteFacts.offerings.trek_days.max,
};
