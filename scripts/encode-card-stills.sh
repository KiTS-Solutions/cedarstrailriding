#!/usr/bin/env bash
# Card stills (2026-12-10): one frame per trail card and per groups experience card, pulled
# from CTR's own footage. Until per-trail photos exist these are *representative* frames:
# rider-forward picks where the landscape is incidental, so a card never reads as "this is
# where that trail goes". Swap any of them by changing the line below and re-running.
#
# Usage: scripts/encode-card-stills.sh "<media folder>"   (the 2026-12 media drop)
# Writes public/images/cards/<id>-{640,960}.webp (16:10). Same grade as encode-footage.sh.
set -euo pipefail

SRC_DIR="${1:?usage: encode-card-stills.sh <media folder>}"
OUT="public/images/cards"
mkdir -p "$OUT"
GRADE="eq=saturation=1.06:contrast=1.03"

# card <id> <source> <seek seconds> [extra filter, e.g. hflip]
card() {
  local id="$1" file="$2" t="$3" extra="${4:+,$4}"
  [ -f "$file" ] || file="$SRC_DIR/$file"
  for w in 640 960; do
    local h=$((w * 10 / 16))
    ffmpeg -hide_banner -loglevel error -y -ss "$t" -i "$file" -frames:v 1 \
      -vf "scale=${w}:${h}:force_original_aspect_ratio=increase:flags=lanczos,crop=${w}:${h},gblur=sigma=0.6,${GRADE}${extra}" \
      -c:v libwebp -quality 50 "$OUT/$id-$w.webp"
    [ -s "$OUT/$id-$w.webp" ] || { echo "empty output: $id-$w" >&2; exit 1; }
  done
}

# Trail cards (ids = slugified trail names, src/data/trails.ts)
card mini-trail          JADZ1830.MOV                    33.3
card wild-pines          DJI_20250329232256_0027_D.MP4   17.0
card pines-wild-pines    DJI_20250329232256_0027_D.MP4    5.0 hflip
card rocky-trail          DJI_20250309095855_0001_D.MP4   30.0
card green-fields         DJI_20260723100951_0007_D.MP4   22.0
card panoramic-trail     DJI_20250323162356_0007_D.MP4   71.0
card mir-amin-palace     DJI_20250309095855_0001_D.MP4   20.0
card beiteddine-palace   DJI_20251109122235_0005_D.MP4   55.4
card barouk-cedars-trail JADZ1833.MOV                    40.0
card marj-bisri-trail    DJI_20260723100445_0003_D.MP4   25.7
card north-to-south      DJI_20250323165133_0029_D.MP4   23.5
card private-tours       JADZ1830.MOV                    43.0
# Groups experience cards
card exp-hiking          DJI_20260723100951_0007_D.MP4   34.0
card exp-events          DJI_20250323165328_0032_D.MP4   37.6
card exp-custom          horse-hero-v2/horse-lebflag.MOV 23.0

du -ch "$OUT"/*.webp | tail -1
