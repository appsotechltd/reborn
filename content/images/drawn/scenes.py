"""The drawn scene kit, wave 1 (money, business, productivity). Each scene
is a function returning an SVG body for kit_base.frame(); `v` picks a small
variation (accent, mirror) so cards sharing a scene don't look identical."""
import math

from kit_base import coin, floor, person, anim, AMBER, CREAM, OX, STONE, UMBER

SCENES = {}


def scene(name, glow=(600, 380, 340), tags=""):
    def deco(f):
        SCENES[name] = (f, glow, tags)
        return f
    return deco


def mirror(v, body):
    return f'<g transform="translate(1200 0) scale(-1 1)">{body}</g>' if v % 2 else body


@scene("jar-in-out", tags="saving spending income budget cashflow")
def jar_in_out(v=0):
    falling = "".join(
        f'<g style="animation:jarfall 3s linear {-i*0.75}s infinite">{coin(560, 610)}</g>' for i in range(4)
    )
    leak = "".join(
        f'<circle cx="760" cy="612" r="13" fill="url(#ox)" style="animation:drip 1.5s ease-in {-i*0.5}s infinite"/>'
        for i in range(3)
    )
    return f"""<style>@keyframes jarfall{{0%{{transform:translate(-300px,-500px);opacity:0}}12%{{opacity:1}}55%{{transform:translate(0,-290px)}}90%{{opacity:1}}100%{{transform:translate(0,0);opacity:0}}}}
@keyframes drip{{0%{{transform:translate(0,0);opacity:0}}15%{{opacity:1}}100%{{transform:translate(60px,90px);opacity:0}}}}</style>
{floor(600, 690, 470, 40)}{falling}
<g filter="url(#shadow)"><path d="M430 360 h260 q20 0 20 20 v40 q40 40 40 120 v110 q0 40 -40 40 h-300 q-40 0 -40 -40 v-110 q0 -80 40 -120 v-40 q0 -20 20 -20z" fill="#e9dccb" opacity="0.13" stroke="{CREAM}" stroke-opacity="0.55" stroke-width="5"/>
<rect x="420" y="340" width="280" height="30" rx="10" fill="url(#umber)"/>
<ellipse cx="560" cy="660" rx="150" ry="22" fill="url(#amber)"/><ellipse cx="560" cy="645" rx="120" ry="18" fill="{AMBER}"/></g>
<circle cx="742" cy="600" r="9" fill="#14100c" stroke="{OX}" stroke-width="4"/>{leak}"""


@scene("leaky-bucket", tags="overspending debt waste small leaks")
def leaky_bucket(v=0):
    drops = "".join(
        f'<path d="M{x} 560 q8 14 0 22 q-8 -8 0 -22z" fill="url(#amber)" style="animation:fall 1.5s ease-in {d}s infinite"/>'
        for x, d in [(520, 0), (600, -0.5), (680, -1.0), (560, -0.25), (640, -0.75)]
    )
    pour = "".join(
        f'<g style="animation:fall 1.5s linear {-i*0.5}s infinite">{coin(600, 150, 16)}</g>' for i in range(3)
    )
    body = f"""{floor(600, 700, 360, 30)}{pour}
<g filter="url(#shadow)"><path d="M420 300 l40 260 h280 l40 -260z" fill="url(#stone)"/>
<ellipse cx="600" cy="300" rx="180" ry="34" fill="#4a3f34"/><ellipse cx="600" cy="300" rx="160" ry="24" fill="url(#amber)" opacity="0.7"/>
<path d="M430 300 q170 -200 340 0" fill="none" stroke="{STONE}" stroke-width="8"/>
<g fill="#14100c">{''.join(f'<circle cx="{x}" cy="545" r="7"/>' for x in (520,560,600,640,680))}</g></g>{drops}
<ellipse cx="600" cy="690" rx="160" ry="14" fill="{AMBER}" opacity="0.35"/>"""
    return body


