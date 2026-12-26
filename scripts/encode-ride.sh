#!/usr/bin/env bash
# Cut the "Ride with us" homepage footage (src/data/rideMedia.ts) from CTR's own masters.
# The media folder stays outside the repo (16 GB); the sunset master is horse-hero-v2/ (git-ignored).
#
#   wide  = 1600x900 for wide screens (canter is square: it sits in a panel; sunset is 9:16: the
#           master is 1080 px wide, so a full-screen 16:9 crop would leave only 608 real pixels).
#   phone = 608x1080. crew and river are filmed straight down, so they are turned a quarter turn
#           rather than cropped: nothing is upside down from above, and the whole shot stays in frame.
#   Every clip is two-pass encoded to its byte budget (scripts/check-ride-media.mjs), 24 fps, no
#   audio. Loops cross-fade their tail into their head. crew-wide is scrubbed by scrolling, so it has
#   a keyframe every 12 frames, no B-frames and no loop fade. Both crew cuts are stored backwards
#   (scrub.ts counts down; the phone loop descends towards the rider): the drone climbs, and a codec
#   can't predict the ground that keeps entering at the edges, so forwards it came out smeared.
#   pines (decision, 2026-12-26): kept. The master is vertical with a washed-out sky, but a 16:9 crop
#   of the path between the trees is strong and drops the sky; vidstab takes out the shake.
#
# Usage: scripts/encode-ride.sh "<media folder>" [clip ...]     (default: every clip)
set -euo pipefail

SRC="${1:?usage: encode-ride.sh <media folder> [clip ...]}"
shift
OUT=public/images/ride
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
mkdir -p "$OUT"
FADE=0.5
GRADE="eq=saturation=1.05:contrast=1.04"

# cut <name> <master> <in> <seconds> <megabytes> <keyframe gap> <loop|once> <filters> [slow-down factor]
cut() {
  local name=$1 src=$2 in=$3 len=$4 mb=$5 gop=$6 mode=$7 slow=${9:-1} graph out_len kbps
  local vf="setpts=${slow}*(PTS-STARTPTS),$8" take
  take=$(awk -v l="$len" -v s="$slow" 'BEGIN { print l / s }')
  local back=""
  case "$mode" in back*) back=",reverse" ;; esac
  if [ "$mode" != back ]; then
    out_len=$(awk -v l="$len" -v f=$FADE 'BEGIN { print l - f }')
    graph="[0:v]${vf},${GRADE},fps=24,format=yuv420p${back},split[a][b];[a]trim=start=${FADE},setpts=PTS-STARTPTS[m];[b]trim=duration=${FADE},setpts=PTS-STARTPTS[h];[m][h]xfade=transition=fade:duration=${FADE}:offset=$(awk -v l="$len" -v f=$FADE 'BEGIN { print l - 2 * f }'),format=yuv420p[v]"
  else
    out_len=$len
    graph="[0:v]${vf},${GRADE},fps=24,format=yuv420p${back}[v]"
  fi
  # 6% under budget leaves room for the container and rate-control overshoot.
  kbps=$(awk -v m="$mb" -v l="$out_len" 'BEGIN { printf "%d", m * 8000 * 0.94 / l }')
  ffmpeg -nostdin -v error -y -ss "$in" -t "$take" -i "$src" -filter_complex "$graph" -map "[v]" -an -c:v ffv1 "$TMP/$name.mkv"
  for pass in 1 2; do
    ffmpeg -nostdin -v error -y -i "$TMP/$name.mkv" -an -c:v libx264 -preset slow -profile:v high -b:v "${kbps}k" $([ "$mode" = back ] && echo "-bf 0 -x264-params zones=0,35,b=1.5/106,119,b=1.6") \
      -g "$gop" -pass $pass -passlogfile "$TMP/$name" -movflags +faststart $([ $pass = 1 ] && echo "-f null /dev/null" || echo "$OUT/$name.mp4")
  done
  # Posters: step the quality down until the file fits (grass is expensive).
  local q w at=(-ss 0)
  # Backwards clips open far away: their picture is the close-up near the end.
  case "$mode" in back) at=(-sseof -0.05) ;; backloop) at=(-sseof -1.2) ;; esac
  for w in 1280 960; do for q in 76 66 56 46 36 30; do
    ffmpeg -nostdin -v error -y "${at[@]}" -i "$TMP/$name.mkv" -frames:v 1 -vf "scale='min($w,iw)':-2" -c:v libwebp -quality $q "$OUT/$name.webp"
    [ "$(stat -c %s "$OUT/$name.webp")" -le 200000 ] && break 2
  done; done
  echo "$name: $(stat -c %s "$OUT/$name.mp4") bytes, poster $(stat -c %s "$OUT/$name.webp")"
}

