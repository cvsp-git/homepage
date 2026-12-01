# Generates _includes/focus-art.html (run: python3 tools/make_focus_art.py): three line-and-gaussian illustrations for the research focus cards.
import math, os, random

W, H = 360, 150
CY, BL, WH, GO, PU = "#3fd3e0", "#6ea4ff", "#ffffff", "#e7b35a", "#a99bff"
MONO = 'font-family="IBM Plex Mono, monospace"'


def arrow(x1, y1, x2, y2, col, w=1.4, head=6, dash=None):
    """A straight arrow whose head is drawn along the line's own direction (so it never looks broken)."""
    a = math.atan2(y2 - y1, x2 - x1)
    hx1, hy1 = x2 - head * math.cos(a - .45), y2 - head * math.sin(a - .45)
    hx2, hy2 = x2 - head * math.cos(a + .45), y2 - head * math.sin(a + .45)
    d = f' stroke-dasharray="{dash}"' if dash else ''
    return (f'<path d="M{x1:.1f} {y1:.1f}L{x2:.1f} {y2:.1f}" stroke="{col}" stroke-width="{w}" fill="none" stroke-linecap="round"{d}/>'
            f'<path d="M{hx1:.1f} {hy1:.1f}L{x2:.1f} {y2:.1f}L{hx2:.1f} {hy2:.1f}" stroke="{col}" stroke-width="{w}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>')


def splat(x, y, rx, ry, rot, grad, op):
    return f'<ellipse cx="{x:.1f}" cy="{y:.1f}" rx="{rx:.1f}" ry="{ry:.1f}" transform="rotate({rot:.0f} {x:.1f} {y:.1f})" fill="url(#{grad})" opacity="{op:.2f}"/>'


def grads(prefix, cols):
    return "".join(f'<radialGradient id="{prefix}{i}"><stop offset="0" stop-color="{c}"/><stop offset=".55" stop-color="{c}" stop-opacity=".55"/><stop offset="1" stop-color="{c}" stop-opacity="0"/></radialGradient>'
                   for i, c in enumerate(cols))