@scene("coin-stacks", tags="compounding growth investing saving over time")
def coin_stacks(v=0):
    stacks = []
    for i, n in enumerate([2, 3, 5, 8, 12]):
        x = 300 + i * 150
        for k in range(n):
            y = 640 - k * 26
            delay = -(3 - (i * 0.45 + k * 0.04)) % 3
            stacks.append(
                f'<g style="animation:pop 3s ease-out {-((i*0.4+k*0.05)%3):.2f}s infinite">'
                f'<ellipse cx="{x}" cy="{y}" rx="56" ry="15" fill="url(#amber)" stroke="#a8661c" stroke-width="2"/></g>'
            )
    return f"""<style>@keyframes pop{{0%{{opacity:0;transform:translateY(-30px)}}12%,85%{{opacity:1;transform:translateY(0)}}100%{{opacity:0}}}}</style>
{floor(600, 670, 460, 30)}{''.join(stacks)}
<path d="M250 600 Q 700 560 960 260" fill="none" stroke="{CREAM}" stroke-width="4" stroke-dasharray="10 14" class="dash" opacity="0.6"/>
<path d="M960 260 l-30 4 l18 24z" fill="{CREAM}" opacity="0.7"/>"""


@scene("curve-up", tags="compounding time patience exponential long run")
def curve_up(v=0):
    x0, x1, y0, y1 = 170, 1040, 640, 160
    pts = []
    for d in range(0, 101, 2):
        t = d / 100
        y = y0 - (y0 - y1) * (math.exp(3.6 * t) - 1) / (math.exp(3.6) - 1)
        pts.append(f"{x0 + (x1-x0)*t:.0f},{y:.0f}")
    grid = "".join(f'<line x1="{x0}" y1="{y}" x2="{x1}" y2="{y}"/>' for y in range(160, 700, 96))
    return f"""<g stroke="{UMBER}" stroke-width="2" opacity="0.6">{grid}</g>
<line x1="{x0}" y1="{y0}" x2="{x1}" y2="{y0}" stroke="{STONE}" stroke-width="3"/>
<polyline points="{' '.join(pts)}" fill="none" stroke="{AMBER}" stroke-width="10" stroke-linecap="round" stroke-dasharray="1400" style="animation:draw 3s ease-in-out infinite"/>
<style>@keyframes draw{{0%{{stroke-dashoffset:1400}}70%,100%{{stroke-dashoffset:0}}}}</style>
<circle cx="{x1}" cy="{y1}" r="16" fill="{AMBER}" class="blink"/><circle cx="{x1}" cy="{y1}" r="70" fill="url(#glow)"/>"""


@scene("balance-scale", tags="trade-off balance needs wants priorities fairness")
def balance_scale(v=0):
    left = f'{coin(395, 405, 24)}{coin(445, 405, 24)}{coin(420, 375, 24)}'
    right = f'<rect x="745" y="355" width="70" height="70" rx="10" fill="url(#ox)"/>'
    beam = f"""<g style="transform-origin:600px 260px;animation:tilt 3s ease-in-out infinite">
<rect x="360" y="252" width="480" height="16" rx="8" fill="url(#amber)"/>
<line x1="420" y1="268" x2="380" y2="420" stroke="{CREAM}" stroke-width="3"/><line x1="420" y1="268" x2="460" y2="420" stroke="{CREAM}" stroke-width="3"/>
<line x1="780" y1="268" x2="740" y2="430" stroke="{CREAM}" stroke-width="3"/><line x1="780" y1="268" x2="820" y2="430" stroke="{CREAM}" stroke-width="3"/>
<path d="M360 420 h120 q-10 30 -60 30 q-50 0 -60 -30z" fill="url(#cream)"/>{left}
<path d="M720 430 h120 q-10 30 -60 30 q-50 0 -60 -30z" fill="url(#cream)"/>{right}</g>"""
    return f"""{floor(600, 690, 300, 26)}<g filter="url(#shadow)"><rect x="588" y="250" width="24" height="430" rx="10" fill="url(#umber)"/>
<path d="M480 690 q120 -60 240 0z" fill="url(#umber)"/><circle cx="600" cy="255" r="22" fill="url(#amber)"/></g>{mirror(v, beam)}"""


