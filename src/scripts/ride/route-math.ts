// Pure geometry of the crossing chapter: the route line, the camera and the planned count. No DOM, so
// Crossing.astro can draw the finished map with it at build time and node can test it.
import { crossing, type Stop } from "../../data/crossing.ts";
import { clamp, ease } from "./scroll-math.ts";

export type Point = { x: number; y: number };
export type ViewBox = { x: number; y: number; w: number; h: number };
type Curve = { c1: Point; c2: Point; to: Point };

const TENSION = 0.17;
const STEPS = 24; // straight pieces per stretch between two stops
const round = (n: number): number => Math.round(n * 100) / 100;

/** A smooth curve through the stops: one cubic per stretch. */
function curves(stops: Stop[]): Curve[] {
  return stops.slice(0, -1).map((a, i) => {
    const b = stops[i + 1] ?? a;
    const before = stops[i - 1] ?? a;
    const after = stops[i + 2] ?? b;
    return {
      c1: { x: a.x + (b.x - before.x) * TENSION, y: a.y + (b.y - before.y) * TENSION },
      c2: { x: b.x - (after.x - a.x) * TENSION, y: b.y - (after.y - a.y) * TENSION },
      to: { x: b.x, y: b.y },
    };
  });
}

/** SVG path of the whole route. */
export function routePath(stops: Stop[]): string {
  const [first] = stops;
  if (!first) return "";
  const at = (p: Point): string => `${round(p.x)} ${round(p.y)}`;
  return `M${at(first)}${curves(stops).map((c) => `C${at(c.c1)} ${at(c.c2)} ${at(c.to)}`).join("")}`;
}

/** The route as short straight pieces, each point with the distance ridden so far. */
export function sampleRoute(stops: Stop[]): (Point & { at: number })[] {
  const [first] = stops;
  if (!first) return [];
  const out = [{ x: first.x, y: first.y, at: 0 }];
  let from: Point = first;
  for (const { c1, c2, to } of curves(stops)) {
    for (let i = 1; i <= STEPS; i++) {
      const t = i / STEPS;
      const u = 1 - t;
      const mix = (k: "x" | "y"): number =>
        i === STEPS ? to[k] : round(u ** 3 * from[k] + 3 * u * u * t * c1[k] + 3 * u * t * t * c2[k] + t ** 3 * to[k]);
      const prev = out[out.length - 1]!;
      const p = { x: mix("x"), y: mix("y") };
      out.push({ ...p, at: prev.at + Math.hypot(p.x - prev.x, p.y - prev.y) });
    }
    from = to;
  }
  return out;
}

const route = sampleRoute(crossing.stops);
/** Length of the route in map units. */
export const routeLength = route[route.length - 1]!.at;

/** Index of the last sampled point at or before share `t` of the route, and the exact spot at `t`. */
function locate(t: number): { index: number; spot: Point } {
  const want = clamp(t) * routeLength;
  let index = 0;
  while (index < route.length - 2 && route[index + 1]!.at <= want) index++;
  const a = route[index]!;
  const b = route[index + 1]!;
  const k = clamp((want - a.at) / (b.at - a.at || 1));
  return { index, spot: { x: round(a.x + (b.x - a.x) * k), y: round(a.y + (b.y - a.y) * k) } };
}

export function pointAt(t: number): Point {
  return locate(t).spot;
}

/** Share of the route (0 to 1) at which stop number `i` is reached. */
export function stopShare(i: number): number {
  return (route[i * STEPS]?.at ?? 0) / routeLength;
}

const lastConfirmed = crossing.stops.filter((s) => s.confirmed).length - 1;
const line = (points: Point[]): string => (points.length > 1 ? `M${points.map((p) => `${p.x} ${p.y}`).join("L")}` : "");

/** The line ridden up to share `t`: the reported part, and the sketched part after it. */
export function splitRoute(t: number): { confirmed: string; planned: string } {
  const { index, spot } = locate(t);
  const border = lastConfirmed * STEPS;
  const done = t >= 1 ? route : [...route.slice(0, index + 1), spot];
  return { confirmed: line(done.slice(0, border + 1)), planned: line(done.slice(border)) };
}

/** The plan's distance and day at share `t` of the route. */
export function planAt(t: number): { km: number; day: number } {
  const c = clamp(t);
  return { km: Math.round(c * crossing.plannedKm), day: 1 + Math.round(c * (crossing.plannedDays - 1)) };
}

const RIDE_FROM = 0.1; // share of the scene at which the riders set off
const RIDE_FOR = 0.76;
const BACK_FROM = 0.82; // share at which the camera starts to pull back
const BACK_FOR = 0.14;

/** Share of the route ridden at share `p` of the scene. */
export function routeProgress(p: number): number {
  return clamp((p - RIDE_FROM) / RIDE_FOR);
}

/** How far the camera has pulled back to the whole country, 0 to 1. */
export function pulledBack(p: number): number {
  return ease((p - BACK_FROM) / BACK_FOR);
}

/**
 * What the screen (`w` by `h`) shows of the map at share `p` of the scene. It follows the lead rider, a
 * little off centre to leave room for the words (on the other side in Arabic), then pulls back. On
 * upright screens the whole country then fits in `room`, the free pixels between the words.
 */
export function camera(p: number, w: number, h: number, rtl = false, room = { top: h * 0.3, bottom: h * 0.8 }): ViewBox {
  const upright = w < h;
  const back = pulledBack(p);
  const mix = (near: number, far: number): number => near * (1 - back) + far * back;
  const rider = pointAt(routeProgress(p));

  const close = Math.max(w, h) / (upright ? 470 : 430); // pixels per map unit
  const whole = Math.min((upright ? room.bottom - room.top : h * 0.9) / 1240, (w * 0.86) / 1010);
  const settle = ease(p / 0.1);
  const near = close * (1.35 - 0.35 * settle);
  const zoom = near * (whole / near) ** back; // even to the eye, and the riders never leave the screen

  // The whole country sits to one side, with 60 pixels kept for the names at its edge.
  const farSide = upright ? 0.5 : Math.min(0.72, 1 - (whole * 505 + 60) / w);
  const side = mix(upright ? 0.56 : 0.6, farSide);
  const screenX = w * (rtl ? 1 - side : side);
  const screenY = mix(h * (upright ? 0.5 : 0.52), upright ? (room.top + room.bottom) / 2 : h * 0.5);
  return {
    x: mix(rider.x, 638) - screenX / zoom,
    y: mix(rider.y, 644) - screenY / zoom,
    w: w / zoom,
    h: h / zoom,
  };
}