def card1():
    """3D/4D world modeling: a small scene (tree, rock, ground) reconstructed from gaussians, seen by two cameras;
    a ball moves over time and a timeline marks four moments (the 4th dimension)."""
    r = random.Random(3); o = []
    o.append('<defs>' + grads("g1-", ["#3fd3e0", "#6ea4ff", "#5fd08a", "#e7b35a", "#a99bff", "#ffffff"]) + '</defs>')
    # ground: a perspective grid
    for k in range(9):
        x0 = 70 + k * 27.5
        o.append(f'<path d="M{x0:.1f} 104L{180 + (x0 - 180) * 1.7:.1f} 132" stroke="#6f8fbf" stroke-width=".8" opacity=".55"/>')
    for yy, x0, x1 in ((104, 70, 290), (113, 52, 308), (122, 33, 327), (131, 14, 346)):
        o.append(f'<path d="M{x0} {yy}H{x1}" stroke="#6f8fbf" stroke-width=".8" opacity=".55"/>')
    # tree: trunk + crown, each a cloud of gaussians
    for _ in range(14):
        o.append(splat(150 + r.gauss(0, 2), 92 + r.uniform(-12, 10), r.uniform(2, 3.5), r.uniform(5, 8), r.uniform(-15, 15), "g1-3", r.uniform(.5, .8)))
    for _ in range(70):
        a = r.uniform(0, 6.283); d = math.sqrt(r.random())
        x, y = 150 + math.cos(a) * d * 26, 60 + math.sin(a) * d * 22
        o.append(splat(x, y, r.uniform(3, 7), r.uniform(2, 5), r.uniform(0, 180), "g1-2" if r.random() < .75 else "g1-0", r.uniform(.45, .85)))
    # rock
    for _ in range(26):
        a = r.uniform(3.14, 6.283); d = math.sqrt(r.random())
        o.append(splat(205 + math.cos(a) * d * 20, 104 + math.sin(a) * d * 13, r.uniform(3, 6), r.uniform(2, 4), r.uniform(0, 180), "g1-4", r.uniform(.45, .8)))
    # moving ball: four moments along an arc, fading into the past
    pts = [(236, 66), (258, 50), (281, 46), (302, 56)]
    o.append('<path d="M236 66Q262 34 302 56" fill="none" stroke="#e7b35a" stroke-width="1" stroke-dasharray="2 4" opacity=".8"/>')
    for i, (x, y) in enumerate(pts):
        op = .3 + .23 * i
        for _ in range(6):
            o.append(splat(x + r.gauss(0, 2), y + r.gauss(0, 2), 4.5, 3.5, r.uniform(0, 180), "g1-3", op))
    # two cameras looking at the scene
    def cam(cx, cy, tx, ty, flip):
        s = -1 if flip else 1
        body = f'<rect x="{cx - 9}" y="{cy - 6}" width="18" height="12" rx="2.5" fill="#17335c" stroke="{WH}" stroke-width="1.3"/><circle cx="{cx + s * 9}" cy="{cy}" r="3" fill="none" stroke="{WH}" stroke-width="1.3"/>'
        ray = (f'<path d="M{cx + s * 12} {cy - 3}L{tx} {ty - 22}M{cx + s * 12} {cy + 3}L{tx} {ty + 18}" stroke="{CY}" stroke-width=".9" stroke-dasharray="3 3" opacity=".75"/>')
        return ray + body
    o.append(cam(34, 40, 128, 70, False))
    o.append(cam(330, 24, 226, 78, True))
    # timeline: t0..t3 with an arrow drawn along its own direction
    o.append(arrow(28, 143, 334, 143, BL, 1.3, 6))
    for i, x in enumerate((60, 140, 220, 300)):
        on = i == 3
        o.append(f'<circle cx="{x}" cy="143" r="{3.2 if on else 2.4}" fill="{GO if on else "#17335c"}" stroke="{GO if on else BL}" stroke-width="1.2"/>')
        o.append(f'<text x="{x}" y="137" text-anchor="middle" fill="#9fd9ff" font-size="8" {MONO}>t{i}</text>')
    return "".join(o)