@scene("seed-to-tree", glow=(600, 420, 300), tags="habits patience growth start small learning")
def seed_to_tree(v=0):
    leaves = "".join(
        f'<ellipse cx="{x}" cy="{y}" rx="46" ry="22" fill="url(#amber)" transform="rotate({r} {x} {y})" style="animation:leaf 3s ease-out {d}s infinite;transform-box:fill-box;transform-origin:50% 50%"/>'
        for x, y, r, d in [(560, 360, -30, 0), (650, 330, 25, -0.3), (540, 280, -40, -0.6), (665, 250, 35, -0.9), (600, 210, 0, -1.2)]
    )
    return f"""<style>@keyframes leaf{{0%{{transform:scale(0)}}30%,100%{{transform:scale(1)}}}}</style>
{floor(600, 640, 260, 24)}
<path d="M420 640 q180 -70 360 0z" fill="url(#umber)"/>
<g class="sway" transform="translate(600 640) scale(1.35) translate(-600 -640)"><path d="M600 630 C 590 520 620 420 600 220" fill="none" stroke="#7a5a3a" stroke-width="16" stroke-linecap="round"/><path d="M600 470 C 560 440 540 410 530 380 M604 400 C 640 370 660 340 668 300" fill="none" stroke="#7a5a3a" stroke-width="9" stroke-linecap="round"/>{leaves}</g>
<g>{''.join(f'<circle cx="{x}" cy="{y}" r="4" fill="{AMBER}" style="animation:rise 3s ease-out {d}s infinite"/>' for x,y,d in [(520,520,0),(690,500,-1),(610,560,-2)])}</g>"""


@scene("hourglass", tags="time value of time spending hours life short")
def hourglass(v=0):
    return f"""{floor(600, 700, 260, 26)}
<g filter="url(#shadow)">
<rect x="430" y="130" width="340" height="34" rx="12" fill="url(#umber)"/><rect x="430" y="640" width="340" height="34" rx="12" fill="url(#umber)"/>
<rect x="450" y="160" width="16" height="490" fill="url(#umber)"/><rect x="734" y="160" width="16" height="490" fill="url(#umber)"/>
<path d="M480 165 h240 q0 150 -110 235 q110 85 110 235 h-240 q0 -150 110 -235 q-110 -85 -110 -235z" fill="#e9dccb" opacity="0.12" stroke="{CREAM}" stroke-opacity="0.5" stroke-width="4"/>
<path d="M500 200 h200 q-10 90 -100 170 q-90 -80 -100 -170z" fill="url(#amber)" style="transform-origin:600px 370px;animation:empty 3s linear infinite"/>
<path d="M600 640 l-95 0 q40 -90 95 -100 q55 10 95 100z" fill="url(#amber)" style="transform-origin:600px 640px;animation:fill 3s linear infinite"/>
<line x1="600" y1="380" x2="600" y2="640" stroke="{AMBER}" stroke-width="4" stroke-dasharray="6 10" class="dash"/></g>
<style>@keyframes empty{{0%{{transform:scaleY(1)}}100%{{transform:scaleY(.25)}}}}@keyframes fill{{0%{{transform:scaleY(.3)}}100%{{transform:scaleY(1)}}}}</style>"""


@scene("ledger-magnifier", tags="financial literacy accounts records knowledge numbers")
def ledger_magnifier(v=0):
    lines = "".join(
        f'<line x1="{x0}" y1="{y}" x2="{x0+150}" y2="{y}" stroke="{STONE}" stroke-width="6" stroke-linecap="round" opacity="0.6"/>'
        f'<circle cx="{x0+180}" cy="{y}" r="8" fill="{AMBER if (i+k)%3 else OX}"/>'
        for k, x0 in enumerate((340, 620)) for i, y in enumerate(range(300, 600, 55))
    )
    return f"""{floor(600, 690, 440, 30)}
<g filter="url(#shadow)"><path d="M300 230 q150 -40 300 0 v420 q-150 -40 -300 0z" fill="url(#cream)"/>
<path d="M600 230 q150 -40 300 0 v420 q-150 -40 -300 0z" fill="#e5d7c2"/>{lines}</g>
<g style="animation:scan 3s ease-in-out infinite"><circle cx="0" cy="0" r="95" fill="{CREAM}" opacity="0.12" transform="translate(470 400)"/>
<circle cx="470" cy="400" r="95" fill="none" stroke="url(#amber)" stroke-width="16"/>
<rect x="462" y="495" width="16" height="140" rx="8" fill="url(#umber)" transform="rotate(-30 470 495)"/></g>
<style>@keyframes scan{{0%,100%{{transform:translate(0,0)}}50%{{transform:translate(290px,40px)}}}}</style>"""


