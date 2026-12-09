#!/usr/bin/env bash
# Encode the 2026-12 CTR media drop for the site (docs/redesign/footage-picklist.md).
# The masters stay outside the repo (16 GB): pass their folder as the only argument.
#
#   hero v3      = landscape drone loop for wide screens, built exactly like the v2 hero
#                  (scripts/encode-hero-v2.sh): three shots joined with XF-second crossfades,
#                  segment lengths solved so each shot change is centred on an act hand-off
#                  (0.32 / 0.68 of a 13.0 s loop, HERO_SEGMENT_BOUNDARIES in
#                  src/scripts/hero-math.ts), tail crossfaded into the head for a seamless loop.
#                  Phones in portrait keep the vertical v2 loop (src/data/heroMedia.ts).
#   ambient-*    = 9:16 seamless loops for the page-band panels (540x960, like v2's).
#   photos       = WebP at 1600 and 800 px wide, plus the 1200x630 share image.
#   stills       = gallery frames from the landscape drone clips.
#
# Usage: scripts/encode-footage.sh "<media folder>"
# Env:   HD_CRF (34) LITE_CRF (34) LOOP_CRF (33) DENOISE (hqdn3d=4:3:8:6)
# Aerial grass, rock and water are high-entropy: stronger denoise and CRF than the v2 iPhone
# footage keep these near the v2 file sizes, and the hero/band scrims hide the softening.
set -euo pipefail

SRC_DIR="${1:?usage: encode-footage.sh <media folder>}"
HERO="public/images/hero/v3"
AMB="public/images/footage"
PHOTO="public/images/photos"
mkdir -p "$HERO" "$AMB" "$PHOTO"
src() { printf '%s/%s' "$SRC_DIR" "$1"; }

FPS=24
XF=0.4
SEG_A=4.36 SEG_B=5.08 SEG_C=4.36
# Shot A: a line of riders crossing a stony meadow under the snow-capped range.
A_SRC=DJI_20250323165328_0032_D.MP4 A_IN=28.60
# Shot B: the caravan on a rocky ridge as the drone closes in.
B_SRC=DJI_20250323165133_0029_D.MP4 B_IN=15.50
# Shot C: riders cantering past the camera across open ground.
C_SRC=DJI_20250323163750_0015_D.MP4 C_IN=49.00

COMMON=(-an -c:v libx264 -preset slow -pix_fmt yuv420p -movflags +faststart)
# Bright, high-detail aerial footage: the drones record a slight colour cast and a lot of grass
# texture. A touch of denoise keeps the bitrate sane; scrims sit on top anyway.
GRADE="eq=saturation=1.06:contrast=1.03"

hero() {
  local w="$1" h="$2" crf="$3" out="$4"
  local s="scale=${w}:${h}:force_original_aspect_ratio=increase:flags=lanczos,crop=${w}:${h},${DENOISE:-hqdn3d=4:3:8:6},${GRADE},fps=${FPS},format=yuv420p"
  local a_len b_len c_len off1 off2 total seam
  a_len="$(awk -v a=$SEG_A -v x=$XF 'BEGIN { print a + x }')"
  b_len=$SEG_B c_len=$SEG_C
  off1=$SEG_A
  off2="$(awk -v a="$a_len" -v b=$b_len -v x=$XF 'BEGIN { printf "%.3f", a + b - 2 * x }')"
  total="$(awk -v a="$a_len" -v b=$b_len -v c=$c_len -v x=$XF 'BEGIN { printf "%.3f", a + b + c - 2 * x }')"
  seam="$(awk -v t="$total" -v x=$XF 'BEGIN { printf "%.3f", t - 2 * x }')"
  ffmpeg -hide_banner -loglevel error -y \
    -ss "$(awk -v a=$A_IN -v x=$XF 'BEGIN { print a - x }')" -t "$a_len" -i "$(src $A_SRC)" \
    -ss "$B_IN" -t "$b_len" -i "$(src $B_SRC)" \
    -ss "$C_IN" -t "$c_len" -i "$(src $C_SRC)" \
    -filter_complex "\
[0:v]${s},trim=duration=${a_len},setpts=PTS-STARTPTS[a];\
[1:v]${s},trim=duration=${b_len},setpts=PTS-STARTPTS[b];\
[2:v]${s},trim=duration=${c_len},setpts=PTS-STARTPTS[c];\
[a][b]xfade=transition=fade:duration=${XF}:offset=${off1}[ab];\
[ab][c]xfade=transition=fade:duration=${XF}:offset=${off2}[abc];\
[abc]split[m0][h0];\
[m0]trim=start=${XF},setpts=PTS-STARTPTS[m];\
[h0]trim=duration=${XF},setpts=PTS-STARTPTS[hd];\
[m][hd]xfade=transition=fade:duration=${XF}:offset=${seam}[v]" \
    -map "[v]" "${COMMON[@]}" -r "$FPS" -g 48 -crf "$crf" "$out"
}

