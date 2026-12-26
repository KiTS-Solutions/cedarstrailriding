// Budget gate for the homepage footage: every clip exists, has no audio track and fits its budget,
// posters are <= 250 KB, and all clips together stay <= 12 MB (wide) and <= 5 MB (phone).
// Run: npm run check:media
import { execFileSync } from "node:child_process";
import { existsSync, statSync } from "node:fs";
import { rideClips } from "../src/data/rideMedia.ts";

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
if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}