@scene("vault", tags="savings reserves security protect emergency fund")
def vault(v=0):
    return f"""{floor(600, 700, 380, 30)}
<g filter="url(#shadow)"><rect x="360" y="190" width="480" height="480" rx="36" fill="url(#stone)"/>
<rect x="390" y="220" width="420" height="420" rx="26" fill="#5c5045"/>
<circle cx="600" cy="430" r="150" fill="url(#umber)" stroke="url(#amber)" stroke-width="12"/>
<g class="spin">{''.join(f'<rect x="594" y="290" width="12" height="60" rx="6" fill="{CREAM}" transform="rotate({a} 600 430)"/>' for a in range(0,360,60))}<circle cx="600" cy="430" r="40" fill="url(#amber)"/></g></g>
{''.join(f'<circle cx="{x}" cy="{y}" r="5" fill="{AMBER}" class="blink" style="animation-delay:{d}s"/>' for x,y,d in [(380,200,0),(830,210,-0.5),(840,660,-1)])}"""


@scene("umbrella-rain", tags="room for error protection risk worst case insurance buffer")
def umbrella_rain(v=0):
    rain = "".join(
        f'<line x1="{x}" y1="{y}" x2="{x-10}" y2="{y+30}" stroke="{STONE}" stroke-width="3" opacity="0.6" style="animation:fall 1s linear {-(x*7%10)/10:.1f}s infinite"/>'
        for x in range(120, 1100, 45) for y in (60, 200)
    )
    return f"""{rain}{floor(600, 690, 330, 26)}
<g filter="url(#shadow)"><path d="M330 340 q270 -260 540 0 q-45 -30 -90 0 q-45 -30 -90 0 q-45 -30 -90 0 q-45 -30 -90 0 q-45 -30 -90 0 q-45 -30 -90 0z" fill="url(#ox)"/>
<line x1="600" y1="200" x2="600" y2="600" stroke="{UMBER}" stroke-width="10"/></g>
<g>{''.join(coin(x, y, 24) for x,y in [(520,650),(570,650),(620,650),(670,650),(545,615),(595,615),(645,615),(570,580),(620,580)])}</g>"""


@scene("ladder", tags="career earning power climb improve skills step by step")
def ladder(v=0):
    rungs = "".join(f'<rect x="510" y="{y}" width="180" height="12" rx="6" fill="url(#amber)"/>' for y in range(170, 680, 70))
    return f"""{floor(600, 700, 300, 26)}<g filter="url(#shadow)">
<rect x="500" y="120" width="18" height="580" rx="9" fill="url(#umber)" transform="rotate(4 600 400)"/>
<rect x="682" y="120" width="18" height="580" rx="9" fill="url(#umber)" transform="rotate(4 600 400)"/>
<g transform="rotate(4 600 400)">{rungs}</g></g>
<g style="animation:climb 3s ease-in-out infinite"><circle cx="600" cy="600" r="30" fill="url(#cream)"/><circle cx="600" cy="600" r="80" fill="url(#glow)"/></g>
<style>@keyframes climb{{0%{{transform:translateY(0)}}90%,100%{{transform:translateY(-420px)}}}}</style>"""


@scene("mountain-path", glow=(820, 220, 300), tags="goals persistence long road setbacks progress")
def mountain_path(v=0):
    body = f"""<path d="M0 700 L300 380 L470 520 L760 200 L1200 700z" fill="url(#umber)"/>
<path d="M760 200 L700 270 L740 260 L770 290 L800 250 L830 270z" fill="url(#cream)"/>
<path d="M120 690 Q 400 640 360 560 T 600 430 T 760 215" fill="none" stroke="{AMBER}" stroke-width="5" stroke-dasharray="12 12" class="dash"/>
<circle r="14" fill="{CREAM}"><animateMotion dur="3s" repeatCount="indefinite" path="M120 690 Q 400 640 360 560 T 600 430 T 760 215"/></circle>
<path d="M760 200 v-70 l50 18 l-50 18" fill="url(#amber)" class="sway"/>"""
    return mirror(v, body)