def card2():
    """Efficient VLM/VLA: an image is cut into patch tokens, only the useful third is kept, and the compact model
    answers in words and in an action for the robot arm."""
    r = random.Random(5); o = []
    o.append('<defs><linearGradient id="g2-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2f7bff"/><stop offset="1" stop-color="#3fd3e0"/></linearGradient>'
             '<clipPath id="g2-clip"><rect x="14" y="30" width="80" height="80" rx="6"/></clipPath></defs>')
    # the input picture: sky, sun, hills, a cup on a table
    o.append('<g clip-path="url(#g2-clip)"><rect x="14" y="30" width="80" height="80" fill="url(#g2-sky)" opacity=".85"/>'
             '<circle cx="74" cy="46" r="7" fill="#ffd98a"/><path d="M14 84Q34 62 54 80T94 74V110H14Z" fill="#1d4f8a"/>'
             '<rect x="14" y="92" width="80" height="18" fill="#c99a63"/><path d="M40 78h16l-2 14h-12z" fill="#fff"/><path d="M56 81a5 5 0 0 1 0 8" fill="none" stroke="#fff" stroke-width="2"/></g>')
    for k in range(1, 4):
        o.append(f'<path d="M{14 + 20 * k} 30V110M14 {30 + 20 * k}H94" stroke="#0b1a2e" stroke-width="1" opacity=".55"/>')
    o.append('<rect x="14" y="30" width="80" height="80" rx="6" fill="none" stroke="#fff" stroke-width="1.4"/>')
    o.append(arrow(100, 70, 120, 70, BL, 1.4, 5))
    # 16 tokens in a 4x4 stack: kept ones glow, pruned ones are dashed and fall away
    keep = {1, 4, 6, 9, 11, 14}
    for i in range(16):
        c, rr = i % 4, i // 4
        x, y = 126 + c * 17, 36 + rr * 17
        if i in keep:
            o.append(f'<rect x="{x}" y="{y}" width="13" height="13" rx="3" fill="{CY}"/>')
        else:
            dx, dy = r.uniform(-2, 2), r.uniform(4, 10)
            o.append(f'<rect x="{x + dx:.1f}" y="{y + dy:.1f}" width="13" height="13" rx="3" fill="none" stroke="#6f8fbf" stroke-width="1" stroke-dasharray="2.5 2" opacity=".55" transform="rotate({r.uniform(-14, 14):.0f} {x + 6:.0f} {y + 6:.0f})"/>')
    o.append(f'<text x="160" y="122" text-anchor="middle" fill="#9fd9ff" font-size="8.5" {MONO}>6 of 16 tokens</text>')
    o.append(arrow(198, 70, 216, 70, BL, 1.4, 5))
    # the model: a stack of thin layers
    for k in range(4):
        o.append(f'<rect x="{222 + k * 3}" y="{40 + k * 2}" width="40" height="{60 - k * 4}" rx="6" fill="#17335c" stroke="{BL if k < 3 else WH}" stroke-width="1.2" opacity="{.5 + k * .17:.2f}"/>')
    o.append(f'<text x="246" y="76" text-anchor="middle" fill="#fff" font-size="10" font-weight="600" {MONO}>VLA</text>')
    # outputs: a sentence and an action
    o.append(arrow(268, 56, 284, 44, BL, 1.3, 5)); o.append(arrow(268, 84, 284, 96, BL, 1.3, 5))
    o.append(f'<path d="M288 26h60a6 6 0 0 1 6 6v14a6 6 0 0 1-6 6h-50l-8 7v-7h-2a6 6 0 0 1-6-6V32a6 6 0 0 1 6-6z" fill="#fff"/>'
             f'<text x="319" y="43" text-anchor="middle" fill="#17335c" font-size="8.5" font-weight="600" {MONO}>"a cup"</text>')
    # a small robot arm reaching
    o.append(f'<g fill="none" stroke="{WH}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M296 128h30"/><path d="M311 128v-10l12-14 14 6"/>'
             f'<path d="M337 110l6-4M337 110l6 6"/></g><circle cx="311" cy="118" r="2.5" fill="{GO}"/><circle cx="323" cy="104" r="2.5" fill="{GO}"/>')
    return "".join(o)


