"""Shared pieces for Reborn's drawn card art: palette, gradients, filters,
the animation classes and the frame every scene sits in (1200x800, the
Candlelight warm dark). Scenes live in scenes.py; each returns SVG body text."""

W, H = 1200, 800

AMBER = "#f3b65a"
AMBER_D = "#d98d2b"
CREAM = "#f2e8d8"
OX = "#9e3b2e"
UMBER = "#5c4230"
STONE = "#8a7a68"
INK = "#14100c"

DEFS = """<defs>
 <radialGradient id="bg" cx="50%" cy="42%" r="75%"><stop offset="0" stop-color="#3a2a1a"/><stop offset="0.6" stop-color="#211810"/><stop offset="1" stop-color="#14100c"/></radialGradient>
 <radialGradient id="glow" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#f3b65a" stop-opacity="0.55"/><stop offset="1" stop-color="#f3b65a" stop-opacity="0"/></radialGradient>
 <radialGradient id="glowox" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#c0503f" stop-opacity="0.45"/><stop offset="1" stop-color="#c0503f" stop-opacity="0"/></radialGradient>
 <linearGradient id="amber" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6c46e"/><stop offset="1" stop-color="#d98d2b"/></linearGradient>
 <linearGradient id="cream" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6eee1"/><stop offset="1" stop-color="#d9ccb8"/></linearGradient>
 <linearGradient id="ox" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b0483a"/><stop offset="1" stop-color="#7d2c22"/></linearGradient>
 <linearGradient id="umber" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6e5038"/><stop offset="1" stop-color="#4a3525"/></linearGradient>
 <linearGradient id="stone" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a39380"/><stop offset="1" stop-color="#6f6252"/></linearGradient>
 <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a1f16"/><stop offset="1" stop-color="#5a3a1c"/></linearGradient>
 <filter id="soft" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="14"/></filter>
 <filter id="shadow" x="-20%" y="-20%" width="140%" height="160%"><feDropShadow dx="0" dy="10" stdDeviation="12" flood-color="#000" flood-opacity="0.45"/></filter>
 <pattern id="grain" width="6" height="6" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="0.6" fill="#fff" opacity="0.025"/><circle cx="4" cy="3.5" r="0.5" fill="#000" opacity="0.08"/></pattern>
</defs>"""

# Every loop is 3 s (or divides it), so a 36-frame capture loops cleanly.
STYLE = """<style>
@keyframes pulse{0%,100%{opacity:.3}50%{opacity:.6}}
@keyframes flick{0%,100%{transform:scale(1,1) skewX(0)}25%{transform:scale(1.04,.96) skewX(2deg)}50%{transform:scale(.97,1.05) skewX(-2deg)}75%{transform:scale(1.02,.98) skewX(1deg)}}
@keyframes rise{0%{transform:translateY(0);opacity:0}20%{opacity:1}100%{transform:translateY(-140px);opacity:0}}
@keyframes bob{0%,100%{transform:translateY(0)}50%{transform:translateY(-10px)}}
@keyframes sway{0%,100%{transform:rotate(-3deg)}50%{transform:rotate(3deg)}}
@keyframes tilt{0%,100%{transform:rotate(-6deg)}50%{transform:rotate(-2deg)}}
@keyframes spin{from{transform:rotate(0)}to{transform:rotate(360deg)}}
@keyframes spinb{from{transform:rotate(0)}to{transform:rotate(-360deg)}}
@keyframes grow{0%{transform:scaleY(.0)}40%,100%{transform:scaleY(1)}}
@keyframes blink{0%,100%{opacity:.15}50%{opacity:1}}
@keyframes fall{0%{transform:translateY(-60px);opacity:0}15%{opacity:1}85%{opacity:1}100%{transform:translateY(160px);opacity:0}}
@keyframes drift{0%{transform:translateX(0)}100%{transform:translateX(-200px)}}
@keyframes dash{to{stroke-dashoffset:-60}}
.pulse{animation:pulse 3s ease-in-out infinite}
.flick{transform-box:fill-box;transform-origin:50% 100%;animation:flick .75s ease-in-out infinite}
.bob{transform-box:fill-box;transform-origin:50% 50%;animation:bob 3s ease-in-out infinite}
.sway{transform-box:fill-box;transform-origin:50% 100%;animation:sway 3s ease-in-out infinite}
.spin{transform-box:fill-box;transform-origin:50% 50%;animation:spin 6s linear infinite}
.spinb{transform-box:fill-box;transform-origin:50% 50%;animation:spinb 4s linear infinite}
.blink{animation:blink 1.5s ease-in-out infinite}
.dash{animation:dash 1.5s linear infinite}
</style>"""


BGS = [  # (centre, middle, edge) warm darks, all inside the Candlelight palette
    ("#3a2a1a", "#211810", "#14100c"),
    ("#3b2420", "#22140f", "#140c0a"),
    ("#2c2a20", "#1b1912", "#11100b"),
    ("#33261f", "#1f1813", "#120f0d"),
    ("#3d2f1c", "#251b10", "#15100a"),
]
GLOWS = ["#f3b65a", "#f0a650", "#f5c77e", "#e8915a"]