@scene("checklist-focus", tags="focus essential priorities cut the unnecessary one thing")
def checklist_focus(v=0):
    rows = []
    for i, y in enumerate((215, 275, 335, 475, 535, 595)):
        rows.append(f'<line x1="430" y1="{y}" x2="{760-(i*23)%90}" y2="{y}" stroke="{STONE}" stroke-width="12" stroke-linecap="round" opacity="0.55"/>'
                    f'<line x1="420" y1="{y+2}" x2="{770-(i*23)%90}" y2="{y-6}" stroke="{OX}" stroke-width="7" stroke-linecap="round"/>')
    return f"""{floor(600, 710, 380, 30)}<g filter="url(#shadow)" transform="rotate(-4 600 420)">
<rect x="380" y="110" width="440" height="580" rx="18" fill="url(#cream)"/>{''.join(rows)}
<rect class="pulse" x="410" y="378" width="380" height="58" rx="12" fill="{AMBER}"/>
<line x1="430" y1="407" x2="730" y2="407" stroke="#c27a1e" stroke-width="13" stroke-linecap="round"/><circle cx="760" cy="407" r="16" fill="url(#amber)"/></g>"""


@scene("target", tags="goals clear aim plan definite purpose")
def target(v=0):
    rings = "".join(f'<circle cx="640" cy="400" r="{r}" fill="{c}"/>' for r, c in [(230, "url(#cream)"), (175, "url(#ox)"), (120, "url(#cream)"), (65, "url(#amber)")])
    return f"""{floor(640, 700, 260, 24)}<g filter="url(#shadow)">{rings}</g>
<g style="animation:shoot 3s cubic-bezier(.2,.8,.3,1) infinite"><line x1="300" y1="400" x2="640" y2="400" stroke="{UMBER}" stroke-width="10" stroke-linecap="round"/>
<path d="M300 400 l-40 -22 v44z" fill="{AMBER}"/><path d="M640 400 l-30 -14 v28z" fill="{CREAM}"/></g>
<style>@keyframes shoot{{0%{{transform:translateX(-420px);opacity:0}}10%{{opacity:1}}35%,90%{{transform:translateX(0);opacity:1}}100%{{opacity:0}}}}</style>"""


@scene("fork-road", glow=(600, 300, 320), tags="decision choice two paths tempting offer")
def fork_road(v=0):
    body = f"""<path d="M520 800 L580 470 L620 470 L700 800z" fill="url(#stone)" opacity="0.6"/>
<path d="M580 470 Q 420 380 200 330 L240 300 Q 460 340 600 450z" fill="url(#stone)" opacity="0.45"/>
<path d="M620 470 Q 780 360 980 280 L1010 310 Q 800 400 640 490z" fill="url(#amber)" opacity="0.85"/>
<g filter="url(#shadow)"><rect x="590" y="300" width="14" height="200" fill="url(#umber)"/>
<path d="M600 320 h120 l24 22 l-24 22 h-120z" fill="url(#amber)" class="sway"/><path d="M596 380 h-110 l-22 20 l22 20 h110z" fill="url(#stone)"/></g>
<circle cx="1000" cy="290" r="60" fill="url(#glow)" class="pulse"/>"""
    return mirror(v, body)


@scene("dominoes", tags="small actions chain reaction one choice leads to next habits debt spiral")
def dominoes(v=0):
    tiles = "".join(
        f'<rect x="{220+i*110}" y="{430-i*12}" width="{38+i*6}" height="{170+i*28}" rx="6" fill="{"url(#amber)" if i==0 else "url(#cream)"}" '
        f'style="transform-box:fill-box;transform-origin:100% 100%;animation:topple 3s ease-in {-3+i*0.18:.2f}s infinite"/>'
        for i in range(7)
    )
    return f"""<style>@keyframes topple{{0%,10%{{transform:rotate(0)}}25%,85%{{transform:rotate(68deg)}}100%{{transform:rotate(0)}}}}</style>
{floor(620, 690, 480, 28)}<g filter="url(#shadow)">{tiles}</g>"""


