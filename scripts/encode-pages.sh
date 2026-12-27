#!/usr/bin/env bash
# Pictures for the pages other than home and the rides, cut from CTR's own masters:
#   the sharp picture on top of every page     public/images/pages/<page>-{wide,phone}.webp
#   the gallery, small and full screen         public/images/gallery/<id>{-800,}.webp
#   the three pictures on the groups page      public/images/groups/<name>{-s,}.webp
#   three riders, for the homepage's crew      public/images/pages/three-riders-{800,1600}.webp
#   the share image                            public/og-image.jpg
# They are *representative*: riders come first, and no town or landmark is the subject. After a new crop
# of a page top, update its `riders` boxes in src/data/rideMedia.ts: tests/ride.spec.ts checks the words
# against them. `npm run check:media` holds the size limits.
#
# Usage: scripts/encode-pages.sh "<media folder>" [output name ...]     (default: every picture)
# The vertical master (horse-hero-v2/horse-lebflag.MOV) is read from this repo's own folder.
set -euo pipefail

SRC="${1:?usage: encode-pages.sh <media folder> [output name ...]}"
shift
ONLY=" $* "
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
mkdir -p public/images/{pages,gallery,groups}
GRADE="eq=saturation=1.05:contrast=1.04"

wanted() { [ "$ONLY" = "  " ] || [[ "$ONLY" == *" $1 "* ]]; }

# frame <name> <master> <second> <filter>: one graded frame, lossless, at $TMP/<name>.png
frame() {
  local src="$SRC/$2" seek=(-ss "$3")
  [ -f "$src" ] || src="$2"
  case "$2" in *.JPG | *.jpg) seek=() ;; esac
  ffmpeg -nostdin -v error -y "${seek[@]}" -i "$src" -frames:v 1 -vf "$4" "$TMP/$1.png"
}

# fit <name> <out> <longest side> <limit in bytes>: as large and as good as the limit allows
fit() {
  local max q
  for max in "$3" $(($3 * 5 / 6)) $(($3 * 2 / 3)); do for q in 80 70 60 50 42; do
    ffmpeg -nostdin -v error -y -i "$TMP/$1.png" -vf "scale='if(gte(iw,ih),min($max,iw),-2)':'if(gte(iw,ih),-2,min($max,ih))':flags=lanczos" -c:v libwebp -quality $q "$2"
    [ "$(stat -c %s "$2")" -le "$4" ] && break 2
  done; done
  echo "$2: $(stat -c %s "$2") bytes, ${max}px, q$q"
}

# top <page>-<wide|phone> <master> <second> <crop w:h:x:y in master pixels> [extra filter]
top() {
  wanted "$1" || return 0
  frame "$1" "$2" "$3" "crop=$4,hqdn3d=2:1:0:0,$GRADE${5:+,$5}"
  case "$1" in
    *-phone) fit "$1" "public/images/pages/$1.webp" 900 78000 ;; # 4:5, so 720 px wide: the phone's LCP
    *) fit "$1" "public/images/pages/$1.webp" 1920 245000 ;;
  esac
}

# photo <gallery id> <master> <second> [crop]: up to 1600 px, and a small one for the page itself, 800 px
# across (upright photos: 1068 px high, 600 across)
photo() {
  wanted "$1" || return 0
  frame "$1" "$2" "$3" "crop=${4:-iw:ih:0:0},$GRADE"
  fit "$1" "public/images/gallery/$1.webp" 1600 345000
  local small=800
  [ "$(ffprobe -v error -show_entries stream=width,height -of csv=p=0:s=x "$TMP/$1.png" | awk -Fx '{ print ($2 > $1) }')" = 1 ] && small=1068
  fit "$1" "public/images/gallery/$1-800.webp" $small 88000
}

# group <name> <master> <second> <crop>: 4:3 for the groups page
group() {
  wanted "$1" || return 0
  frame "$1" "$2" "$3" "crop=$4,$GRADE"
  fit "$1" "public/images/groups/$1.webp" 960 125000
  fit "$1" "public/images/groups/$1-s.webp" 704 80000
}

