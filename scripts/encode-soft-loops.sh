#!/usr/bin/env bash
# Pre-softened copies of the ambient loops for AmbientBackdrop.astro's standalone mode.
#
# The backdrop look (blur + saturate 1.15 + brightness 0.62) used to be a CSS filter on a
# 540x960 <video>: the compositor re-ran it over the whole section on every video frame. Baked in
# here at 180x320 (upscaled by the browser, which adds to the softness) the backdrop is a plain
# scaled video quad and the file is a fraction of the size.
#
# Usage: scripts/encode-soft-loops.sh            (all ambient loops in public/)
#        scripts/encode-soft-loops.sh <clip.mp4>  (one; writes <clip>-soft.mp4 next to it)
set -euo pipefail

soft() {
  local in="$1" out="${1%.mp4}-soft.mp4"
  ffmpeg -hide_banner -loglevel error -y -i "$in" -an \
    -vf "scale=180:320:flags=area,gblur=sigma=1.2,eq=saturation=1.15,colorchannelmixer=rr=0.62:gg=0.62:bb=0.62,format=yuv420p" \
    -c:v libx264 -preset slow -crf 30 -g 48 -movflags +faststart "$out"
  echo "$out $(stat -c %s "$out") bytes"
}

if [ $# -gt 0 ]; then
  for f in "$@"; do soft "$f"; done
else
  for f in public/images/hero/v2/ambient-*.mp4 public/images/footage/ambient-*.mp4; do
    case "$f" in *-soft.mp4) continue ;; esac
    soft "$f"
  done
fi
