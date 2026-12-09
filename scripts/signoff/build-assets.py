"""Make thumbnails and fill the screenshot table in docs/OWNER_SIGNOFF.md.
usage: python3 scripts/signoff/build-assets.py . <dir from capture-screenshots.mjs>
Full-page shots are copied to docs/signoff/full/, above-the-fold crops to docs/signoff/fold/."""
import re, sys, shutil
from pathlib import Path
from PIL import Image
repo, shots = Path(sys.argv[1]), Path(sys.argv[2])
full = repo / "docs/signoff/full"; fold = repo / "docs/signoff/fold"
full.mkdir(parents=True, exist_ok=True); fold.mkdir(parents=True, exist_ok=True)
PAGES = [("home","Home"),("trails","Trails"),("treks","Multi-day treks"),("groups","Groups & events"),("horses","Meet the horses"),
         ("about","About"),("gallery","Gallery"),("faq","FAQ"),("contact","Book / Contact"),("privacy","Privacy policy")]
for src in sorted(shots.glob("*.jpg")):
    shutil.copy(src, full / src.name)
    im = Image.open(src)
    w = im.width
    h = 812 if w == 375 else 900
    crop = im.crop((0, 0, w, min(h, im.height)))
    if w == 1440:
        crop = crop.resize((960, 600), Image.LANCZOS)
    crop.save(fold / src.name, quality=78)
rows = ['<table>', '<tr><th>Page</th><th>English · phone</th><th>English · desktop</th><th>Arabic · phone</th><th>Arabic · desktop</th></tr>']
for key, label in PAGES:
    cells = []
    for loc in ("en", "ar"):
        for w, tw in ((375, 110), (1440, 220)):
            n = f"{loc}-{key}-{w}.jpg"
            cells.append(f'<td><a href="signoff/full/{n}"><img src="signoff/fold/{n}" width="{tw}" alt="{label}, {"English" if loc=="en" else "Arabic"}, {"phone" if w==375 else "desktop"}"></a></td>')
    rows.append(f"<tr><td><b>{label}</b></td>{''.join(cells)}</tr>")
rows.append("</table>")
doc = repo / "docs/OWNER_SIGNOFF.md"
s = doc.read_text()
head, sep, tail = s.partition("## Appendix A: Screenshots")
assert sep, "appendix heading missing"
if "SCREENSHOT_TABLE" in tail:
    tail = tail.replace("SCREENSHOT_TABLE", "\n".join(rows))
else:
    tail = re.sub(r"<table>.*?</table>", lambda _: "\n".join(rows), tail, flags=re.S)
s = head + sep + tail
doc.write_text(s)
print("ok", len(list(full.glob('*.jpg'))))