@scene("lightbulb", glow=(600, 330, 300), tags="idea knowledge insight learn understand")
def lightbulb(v=0):
    return f"""{floor(600, 700, 220, 22)}<circle cx="600" cy="320" r="260" fill="url(#glow)" class="pulse"/>
<g filter="url(#shadow)"><path d="M600 130 a150 150 0 0 1 90 270 q-20 18 -20 50 h-140 q0 -32 -20 -50 a150 150 0 0 1 90 -270z" fill="url(#amber)"/>
<path d="M560 400 q40 -80 0 -120 M640 400 q-40 -80 0 -120" stroke="#fff3d6" stroke-width="6" fill="none" class="blink"/>
<rect x="530" y="460" width="140" height="24" rx="8" fill="url(#stone)"/><rect x="540" y="490" width="120" height="24" rx="8" fill="url(#stone)"/>
<path d="M560 520 h80 l-20 30 h-40z" fill="url(#umber)"/></g>
{''.join(f'<line x1="{600+math.cos(a)*200:.0f}" y1="{300+math.sin(a)*200:.0f}" x2="{600+math.cos(a)*240:.0f}" y2="{300+math.sin(a)*240:.0f}" stroke="{AMBER}" stroke-width="6" stroke-linecap="round" class="blink" style="animation-delay:{-i*0.2:.1f}s"/>' for i,a in enumerate([math.pi*(1+k/6) for k in range(7)]))}"""


@scene("gears", tags="systems process work business machine skills how money works")
def gears(v=0):
    def gear(cx, cy, r, teeth, cls, fill):
        t = "".join(f'<rect x="{cx-r*0.13:.0f}" y="{cy-r-r*0.22:.0f}" width="{r*0.26:.0f}" height="{r*0.4:.0f}" rx="4" fill="{fill}" transform="rotate({k*360/teeth:.1f} {cx} {cy})"/>' for k in range(teeth))
        return f'<g class="{cls}">{t}<circle cx="{cx}" cy="{cy}" r="{r}" fill="{fill}"/><circle cx="{cx}" cy="{cy}" r="{r*0.35:.0f}" fill="#2a1f16"/></g>'
    return f"""<g filter="url(#shadow)">{gear(480, 420, 150, 12, "spin", "url(#amber)")}{gear(700, 290, 95, 9, "spinb", "url(#cream)")}{gear(720, 540, 80, 8, "spinb", "url(#ox)")}</g>"""


@scene("giving-hands", tags="generosity giving charity share help others")
def giving_hands(v=0):
    body = f"""{floor(600, 700, 420, 30)}
<g filter="url(#shadow)">{person(300, 690, 340, "url(#umber)")}{person(900, 690, 320, "url(#ox)")}
<path d="M360 470 q120 10 200 -10" stroke="#6e5038" stroke-width="34" stroke-linecap="round" fill="none"/>
<path d="M840 480 q-100 5 -190 -10" stroke="#8f3428" stroke-width="32" stroke-linecap="round" fill="none"/></g>
<g style="animation:pass 3s ease-in-out infinite">{coin(560, 440, 30)}<circle cx="560" cy="440" r="80" fill="url(#glow)"/></g>
<style>@keyframes pass{{0%,15%{{transform:translateX(0)}}60%,100%{{transform:translateX(90px)}}}}</style>"""
    return mirror(v, body)


@scene("flame-pass", glow=(600, 360, 300), tags="kindness appreciation relationships encouragement trust")
def flame_pass(v=0):
    sparks = "".join(f'<circle cx="{x}" cy="300" r="{r}" fill="{AMBER}" style="animation:rise 3s ease-out {d}s infinite"/>' for x, r, d in [(585, 4, 0), (620, 3, -0.8), (600, 4, -1.6), (635, 3, -2.3), (570, 3, -1.2)])
    return f"""{floor(600, 700, 430, 34)}
<g filter="url(#shadow)">{person(390, 700, 450, "url(#umber)")}{person(820, 700, 430, "url(#ox)")}
<path d="M440 420 q60 10 140 -10" stroke="#6e5038" stroke-width="34" stroke-linecap="round" fill="none"/>
<path d="M770 430 q-60 5 -130 -8" stroke="#8f3428" stroke-width="32" stroke-linecap="round" fill="none"/></g>
<g transform="translate(610 330)"><ellipse cx="0" cy="40" rx="70" ry="80" fill="{AMBER}" opacity="0.35" filter="url(#soft)"/>
<path class="flick" d="M0 -60 q45 55 25 95 q-10 25 -25 25 q-15 0 -25 -25 q-20 -40 25 -95z" fill="url(#amber)"/>
<path class="flick" d="M0 -10 q18 25 10 45 q-4 10 -10 10 q-6 0 -10 -10 q-8 -20 10 -45z" fill="#fff3d6"/>
<rect x="-34" y="62" width="68" height="18" rx="9" fill="url(#cream)"/></g>{sparks}"""