# loop <file> <in> <len> <fade> <out>: 540x960 seamless loop (tail crossfades into the head).
loop() {
  local file="$1" in="$2" len="$3" f="$4" out="$5"
  local s="scale=540:960:force_original_aspect_ratio=increase:flags=lanczos,crop=540:960,${DENOISE:-hqdn3d=4:3:8:6},${GRADE},fps=${FPS},format=yuv420p"
  local off; off="$(awk -v l="$len" -v f="$f" 'BEGIN { printf "%.3f", l - f }')"
  ffmpeg -hide_banner -loglevel error -y \
    -ss "$(awk -v i="$in" -v f="$f" 'BEGIN{print i+f}')" -t "$len" -i "$(src "$file")" \
    -ss "$in" -t "$f" -i "$(src "$file")" \
    -filter_complex "[0:v]${s},setpts=PTS-STARTPTS[m];[1:v]${s},setpts=PTS-STARTPTS[h];\
[m][h]xfade=transition=fade:duration=${f}:offset=${off}[v]" \
    -map "[v]" "${COMMON[@]}" -r "$FPS" -g 48 -crf "${LOOP_CRF:-33}" "$out"
}

# still <video> <out.webp> [seek] [filter] [quality]
still() {
  ffmpeg -hide_banner -loglevel error -y -ss "${3:-0}" -i "$1" -frames:v 1 \
    -vf "${4:-null}" -c:v libwebp -quality "${5:-70}" "$2"
}
# photo <jpg> <out.webp> <width> <quality> (no input seek: it yields an empty file on stills)
photo() {
  ffmpeg -hide_banner -loglevel error -y -i "$1" -frames:v 1 \
    -vf "scale=$3:-2:flags=lanczos" -c:v libwebp -quality "$4" "$2"
  [ -s "$2" ] || { echo "empty output: $2" >&2; exit 1; }
}

# ---- Hero (landscape, wide screens) ----
hero 1280 720 "${HD_CRF:-34}" "$HERO/play-hd.mp4"
hero 960 540 "${LITE_CRF:-34}" "$HERO/play-lite.mp4"
# Poster = frame 0 so the poster -> video swap is seamless.
still "$HERO/play-hd.mp4" "$HERO/poster-hd.webp" 0 "gblur=sigma=0.8" 55

# ---- Page-band loops (9:16) ----
loop DJI_20260723100951_0007_D.MP4 40.0 6.0 0.8 "$AMB/ambient-vineyard.mp4"
loop DJI_20260115115824_0103_D.MP4 9.0 6.0 0.8 "$AMB/ambient-snow.mp4"
# Riders filing along the gravel bank (the open-water stretch later in the clip triples the size).
loop DJI_20260723100527_0004_D.MP4 4.0 6.0 0.8 "$AMB/ambient-river.mp4"
for n in vineyard snow river; do still "$AMB/ambient-$n.mp4" "$AMB/ambient-$n.webp" 0 null 66; done

# ---- Photos ----
for p in 9P5A8051 9P5A8037 9P5A7938 9P5A7956; do
  photo "$(src "$p.JPG")" "$PHOTO/$p-1600.webp" 1600 72
  photo "$(src "$p.JPG")" "$PHOTO/$p-800.webp" 800 72
done
# Share image: 1200x630 (1.91:1), the flag-and-riders photo.
ffmpeg -hide_banner -loglevel error -y -i "$(src 9P5A8051.JPG)" -frames:v 1 \
  -vf "scale=1200:630:force_original_aspect_ratio=increase:flags=lanczos,crop=1200:630" \
  -q:v 3 public/og-image.jpg

# ---- Gallery stills from the landscape drone clips (1024x576) ----
G="scale=1024:576:force_original_aspect_ratio=increase:flags=lanczos,crop=1024:576,${GRADE}"
still "$(src DJI_20250323162356_0007_D.MP4)" "$AMB/still-descent.webp" 17 "$G"
still "$(src DJI_20250323164858_0026_D.MP4)" "$AMB/still-crest.webp" 22 "$G"
still "$(src DJI_20260723100445_0003_D.MP4)" "$AMB/still-stream.webp" 12 "$G"
still "$(src DJI_20250323165133_0029_D.MP4)" "$AMB/still-caravan.webp" 20 "$G"

for f in "$HERO"/*.mp4 "$AMB"/*.mp4; do
  printf '%-48s %9s B  %ss\n' "$f" "$(stat -c %s "$f")" \
    "$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$f")"
done
ls -l "$HERO"/*.webp "$AMB"/*.webp "$PHOTO" public/og-image.jpg
