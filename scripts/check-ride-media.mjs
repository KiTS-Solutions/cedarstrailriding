// Budget gate for the "Ride with us" media. Homepage films: every clip exists, has no audio track and
// fits its budget, posters are <= 250 KB, and all clips together stay <= 12 MB (wide) and <= 5 MB
// (phone). Ride pages: every ride in the owner's list has its pictures and its share image
// (npm run share-images), within their limits. Other pages: every page top and gallery photo exists in both
// sizes, and no two gallery photos (or a photo and the picture on top of the gallery) look alike.
// Run: npm run check:media
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import { galleryImages } from "../src/data/gallery.ts";
import { pagePictures, rideClips, ridePictures } from "../src/data/rideMedia.ts";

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

const check = (path, limit) => {
  const file = `public${path}`;
  if (!existsSync(file)) errors.push(`missing ${file}`);
  else if (statSync(file).size > limit) errors.push(`${file}: ${Math.round(statSync(file).size / 1000)} KB, over ${limit / 1000} KB`);
  else return true;
  return false;
};

const facts = JSON.parse(readFileSync("brief/05_site_facts.json", "utf8"));
for (const { name } of facts.offerings.trail_rides) {
  const id = name.toLowerCase().replace(/[^a-z0-9]+/g, "-"); // as slugify() in src/data/trails.ts
  const picture = ridePictures[id];
  if (!picture) {
    errors.push(`no picture for the ride "${id}" (ridePictures, src/data/rideMedia.ts)`);
    continue;
  }
  for (const [path, limit] of [[picture.wide, 250_000], [picture.phone, 200_000], [picture.card, 125_000], [picture.cardSmall, 80_000], [`/images/share/${id}.jpg`, 300_000]]) check(path, limit);
}

for (const page of ["trails", "treks", "groups", "horses", "about", "gallery", "faq", "contact", "privacy", "404"]) {
  const picture = pagePictures[page];
  if (!picture) errors.push(`no picture for the page "${page}" (pagePictures, src/data/rideMedia.ts)`);
  else [[picture.wide, 250_000], [picture.phone, 80_000]].forEach(([path, limit]) => check(path, limit));
}

// 64 bits: whether each cell of a 9x8 grey picture is brighter than its right-hand neighbour.
const look = (path) => {
  const px = execFileSync("ffmpeg", ["-v", "error", "-i", `public${path}`, "-frames:v", "1", "-vf", "scale=9:8:flags=area,format=gray", "-f", "rawvideo", "-"]);
  return Array.from({ length: 64 }, (_, i) => px[i + (i >> 3)] > px[i + (i >> 3) + 1]);
};
const looks = [];
for (const { id, src, thumb } of galleryImages) {
  const found = [check(thumb, 90_000), check(src, 350_000)];
  if (found[1]) looks.push([id, look(src)]);
}
if (existsSync(`public${pagePictures.gallery?.wide}`)) looks.push(["the top of the gallery", look(pagePictures.gallery.wide)]);
looks.forEach(([a, x], i) =>
  looks.slice(i + 1).forEach(([b, y]) => {
    const apart = x.filter((bit, k) => bit !== y[k]).length;
    if (apart <= 10) errors.push(`gallery: "${a}" and "${b}" look alike (${apart} of 64 apart)`);
  }),
);

if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}
