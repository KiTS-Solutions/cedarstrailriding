// Budget gate for the "Ride with us" media. Homepage films: every clip exists, has no audio track and
// fits its budget, posters are <= 250 KB, and all clips together stay <= 12 MB (wide) and <= 5 MB
// (phone). Ride pages: every ride in the owner's list has its pictures and its share image
// (npm run share-images), within their limits.
// Run: npm run check:media
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import { rideClips, ridePictures } from "../src/data/rideMedia.ts";

const MB = 1_000_000;
const BUDGET = {
  open: [3, 1.2],
  crew: [3.4, 1.06],
  canter: [1.4, 0.6],
  river: [1.1, 0.45],
  ridge: [1.1, 0.45],
  snow: [1.1, 0.45],
  pines: [0.4, 0.45],
  sunset: [0.9, 0.45],
};
const TOTAL = [12, 5];
const errors = [];
const totals = [0, 0];

for (const [name, clip] of Object.entries(rideClips)) {
  [clip.wide, clip.phone].forEach((path, i) => {
    const file = `public${path}`;
    if (!existsSync(file)) return errors.push(`missing ${file}`);
    const mb = statSync(file).size / MB;
    totals[i] += mb;
    if (mb > BUDGET[name][i]) errors.push(`${file}: ${mb.toFixed(2)} MB > ${BUDGET[name][i]} MB`);
    const audio = execFileSync("ffprobe", ["-v", "error", "-select_streams", "a", "-show_entries", "stream=index", "-of", "csv=p=0", file]).toString().trim();
    if (audio) errors.push(`${file}: has an audio track`);
  });
  for (const path of [clip.posterWide, clip.posterPhone]) {
    const file = `public${path}`;
    if (!existsSync(file)) errors.push(`missing ${file}`);
    else if (statSync(file).size > 250_000) errors.push(`${file}: poster over 250 KB`);
  }
}
totals.forEach((mb, i) => {
  const label = i === 0 ? "wide" : "phone";
  console.log(`${label}: ${mb.toFixed(2)} MB of ${TOTAL[i]} MB`);
  if (mb > TOTAL[i]) errors.push(`${label} clips total ${mb.toFixed(2)} MB > ${TOTAL[i]} MB`);
});

const facts = JSON.parse(readFileSync("brief/05_site_facts.json", "utf8"));
for (const { name } of facts.offerings.trail_rides) {
  const id = name.toLowerCase().replace(/[^a-z0-9]+/g, "-"); // as slugify() in src/data/trails.ts
  const picture = ridePictures[id];
  if (!picture) {
    errors.push(`no picture for the ride "${id}" (ridePictures, src/data/rideMedia.ts)`);
    continue;
  }
  for (const [path, limit] of [[picture.wide, 250_000], [picture.phone, 200_000], [picture.card, 125_000], [picture.cardSmall, 80_000], [`/images/share/${id}.jpg`, 300_000]]) {
    const file = `public${path}`;
    if (!existsSync(file)) errors.push(`missing ${file}`);
    else if (statSync(file).size > limit) errors.push(`${file}: over ${limit / 1000} KB`);
  }
}
if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}