CARAVAN=DJI_20250323165133_0029_D.MP4
PLAIN=DJI_20250323162356_0007_D.MP4
MEADOW=DJI_20250323164059_0019_D.MP4
HILL=DJI_20251109122235_0005_D.MP4
SNOW=DJI_20260115115824_0103_D.MP4
RIVER=DJI_20260723100527_0004_D.MP4
FLAG=horse-hero-v2/horse-lebflag.MOV

# On phones the ground under the words and the dark fade is softened where it is all stones and grass:
# it was half the file. On two wide pictures too, lower down.
soft() { echo "split[a][b];[b]gblur=sigma=22[c];[a][c]blend=all_expr='A+(B-A)*clip((Y/H-$1)/0.1,0,1)'"; }

top trails-wide    9P5A8037.JPG 0 "iw:iw*9/16:0:ih*0.08"
top trails-phone   9P5A8037.JPG 0 "ih*0.6:ih*0.75:iw*0.3:ih*0.2" "$(soft 0.59)"
top treks-wide     "$SNOW" 6 1512:850:0:1008
top treks-phone    "$SNOW" 6 1210:1512:151:941
top groups-wide    "$CARAVAN" 23.5 3072:1728:0:432 "$(soft 0.78)"
top groups-phone   "$CARAVAN" 23.5 1270:1587:770:573 "$(soft 0.64)"
top horses-wide    9P5A7938.JPG 0 6000:3375:0:80
top horses-phone   9P5A7938.JPG 0 3200:4000:1100:0
top about-wide     9P5A7956.JPG 0 6000:3375:0:625 "$(soft 0.8)"
top about-phone    9P5A7956.JPG 0 1760:2200:2070:1800 "$(soft 0.62)"
top gallery-wide   "$RIVER" 19.7 1512:850:0:115
top gallery-phone  "$RIVER" 19.7 832:1040:680:457 "$(soft 0.62)"
top faq-wide       "$MEADOW" 15.7 2304:1296:1536:864
top faq-phone      "$MEADOW" 15.7 898:1123:2304:1037 "$(soft 0.62)"
top contact-wide   "$PLAIN" 71.4 2705:1522:1135:216
top contact-phone  "$PLAIN" 71.4 1075:1344:1325:432 "$(soft 0.55)"
top privacy-wide   "$HILL" 55.5 1920:556:0:524
top privacy-phone  "$HILL" 55.5 640:800:710:280
top 404-wide       "$HILL" 5 1380:560:540:500
top 404-phone      DJI_0229.MP4 20 1080:1350:0:500 "$(soft 0.62)"

photo still-crest        DJI_20250323164858_0026_D.MP4 22
photo flag-sunset        "$FLAG" 22.1
photo photo-flag-jeep    9P5A8051.JPG 0
photo tripadvisor-01     brief/assets/tripadvisor_01_1440x960.jpg 0
photo still-caravan      "$CARAVAN" 20
photo photo-group-line   9P5A8037.JPG 0
photo snow               DJI_20260115115155_0096_D.MP4 7.6
photo still-stream       DJI_20260723100445_0003_D.MP4 12
photo photo-three-riders 9P5A7938.JPG 0
photo tripadvisor-02     brief/assets/tripadvisor_02_1440x960.jpg 0
photo aerial             "$FLAG" 5.2
photo still-descent      "$PLAIN" 17
photo photo-rocky-climb  9P5A7956.JPG 0
photo tripadvisor-03     brief/assets/tripadvisor_03_761x507.jpg 0
photo group              "$FLAG" 61.5

group hiking DJI_20260723100951_0007_D.MP4 34 1512:1134:0:1000
group events DJI_20250323165328_0032_D.MP4 37.6 2880:2160:480:0
group custom "$FLAG" 5.2 1080:810:0:850

if wanted three-riders; then
  frame three-riders 9P5A7938.JPG 0 null
  fit three-riders public/images/pages/three-riders-1600.webp 1600 200000
  fit three-riders public/images/pages/three-riders-800.webp 800 80000
fi
if wanted og-image; then
  frame og-image 9P5A8051.JPG 0 "scale=1200:630:force_original_aspect_ratio=increase:flags=lanczos,crop=1200:630"
  ffmpeg -nostdin -v error -y -i "$TMP/og-image.png" -q:v 3 public/og-image.jpg
fi
