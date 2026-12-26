#!/usr/bin/env bash
# One picture per ride page, and one for the list (src/data/rideMedia.ts, ridePictures), cut from CTR's own masters.
# They are *representative*: riders come first, and no town or landmark is the subject. Every crop keeps
# the riders in the upper part and plain ground below, where the ride's name and buttons go. After a new
# crop, update that ride's `riders` boxes: tests/ride.spec.ts checks the words against them.
#
#   wide  = 16:9, at most 1920 px, <= 250 KB      phone = 9:16, at most 900 px, <= 200 KB
# Panoramic Trail, Barouk Cedars (wide) and Marj Bisri (wide) use homepage films instead.
#
# Usage: scripts/encode-ride-pages.sh "<media folder>" [output name ...]     (default: every picture)
set -euo pipefail

SRC="${1:?usage: encode-ride-pages.sh <media folder> [output name ...]}"
shift
OUT=public/images/rides
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
mkdir -p "$OUT"
GRADE="eq=saturation=1.05:contrast=1.04"
ONLY=" $* "

# cut <output name> <master> <second> <crop w:h:x:y in master pixels> [extra filter]
cut() {
  local name=$1 src="$SRC/$2" at=$3 crop=$4 extra="${5:+,$5}" max q
  [ "$ONLY" = "  " ] || [[ "$ONLY" == *" $name "* ]] || return 0
  local size=1920 limit=250000
  case "$name" in
    trails-phone) size=720 limit=70000 ;; # the largest thing on a phone's first screen (LCP)
    *-phone) size=900 limit=200000 ;;
  esac
  local seek=(-ss "$at")
  case "$2" in *.JPG) seek=() ;; esac
  ffmpeg -nostdin -v error -y "${seek[@]}" -i "$src" -frames:v 1 -vf "crop=$crop,hqdn3d=2:1:0:0,$GRADE$extra" "$TMP/$name.png"
  for max in $size $((size * 5 / 6)) $((size * 2 / 3)); do for q in 80 70 60 50 42; do
    ffmpeg -nostdin -v error -y -i "$TMP/$name.png" -vf "scale='min($max,iw)':-2:flags=lanczos" -c:v libwebp -quality $q "$OUT/$name.webp"
    [ "$(stat -c %s "$OUT/$name.webp")" -le $limit ] && break 2
  done; done
  echo "$name: $(stat -c %s "$OUT/$name.webp") bytes, ${max}px, q$q"
}

FIELD=DJI_20250323163750_0015_D.MP4
PINES=DJI_20250329232256_0027_D.MP4
ROCKS=DJI_20250309095855_0001_D.MP4
HILL=DJI_20251109122235_0005_D.MP4

cut mini-trail-wide         "$FIELD" 68 2600:1462:560:560
cut mini-trail-phone        "$FIELD" 68 844:1500:1500:660
cut wild-pines-wide         "$PINES" 32 2160:1215:0:2007
cut wild-pines-phone        "$PINES" 32 1260:2240:0:1600
cut pines-wild-pines-wide   "$PINES" 8 2160:1215:0:2087 hflip
cut pines-wild-pines-phone  "$PINES" 8 1215:2160:90:1680 hflip
cut rocky-trail-wide        "$ROCKS" 30 2160:1215:0:1705
cut rocky-trail-phone       "$ROCKS" 30 1600:2844:390:996
cut green-fields-wide       "$FIELD" 52 2880:1620:1060:540
cut green-fields-phone      "$FIELD" 50 844:1500:1670:660
cut mir-amin-palace-wide    "$ROCKS" 20 2160:1215:0:1627
cut mir-amin-palace-phone   "$ROCKS" 20 1912:3400:248:440
cut beiteddine-palace-wide  "$HILL" 90 1600:900:100:90
cut beiteddine-palace-phone "$HILL" 90 607:1080:660:0
cut barouk-cedars-trail-phone DJI_20250323164858_0026_D.MP4 12 1070:1902:2130:258
cut marj-bisri-trail-phone  DJI_20260723100527_0004_D.MP4 50 1224:2176:288:512
cut north-to-south-wide     DJI_20250323165133_0029_D.MP4 17 2400:1350:900:450
cut north-to-south-phone    DJI_20250323165133_0029_D.MP4 17 1215:2160:1360:0
cut private-tours-wide      9P5A8051.JPG 0 "iw*0.84:iw*0.84*9/16:iw*0.03:ih*0.17"
cut private-tours-phone     9P5A8051.JPG 0 "ih*9/16:ih:0:0"

# The top of the ride list, /trails/ (listPicture): the riders come down the upper left. On phones the
# stones below them, under the words and the dark fade, are softened: they were half the file.
SOFT="split[a][b];[b]gblur=sigma=22[c];[a][c]blend=all_expr='A+(B-A)*clip((Y/H-0.59)/0.1,0,1)'"
cut trails-wide             9P5A8037.JPG 0 "iw:iw*9/16:0:ih*0.08"
cut trails-phone            9P5A8037.JPG 0 "ih*0.6:ih*0.75:iw*0.3:ih*0.2" "$SOFT"

# The same pictures closer in, for the ride list: 16:10, 800 px <= 125 KB and 704 px <= 80 KB. Left, top
# and width of the crop as shares of the ride page's own picture (or its film's poster), so list and page
# always match.
card() {
  local name="$1-card" from="public/images/${5:-rides/$1}-wide.webp" out size limit q
  [ "$ONLY" = "  " ] || [[ "$ONLY" == *" $name "* ]] || return 0
  for size in 800:500 704:440; do
    out="$OUT/$name.webp" limit=125000
    [ $size = 800:500 ] || { out="$OUT/$name-s.webp"; limit=80000; }
    for q in 78 70 60 50 42 36 30; do
      ffmpeg -nostdin -v error -y -i "$from" -vf "crop=iw*$4:iw*$4*10/16:iw*$2:ih*$3,scale=$size:flags=lanczos" -c:v libwebp -quality $q "$out"
      [ "$(stat -c %s "$out")" -le $limit ] && break
    done
    echo "$out: $(stat -c %s "$out") bytes, q$q"
  done
}
card mini-trail          0.18 0.2  0.62
card wild-pines          0.05 0.12 0.55
card pines-wild-pines    0.42 0.05 0.55
card rocky-trail         0.13 0.05 0.8
card green-fields        0.3  0.1  0.65
card panoramic-trail     0.02 0.16 0.75 ride/ridge
card mir-amin-palace     0.15 0.05 0.8
card beiteddine-palace   0.35 0.15 0.5
card barouk-cedars-trail 0.4  0.3  0.42 ride/open
card marj-bisri-trail    0.05 0.1  0.8  ride/river
card north-to-south      0.12 0.1  0.65
card private-tours       0.2  0.08 0.75
