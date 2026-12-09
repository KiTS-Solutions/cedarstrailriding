"""Render docs/OWNER_SIGNOFF.md to a print HTML (appendix as one page per site page).
Needs python-markdown. Then: node scripts/signoff/html-to-pdf.mjs <html> docs/signoff/<name>.pdf
usage: python3 scripts/signoff/render-pdf-html.py . /tmp/signoff.html"""
import re, sys, markdown
from pathlib import Path
repo = Path(sys.argv[1]); out = Path(sys.argv[2])
md = (repo / "docs/OWNER_SIGNOFF.md").read_text()
body_md, appendix = md.split("## Appendix A: Screenshots", 1)
intro = appendix.split("<table>")[0]
html = markdown.markdown(body_md, extensions=["tables"]).replace("<li>[ ] ", "<li class=\"box\">☐ ")
# Repo-relative links (e.g. SETUP_WALKTHROUGH.md) mean nothing in a PDF and would resolve to a
# local file:// path: keep their text only.
html = re.sub(r"<p>Printable version.*?</p>", "", html)  # the PDF is that version
html = re.sub(r'<a href="(?!https?:)[^"]*">(.*?)</a>', r"\1", html)
html = html.replace("<h2>8. Approval</h2>", "<h2 class=\"pb\">8. Approval</h2>")
html += "<h2 class='pb'>Appendix A: Screenshots</h2>" + markdown.markdown(intro.replace(" Click a thumbnail to open it at full size.", ""))
html += "<p>The phone and desktop images below show the first screen of each page; full-page captures accompany this document as separate files.</p>"
pages = re.findall(r'<tr><td><b>([^<]+)</b></td>(.*?)</tr>', appendix)
for label, cells in pages:
    srcs = re.findall(r'src="(signoff/fold/[^"]+)"', cells)
    en_p, en_d, ar_p, ar_d = srcs
    html += f"""<section class="shot pb"><h3>{label}</h3>
<div class="row"><figure><img class="ph" src="{en_p}"><figcaption>English · phone</figcaption></figure><figure><img class="dt" src="{en_d}"><figcaption>English · desktop</figcaption></figure></div>
<div class="row"><figure><img class="ph" src="{ar_p}"><figcaption>Arabic · phone</figcaption></figure><figure><img class="dt" src="{ar_d}"><figcaption>Arabic · desktop</figcaption></figure></div></section>"""
css = """
@page { size: A4; margin: 16mm 15mm; }
body { font-family: 'Inter', 'Helvetica Neue', Arial, sans-serif; font-size: 10pt; color: #1c241f; line-height: 1.45; }
h1 { font-family: Georgia, serif; color: #3c4710; font-size: 20pt; margin: 0 0 4pt; }
h2 { font-family: Georgia, serif; color: #3c4710; font-size: 14pt; border-bottom: 1.5pt solid #c9a227; padding-bottom: 3pt; margin-top: 18pt; }
h3 { color: #3c4710; font-size: 11pt; margin: 12pt 0 4pt; }
table { border-collapse: collapse; width: 100%; margin: 6pt 0 10pt; font-size: 9pt; page-break-inside: auto; }
tr { page-break-inside: avoid; }
th, td { border: 0.6pt solid #cfc7b2; padding: 4pt 5pt; vertical-align: top; text-align: left; }
th { background: #f5efe2; }
code { font-size: 8.5pt; background: #f5efe2; padding: 0 2pt; }
hr { border: 0; border-top: 0.6pt solid #cfc7b2; margin: 12pt 0; }
a { color: #3c4710; }
.pb { page-break-before: always; }
li.box { list-style: none; margin-left: -14pt; font-size: 11pt; margin-bottom: 4pt; }
td { height: 14pt; }
.shot h3 { font-size: 13pt; }
.row { display: flex; gap: 6mm; align-items: flex-start; margin-bottom: 5mm; }
figure { margin: 0; }
figcaption { font-size: 8pt; color: #596334; margin-top: 2pt; }
img.ph { width: 40mm; border: 0.5pt solid #cfc7b2; }
img.dt { width: 128mm; border: 0.5pt solid #cfc7b2; }
"""
out.write_text(f"<!doctype html><html lang='en'><head><meta charset='utf-8'><title>CTR sign-off pack</title><base href='file://{repo.resolve()}/docs/'><style>{css}</style></head><body>{html}</body></html>")
print("ok", len(pages))