def card3():
    """Embodied spatial intelligence: a robot in a room sees a table with a cup, hears someone out of view,
    and plans a path on the floor to the goal."""
    o = []
    o.append('<defs><linearGradient id="g3-fov" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#3fd3e0" stop-opacity=".38"/><stop offset="1" stop-color="#3fd3e0" stop-opacity="0"/></linearGradient></defs>')
    # room: back wall, floor in perspective
    o.append('<path d="M40 22H320V92H40Z" fill="#1d3f70" opacity=".55"/><path d="M40 92L0 150M320 92L360 150" stroke="#6f8fbf" stroke-width="1"/>')
    for k in range(1, 7):
        xb = 40 + k * 40
        o.append(f'<path d="M{xb} 92L{(xb - 180) * 2 + 180} 150" stroke="#6f8fbf" stroke-width=".7" opacity=".5"/>')
    for yy in (104, 118, 134):
        f = (yy - 92) / 58
        o.append(f'<path d="M{40 - 40 * f:.1f} {yy}H{320 + 40 * f:.1f}" stroke="#6f8fbf" stroke-width=".7" opacity=".5"/>')
    # window and plant on the wall
    o.append('<rect x="250" y="32" width="44" height="30" rx="2" fill="#0b1d3a" stroke="#6ea4ff" stroke-width="1"/><path d="M272 32v30M250 47h44" stroke="#6ea4ff" stroke-width="1"/>'
             '<circle cx="283" cy="40" r="2" fill="#fff" opacity=".8"/><circle cx="262" cy="54" r="1.2" fill="#fff" opacity=".7"/>')
    o.append('<path d="M66 92h14l-2 -12h-10z" fill="#c99a63"/><path d="M73 80c-8-6-10-16-4-22 2 8 4 12 4 22zm0 0c6-8 14-10 18-6-6 2-10 4-18 6z" fill="#5fd08a"/>')
    # table with a cup (the goal) and a gold target ring
    o.append('<path d="M206 98h54M212 98l-3 20M254 98l3 20" stroke="#fff" stroke-width="2" stroke-linecap="round"/>'
             '<path d="M226 88h10l-1.5 10h-7z" fill="#fff"/><path d="M236 90a3 3 0 0 1 0 5" fill="none" stroke="#fff" stroke-width="1.4"/>')
    o.append(f'<ellipse cx="231" cy="124" rx="16" ry="4.5" fill="none" stroke="{GO}" stroke-width="1.6"/><ellipse cx="231" cy="124" rx="7" ry="2" fill="{GO}" opacity=".6"/>')
    # field of view from the robot's camera
    o.append('<path d="M128 70L262 46V122Z" fill="url(#g3-fov)"/><path d="M128 70L262 46M128 70L262 122" stroke="#3fd3e0" stroke-width=".9" opacity=".7"/>')
    # planned path on the floor
    o.append(f'<path d="M118 132C150 140 190 136 214 126" fill="none" stroke="{GO}" stroke-width="1.6" stroke-dasharray="1 5" stroke-linecap="round"/>')
    o.append(arrow(206, 129.5, 214, 126, GO, 1.6, 5))
    # the robot: wheeled base, body, head with a camera, an arm
    o.append(f'<g fill="#17335c" stroke="{WH}" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">'
             f'<rect x="96" y="112" width="40" height="14" rx="5"/><circle cx="104" cy="128" r="4"/><circle cx="128" cy="128" r="4"/>'
             f'<rect x="104" y="80" width="24" height="32" rx="5"/><rect x="104" y="60" width="26" height="18" rx="6"/>'
             f'<path d="M116 60v-7" fill="none"/><path d="M104 92l-12 8 2 10" fill="none"/></g>'
             f'<circle cx="116" cy="51" r="2.6" fill="{GO}"/><circle cx="125" cy="69" r="3" fill="{CY}"/><circle cx="112" cy="69" r="1.6" fill="#fff"/>')
    # someone talking out of view: sound waves reaching the robot from the left
    o.append('<g fill="none" stroke="#a99bff" stroke-width="1.4" stroke-linecap="round">'
             '<path d="M30 58a14 14 0 0 1 0 22"/><path d="M38 52a22 22 0 0 1 0 34"/><path d="M46 46a30 30 0 0 1 0 46"/></g>'
             '<circle cx="20" cy="69" r="5" fill="none" stroke="#a99bff" stroke-width="1.4" stroke-dasharray="2 2"/>'
             f'<text x="20" y="98" text-anchor="middle" fill="#cbbfff" font-size="7.5" {MONO}>heard</text>')
    return "".join(o)


head = '''{% comment %} Header art for the research focus cards, generated by tools/make_focus_art.py: each topic drawn on the navy of the hero.
  1 a small scene rebuilt from gaussians, seen by two cameras, with a moving ball over four moments (4D);
  2 an image cut into tokens, a third of them kept, and a compact VLA model answering in words and in an action;
  3 a robot in a room that sees the table, hears someone out of view and plans its path to the cup. {% endcomment %}
'''
body = head + '<div class="fc-art" aria-hidden="true"><svg viewBox="0 0 %d %d" preserveAspectRatio="xMidYMid slice">{%% case include.i %%}{%% when 1 %%}%s{%% when 2 %%}%s{%% when 3 %%}%s{%% endcase %%}</svg></div>\n' % (W, H, card1(), card2(), card3())
open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "_includes", "focus-art.html"), "w").write(body)
print(len(body))