DN="hqdn3d=3:2:6:4"
WIDE="scale=1600:900:flags=lanczos,$DN"
TALL="scale=608:1080:flags=lanczos,$DN"
# 9:16 window of a 16:9 master, centred at a fraction of its width.
window() { echo "crop=ih*9/16:ih:iw*$1-ih*9/32:0,$TALL"; }

clip_open() {
  local s="$SRC/DJI_20250323164858_0026_D.MP4"
  cut open-wide "$s" 7 12 3.0 96 loop "$WIDE"
  cut open-phone "$s" 11 8 1.2 96 loop "$(window 0.70)"
}
clip_crew() {
  local s="$SRC/DJI_20260723123721_0027_D.MP4"
  cut crew-wide "$s" 3.6 5.0 2.9 12 back "scale=1280:720:flags=lanczos,hqdn3d=4:3:7:5"
  cut crew-phone "$s" 3.6 5.4 0.78 96 backloop "transpose=2,scale=540:960:flags=lanczos,hqdn3d=5:4:9:7"
}
clip_canter() {
  local s="$SRC/JADZ1833.MOV"
  # 60 fps master at half speed: the two riders stay in frame for the whole loop.
  cut canter-wide "$s" 32.45 5 1.4 96 loop "crop=iw:iw:0:ih*0.13,$DN" 2
  cut canter-phone "$s" 32.45 5 0.6 96 loop "crop=iw:iw:0:ih*0.13,scale=720:720:flags=lanczos,$DN" 2
}
clip_river() {
  local s="$SRC/DJI_20260723100445_0003_D.MP4"
  cut river-wide "$s" 21 6.5 1.0 96 loop "$WIDE"
  cut river-phone "$s" 21 6.5 0.42 96 loop "transpose=2,$TALL"
}
clip_ridge() {
  local s="$SRC/DJI_20250323165328_0032_D.MP4"
  cut ridge-wide "$s" 14 6.5 1.1 96 loop "$WIDE"
  cut ridge-phone "$s" 15.5 6 0.45 96 loop "$(window 0.54)"
}
clip_snow() {
  local s="$SRC/DJI_20260115115155_0096_D.MP4"
  cut snow-wide "$s" 10 6 1.1 96 loop "crop=iw:iw*9/16:0:ih*0.44,$WIDE"
  cut snow-phone "$s" 11 6 0.45 96 loop "$TALL"
}
clip_pines() {
  local s="$SRC/DJI_20250329232256_0027_D.MP4"
  ffmpeg -nostdin -v error -y -ss 16 -t 5.5 -i "$s" -vf "scale=1080:-2,vidstabdetect=shakiness=6:accuracy=12:result=$TMP/pines.trf" -f null /dev/null
  ffmpeg -nostdin -v error -y -ss 16 -t 5.5 -i "$s" -an -vf "vidstabtransform=input=$TMP/pines.trf:smoothing=30:zoom=3,unsharp=5:5:0.4" -c:v libx264 -crf 12 -preset fast "$TMP/pines-steady.mp4"
  cut pines-wide "$TMP/pines-steady.mp4" 0 5.5 0.38 96 loop "crop=iw:iw*9/16:0:ih*0.46,$WIDE,eq=gamma=1.18"
  cut pines-phone "$TMP/pines-steady.mp4" 0 5.5 0.45 96 loop "$TALL"
}
clip_sunset() {
  local s=horse-hero-v2/horse-lebflag.MOV
  cut sunset-wide "$s" 22 7 0.9 96 loop "scale=720:1280:flags=lanczos,$DN"
  cut sunset-phone "$s" 22 7 0.45 96 loop "$TALL"
}

[ $# -gt 0 ] || set -- open crew canter river ridge snow pines sunset
for clip in "$@"; do "clip_$clip"; done