def _atmosphere(r):
    """Ambient life that differs card to card: rising embers, drifting dust or a scatter of stars."""
    kind = r.choice(["embers", "dust", "stars", "embers", "none"])
    out = []
    if kind == "embers":
        for i in range(r.randint(6, 12)):
            x, y = r.uniform(60, 1140), r.uniform(420, 780)
            out.append(f'<circle cx="{x:.0f}" cy="{y:.0f}" r="{r.uniform(2, 4.5):.1f}" fill="#f6c46e" '
                       f'style="animation:rise 3s linear {-r.uniform(0, 3):.2f}s infinite"/>')
    elif kind == "dust":
        for i in range(r.randint(10, 18)):
            x, y = r.uniform(40, 1160), r.uniform(40, 760)
            out.append(f'<circle class="blink" cx="{x:.0f}" cy="{y:.0f}" r="{r.uniform(1.5, 3):.1f}" fill="#f2e8d8" '
                       f'opacity=".4" style="animation-delay:{-r.uniform(0, 1.5):.2f}s"/>')
    elif kind == "stars":
        for i in range(r.randint(14, 26)):
            x, y = r.uniform(30, 1170), r.uniform(20, 300)
            out.append(f'<circle class="blink" cx="{x:.0f}" cy="{y:.0f}" r="{r.uniform(1, 2.4):.1f}" fill="#f6eee1" '
                       f'style="animation-delay:{-r.uniform(0, 1.5):.2f}s"/>')
    return "".join(out)


def frame(body: str, glow=(600, 380, 340), seed=None, flip=True) -> str:
    """Wrap a scene body in the Candlelight frame. With a seed (the card id), the
    background tone, glow, framing, facing and ambient life change per card, so
    cards that share a scene still each get their own picture."""
    gx, gy, gr = glow
    bg, gcol, atmo, pre, post = BGS[0], GLOWS[0], "", "", ""
    if seed is not None:
        import random
        r = random.Random(str(seed))
        bg, gcol = r.choice(BGS), r.choice(GLOWS)
        # Zoom in a little (never out), so scenes that fill the frame (water, sky) keep their edges covered.
        s = r.uniform(1.0, 1.08)
        room = (s - 1) * 600
        dx, dy = r.uniform(-room, room), r.uniform(-room, room) * 0.6
        gx, gy, gr = gx + dx, gy + dy, gr * r.uniform(0.85, 1.15)
        tf = f"translate({600 + dx:.1f} {400 + dy:.1f}) scale({s:.3f}) translate(-600 -400)"
        if flip and r.random() < 0.5:
            tf += " translate(1200 0) scale(-1 1)"
        pre, post = f'<g transform="{tf}">', "</g>"
        atmo = _atmosphere(r)
    bgdef = (f'<defs><radialGradient id="bgv" cx="50%" cy="42%" r="75%"><stop offset="0" stop-color="{bg[0]}"/>'
             f'<stop offset="0.6" stop-color="{bg[1]}"/><stop offset="1" stop-color="{bg[2]}"/></radialGradient>'
             f'<radialGradient id="glowv" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="{gcol}" stop-opacity="0.55"/>'
             f'<stop offset="1" stop-color="{gcol}" stop-opacity="0"/></radialGradient></defs>')
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">'
        f"{DEFS}{bgdef}{STYLE}"
        f'<rect width="{W}" height="{H}" fill="url(#bgv)"/>'
        f'<circle class="pulse" cx="{gx:.0f}" cy="{gy:.0f}" r="{gr:.0f}" fill="url(#glowv)"/>'
        f"{atmo}{pre}{body}{post}"
        f'<rect width="{W}" height="{H}" fill="url(#grain)"/></svg>'
    )


def anim(name: str, dur: float = 3, delay: float = 0, ease: str = "linear", origin: str = "50% 50%") -> str:
    """An inline style running a keyframe animation (delay < 0 starts it mid-loop)."""
    return (
        f'style="transform-box:fill-box;transform-origin:{origin};'
        f'animation:{name} {dur}s {ease} {delay}s infinite"'
    )


def floor(cx=600, cy=700, rx=440, ry=34) -> str:
    return f'<ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" fill="#000" opacity="0.35"/>'


def coin(cx, cy, r=20, fill="url(#amber)", ring="#a8661c", extra="") -> str:
    return (
        f'<g {extra}><circle cx="{cx}" cy="{cy}" r="{r}" fill="{fill}"/>'
        f'<circle cx="{cx}" cy="{cy}" r="{r*0.55:.1f}" fill="none" stroke="{ring}" stroke-width="3"/></g>'
    )


def person(cx, base, h=330, fill="url(#umber)", head=None) -> str:
    """A soft paper-cut figure standing on `base`, about `h` tall."""
    r = h * 0.17
    hy = base - h + r
    head = head or fill
    return (
        f'<circle cx="{cx}" cy="{hy:.0f}" r="{r:.0f}" fill="{head}"/>'
        f'<path d="M{cx-h*0.27:.0f} {base} q0 {-h*0.62:.0f} {h*0.27:.0f} {-h*0.72:.0f} '
        f'q{h*0.27:.0f} {h*0.1:.0f} {h*0.29:.0f} {h*0.72:.0f}z" fill="{fill}"/>'
    )