@scene("house-chain", tags="house mortgage possessions own you burden liability")
def house_chain(v=0):
    links = "".join(f'<ellipse cx="{x}" cy="{560+ (x-520)*0.25:.0f}" rx="26" ry="14" fill="none" stroke="{STONE}" stroke-width="8"/>' for x in range(520, 820, 40))
    return f"""{floor(600, 700, 420, 30)}<g filter="url(#shadow)">
<path d="M300 420 L450 290 L600 420 V620 H300z" fill="url(#cream)"/><path d="M280 430 L450 270 L620 430" fill="none" stroke="url(#ox)" stroke-width="26" stroke-linejoin="round"/>
<rect x="420" y="520" width="60" height="100" rx="6" fill="url(#umber)"/><rect x="340" y="460" width="50" height="50" rx="4" fill="{AMBER}" class="pulse"/>
{links}<circle cx="840" cy="640" r="44" fill="url(#stone)"/></g>
"""


@scene("candle-calm", glow=(600, 330, 330), tags="enough contentment calm simple life peace reflection")
def candle_calm(v=0):
    return f"""{floor(600, 690, 260, 26)}
<g filter="url(#shadow)"><rect x="545" y="380" width="110" height="280" rx="16" fill="url(#cream)"/>
<path d="M545 400 q20 30 0 60" fill="#e5d7c2"/><ellipse cx="600" cy="660" rx="140" ry="22" fill="url(#umber)"/></g>
<line x1="600" y1="380" x2="600" y2="350" stroke="#3a2a1a" stroke-width="5"/>
<g transform="translate(600 345)"><ellipse cx="0" cy="-40" rx="60" ry="90" fill="{AMBER}" opacity="0.35" filter="url(#soft)"/>
<path class="flick" d="M0 -110 q42 55 24 95 q-9 20 -24 20 q-15 0 -24 -20 q-18 -40 24 -95z" fill="url(#amber)"/>
<path class="flick" d="M0 -55 q16 25 9 42 q-4 8 -9 8 q-5 0 -9 -8 q-7 -17 9 -42z" fill="#fff3d6"/></g>"""


@scene("fish-hook", tags="scams bait too good to be true free offers get rich quick gambling")
def fish_hook(v=0):
    body = f"""<path d="M0 260 Q 300 230 600 260 T 1200 260 V800 H0z" fill="#3a2a1c" opacity="0.7"/>
<g style="animation:bob 3s ease-in-out infinite;transform-box:fill-box"><line x1="620" y1="0" x2="620" y2="420" stroke="{CREAM}" stroke-width="3" opacity="0.7"/>
<path d="M620 420 v80 q0 50 -45 50 q-40 0 -40 -40" fill="none" stroke="{STONE}" stroke-width="10" stroke-linecap="round"/>
<path d="M535 510 l-14 -26 l26 8z" fill="{STONE}"/>{coin(620, 520, 34)}<circle cx="620" cy="520" r="90" fill="url(#glow)"/></g>
<g style="animation:swim 3s ease-in-out infinite"><path d="M260 560 q60 -50 130 0 q-70 50 -130 0z M260 560 l-40 -30 v60z" fill="url(#ox)"/><circle cx="360" cy="552" r="6" fill="{CREAM}"/></g>
<style>@keyframes swim{{0%,100%{{transform:translateX(0)}}50%{{transform:translateX(120px)}}}}</style>"""
    return mirror(v, body)


