# Writes images/home/bg-gaussians-{1..5}.svg: soft clusters of 2D gaussians (rotated ellipses in PNU blue,
# cyan and violet, plus a few sparkles) that sit in a corner of the white home sections, echoing the hero.
# Run: python3 tools/make_bg_gaussians.py
import math, os, random

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "images", "home")
COLS = ["#2f7bff", "#3fd3e0", "#6ea4ff", "#a99bff"]


def cluster(seed, w, h, cx, cy, spread, n, sparkles):
    r = random.Random(seed)
    g = "".join('<radialGradient id="c%d"><stop offset="0" stop-color="%s"/><stop offset="1" stop-color="%s" stop-opacity="0"/></radialGradient>' % (i, c, c)
                for i, c in enumerate(COLS))
    o = ['<svg xmlns="http://www.w3.org/2000/svg" width="%d" height="%d" viewBox="0 0 %d %d"><defs>%s</defs>' % (w, h, w, h, g)]
    for _ in range(n):
        d = abs(r.gauss(0, 1)) * spread; a = r.uniform(0, 6.283)
        x, y = cx + math.cos(a) * d, cy + math.sin(a) * d * .75
        big = max(.35, 1 - d / (spread * 2.6))
        rx, ry = r.uniform(18, 70) * big, r.uniform(8, 26) * big
        op = r.uniform(.16, .42) * (.5 + .5 * big)
        o.append('<ellipse cx="%.0f" cy="%.0f" rx="%.0f" ry="%.0f" fill="url(#c%d)" opacity="%.2f" transform="rotate(%.0f %.0f %.0f)"/>'
                 % (x, y, rx, ry, r.randrange(len(COLS)), op, r.uniform(0, 180), x, y))
    for _ in range(sparkles):
        d = abs(r.gauss(0, 1)) * spread * 1.2; a = r.uniform(0, 6.283)
        x, y = cx + math.cos(a) * d, cy + math.sin(a) * d * .75
        s = r.uniform(1.6, 3.2)
        o.append('<circle cx="%.0f" cy="%.0f" r="%.1f" fill="%s" opacity="%.2f"/>' % (x, y, s, r.choice(COLS[:3]), r.uniform(.45, .8)))
    o.append("</svg>")
    return "".join(o)


os.makedirs(OUT, exist_ok=True)
for i, (seed, cx, cy) in enumerate(((11, 380, 150), (23, 140, 170), (37, 380, 200), (53, 380, 190), (71, 140, 190)), 1):
    open(os.path.join(OUT, "bg-gaussians-%d.svg" % i), "w").write(cluster(seed, 520, 380, cx, cy, 120, 46, 14))
print("ok")
