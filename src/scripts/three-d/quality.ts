// 3D gating and the frame-time quality governor. Pure: the engine feeds it frame intervals.

export type Tier = 0 | 1 | 2; // 0 = static fallback

export type GateEnv = {
  reducedMotion: boolean;
  saveData: boolean;
  deviceMemory: number | undefined;
  webgl: boolean;
  sessionOff: boolean;
};

export function can3D(e: GateEnv): boolean {
  if (e.reducedMotion || e.saveData || !e.webgl || e.sessionOff) return false;
  if (e.deviceMemory !== undefined && e.deviceMemory <= 2) return false;
  return true;
}

export function initialTier(o: { coarse: boolean; narrow: boolean }): Tier {
  return o.coarse || o.narrow ? 1 : 2;
}

/** The engine uses min(devicePixelRatio, dpr). */
export const TIERS: Record<1 | 2, { dpr: number; cols: number; rows: number; cedarPoints: number }> = {
  1: { dpr: 1.0, cols: 48, rows: 24, cedarPoints: 1500 },
  2: { dpr: 1.5, cols: 96, rows: 48, cedarPoints: 4000 },
};

const INITIAL_WARMUP = 10;
const RESUME_WARMUP = 3;
const WINDOW = 60;
const DEFAULT_THRESHOLD_MS = 22;
const CAPPED_THRESHOLD_MS = 40;
const CAPPED_MEDIAN_MIN_MS = 30;
const CAPPED_MEDIAN_MAX_MS = 36;
const CAPPED_P90_MAX_MS = 40;

export type Governor = {
  tier: Tier;
  samples: number[];
  warmup: number;
  /** 30 fps-capped mode (40 ms threshold); decided once, on the first full window. */
  capped: boolean;
  /** Whether the capped-mode check has already run. */
  checked: boolean;
};

export function createGovernor(tier: Tier): Governor {
  return { tier, samples: [], warmup: INITIAL_WARMUP, capped: false, checked: false };
}

function percentile(sorted: number[], q: number): number {
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil(q * sorted.length) - 1));
  return sorted[idx];
}

function qualifiesAsCapped(samples: number[]): boolean {
  const sorted = [...samples].sort((a, b) => a - b);
  const mid = sorted.length / 2;
  const median = sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[Math.floor(mid)];
  return (
    median >= CAPPED_MEDIAN_MIN_MS &&
    median <= CAPPED_MEDIAN_MAX_MS &&
    percentile(sorted, 0.9) <= CAPPED_P90_MAX_MS
  );
}

/** Feed one frame interval (ms). Returns a new Governor; never mutates its input. */
export function stepGovernor(g: Governor, frameMs: number): Governor {
  if (g.tier === 0) return g;
  if (g.warmup > 0) return { ...g, warmup: g.warmup - 1 };

  const samples = g.samples.length >= WINDOW ? g.samples.slice(g.samples.length - WINDOW + 1) : g.samples.slice();
  samples.push(frameMs);
  if (samples.length < WINDOW) return { ...g, samples };

  let capped = g.capped;
  let checked = g.checked;
  if (!checked) {
    capped = qualifiesAsCapped(samples);
    checked = true;
  }

  const mean = samples.reduce((s, v) => s + v, 0) / samples.length;
  const threshold = capped ? CAPPED_THRESHOLD_MS : DEFAULT_THRESHOLD_MS;
  if (mean > threshold) {
    const tier: Tier = g.tier === 2 ? 1 : 0;
    return { ...g, tier, samples: [], capped, checked };
  }
  return { ...g, samples, capped, checked };
}

/** Call whenever rAF restarts so one long gap never poisons the window. Never shortens a warm-up
 *  still running (the initial one is longer than a resume's). */
export function resumeGovernor(g: Governor): Governor {
  return { ...g, warmup: Math.max(g.warmup, RESUME_WARMUP) };
}