@scene("storm-boat", glow=(900, 220, 260), tags="uncertainty volatility panic downturn stay the course resilience")
def storm_boat(v=0):
    waves = "".join(f'<path d="M{-200+i*0} {560+i*50} q75 -40 150 0 t150 0 t150 0 t150 0 t150 0 t150 0 t150 0 t150 0 t150 0 t150 0 V800 H-200z" fill="{c}" style="animation:drift {2+i:.0f}s linear infinite" opacity="0.9"/>' for i, c in enumerate(["#3b2c20", "#4a3727", "#2a1f16"]))
    return f"""<rect x="880" y="200" width="40" height="300" fill="url(#cream)"/><path d="M870 200 h60 l-10 -50 h-40z" fill="url(#ox)"/>
<circle cx="900" cy="180" r="18" fill="{AMBER}" class="blink"/><path d="M900 180 L1200 120 L1200 240z" fill="{AMBER}" opacity="0.15" class="pulse"/>
<g style="animation:rock 3s ease-in-out infinite;transform-origin:450px 560px"><path d="M340 540 h220 l-40 50 h-140z" fill="url(#umber)"/>
<line x1="450" y1="540" x2="450" y2="380" stroke="{UMBER}" stroke-width="8"/><path d="M455 390 l90 130 h-90z" fill="url(#cream)"/></g>{waves}
<style>@keyframes rock{{0%,100%{{transform:rotate(-6deg)}}50%{{transform:rotate(6deg)}}}}</style>"""


@scene("bars-up", tags="business growth revenue results measure progress")
def bars_up(v=0):
    bars = "".join(
        f'<rect x="{250+i*150}" y="{640-h}" width="100" height="{h}" rx="10" fill="{"url(#amber)" if i==4 else "url(#cream)"}" '
        f'style="transform-box:fill-box;transform-origin:50% 100%;animation:grow 3s ease-out {-i*0.12:.2f}s infinite"/>'
        for i, h in enumerate([120, 190, 240, 330, 450])
    )
    return f"""{floor(600, 660, 440, 24)}<line x1="200" y1="642" x2="1000" y2="642" stroke="{STONE}" stroke-width="4"/>{bars}
<path d="M280 470 L430 400 L580 350 L730 270 L880 160" fill="none" stroke="{OX}" stroke-width="6" stroke-dasharray="10 12" class="dash"/>"""


@scene("chain-break", tags="debt freedom break free pay off borrowing")
def chain_break(v=0):
    left = "".join(f'<ellipse cx="{x}" cy="400" rx="44" ry="24" fill="none" stroke="url(#stone)" stroke-width="14"/>' for x in range(170, 520, 70))
    right = "".join(f'<ellipse cx="{x}" cy="400" rx="44" ry="24" fill="none" stroke="url(#stone)" stroke-width="14"/>' for x in range(700, 1050, 70))
    return f"""<g filter="url(#shadow)"><g style="animation:apartL 3s ease-in-out infinite">{left}</g><g style="animation:apartR 3s ease-in-out infinite">{right}</g></g>
<circle cx="600" cy="400" r="120" fill="url(#glow)" class="pulse"/>
{''.join(f'<circle cx="600" cy="400" r="5" fill="{AMBER}" style="animation:burst 1.5s ease-out {-i*0.25:.2f}s infinite;--a:{i*60}deg"/>' for i in range(6))}
<style>@keyframes apartL{{0%,20%{{transform:translateX(0)}}60%,100%{{transform:translateX(-50px)}}}}@keyframes apartR{{0%,20%{{transform:translateX(0)}}60%,100%{{transform:translateX(50px)}}}}
@keyframes burst{{0%{{transform:rotate(var(--a)) translateX(0);opacity:1}}100%{{transform:rotate(var(--a)) translateX(120px);opacity:0}}}}</style>"""


@scene("open-door", glow=(600, 400, 300), tags="opportunity freedom new start independence")
def open_door(v=0):
    return f"""{floor(600, 700, 360, 28)}<polygon points="520,690 680,690 900,800 300,800" fill="{AMBER}" opacity="0.25" class="pulse"/>
<g filter="url(#shadow)"><rect x="480" y="180" width="240" height="510" fill="url(#umber)"/>
<rect x="500" y="200" width="200" height="490" fill="#fff3d6"/><rect x="500" y="200" width="200" height="490" fill="url(#amber)" opacity="0.7"/>
<path d="M500 200 L620 230 L620 720 L500 690z" fill="url(#ox)" style="transform-origin:500px 445px;animation:swing 3s ease-in-out infinite"/></g>
<style>@keyframes swing{{0%,100%{{transform:scaleX(1)}}50%{{transform:scaleX(.6)}}}}</style>"""
