# Regenerates every Android icon and splash from the 4a design (tanpura string).
# Needs: pip install playwright pillow && playwright install chromium (or edit executable_path).
from playwright.sync_api import sync_playwright
import os
RES=os.path.join(os.path.dirname(os.path.abspath(__file__)),"..","android","app","src","main","res")
GOLD="#f2b84b"; PLUM="#23192b"; RED="#a33a27"
# Concept 4a, drawn in a 140x140 box (content spans ~x12..130, y46..100)
def art(ink=PLUM, dot=RED, neck=0.18):
    return f'''<path fill-rule="evenodd" fill="{ink}" d="M34 56a22 22 0 1 0 0.01 0zM34 70a8 8 0 1 1-0.01 0z"/>
<rect x="52" y="74" width="72" height="8" rx="4" fill="{ink}" opacity="{neck}"/>
<path d="M44 70 C 50 46, 58 46, 63 70 S 73 90, 78 70 S 85 60, 90 70 S 95 74, 100 70 L 124 70" fill="none" stroke="{ink}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
<circle cx="124" cy="70" r="6" fill="{dot}"/>'''
def placed(size_units, scale, **kw):
    # centre the art (centre ~ 71,73) in a square of size_units
    c=size_units/2
    return f'<g transform="translate({c},{c}) scale({scale}) translate(-71,-73)">{art(**kw)}</g>'
def svg(vb, body, w, h=None):
    h=h or w
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="{vb}">{body}</svg>'
DENS={"mdpi":1,"hdpi":1.5,"xhdpi":2,"xxhdpi":3,"xxxhdpi":4}
jobs=[]
for d,f in DENS.items():
    fg=int(108*f); lg=int(48*f)
    # adaptive foreground: 108 canvas, art inside the 66-unit safe zone
    jobs.append((f"{RES}/mipmap-{d}/ic_launcher_foreground.png", svg("0 0 108 108", placed(108,0.46), fg)))
    jobs.append((f"{RES}/mipmap-{d}/ic_launcher_monochrome.png", svg("0 0 108 108", placed(108,0.46,ink="#000",dot="#000",neck=0.4), fg)))
    # legacy square and round icons (pre-Android 8)
    jobs.append((f"{RES}/mipmap-{d}/ic_launcher.png", svg("0 0 48 48", f'<rect x="2" y="2" width="44" height="44" rx="10" fill="{GOLD}"/>'+placed(48,0.25), lg)))
    jobs.append((f"{RES}/mipmap-{d}/ic_launcher_round.png", svg("0 0 48 48", f'<circle cx="24" cy="24" r="22" fill="{GOLD}"/>'+placed(48,0.235), lg)))
# splash screens (older Android): plum background, gold icon in the middle
import glob
from PIL import Image
for p in glob.glob(f"{RES}/drawable*/splash.png"):
    w,h=Image.open(p).size; s=min(w,h)*0.32
    body=f'<rect width="{w}" height="{h}" fill="{PLUM}"/><g transform="translate({(w-s)/2},{(h-s)/2}) scale({s/140})"><rect width="140" height="140" rx="32" fill="{GOLD}"/>{art()}</g>'
    jobs.append((p, svg(f"0 0 {w} {h}", body, w, h)))
# preview + Play Store size
jobs.append((os.path.join(os.path.dirname(os.path.abspath(__file__)),"icon-512.png"), svg("0 0 140 140", f'<rect width="140" height="140" fill="{GOLD}"/>{art()}', 512)))
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path="/usr/bin/google-chrome")
    pg=b.new_page()
    for path,s in jobs:
        import re
        w,h=[int(float(x)) for x in re.search(r'width="([\d.]+)" height="([\d.]+)"',s).groups()]
        pg.set_viewport_size({"width":w,"height":h})
        pg.set_content(f'<html><body style="margin:0;background:transparent">{s}</body></html>')
        pg.locator("svg").screenshot(path=path, omit_background=True)
    b.close()
print(len(jobs),"rendered")
