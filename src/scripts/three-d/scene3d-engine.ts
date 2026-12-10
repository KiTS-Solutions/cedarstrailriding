// Stub engine. Task 11 replaces this file with the real WebGL engine (OGL + scenes).
// Contract consumed by loader.ts: start(mounts, tier). Visually a no-op: the build-time SVG
// fallbacks stay on screen; the attribute only marks that the chunk was loaded.
import type { Tier } from "./quality.ts";

export function start(mounts: HTMLElement[], tier: Tier): void {
  for (const mount of mounts) mount.dataset.engine = `stub-${tier}`;
}
