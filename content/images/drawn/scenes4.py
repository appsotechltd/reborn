"""The drawn scene kit, wave 4: more pictures for the busiest groups
(parenting, history, communication, relationships, learning)."""
from kit_base import floor, person, AMBER, CREAM, OX, STONE, UMBER
from scenes import scene, mirror
from scenes2 import flame


@scene("hand-in-hand", glow=(600, 380, 340), tags="parenting guiding a child walking together support")
def hand_in_hand(v=0):
    body = f"""<path d="M0 690 h1200" stroke="{UMBER}" stroke-width="6"/>
<g style="animation:stroll 3s ease-in-out infinite"><g filter="url(#shadow)">{person(520, 690, 360, "url(#umber)")}{person(660, 690, 200, "url(#amber)")}
<path d="M575 520 q30 40 50 60" stroke="#6e5038" stroke-width="22" stroke-linecap="round" fill="none"/></g></g>
<style>@keyframes stroll{{0%,100%{{transform:translateY(0)}}25%,75%{{transform:translateY(-6px)}}50%{{transform:translateY(0)}}}}</style>"""
    return mirror(v, body)


@scene("kite", glow=(820, 220, 300), tags="childhood play freedom joy letting go parenting")
def kite(v=0):
    body = f"""<path d="M0 700 q600 -60 1200 0 v100 h-1200z" fill="url(#umber)"/>
<g style="transform-origin:840px 240px;animation:sway 3s ease-in-out infinite"><path d="M840 120 l80 120 l-80 120 l-80 -120z" fill="url(#ox)"/>
<path d="M840 120 v240 M760 240 h160" stroke="{CREAM}" stroke-width="4" opacity="0.6"/>
<path d="M840 360 q-20 40 10 70 q-30 30 0 70" stroke="{CREAM}" stroke-width="3" fill="none"/>
{''.join(f'<path d="M{835 + (i % 2)*10} {400 + i*35} l14 8 l-14 8z" fill="url(#amber)"/>' for i in range(3))}</g>
<path d="M440 520 Q 600 300 840 360" stroke="{CREAM}" stroke-width="2" fill="none" opacity="0.7"/>
<g filter="url(#shadow)">{person(420, 700, 200, "url(#amber)")}{person(300, 700, 340, "url(#umber)")}</g>"""
    return mirror(v, body)


@scene("pyramids", glow=(820, 260, 260), tags="ancient history egypt civilisations empires monuments legacy")
def pyramids(v=0):
    body = f"""<circle cx="840" cy="260" r="80" fill="url(#amber)" class="pulse"/>
<path d="M0 680 q600 -40 1200 0 v120 h-1200z" fill="#5a4026"/>
<g filter="url(#shadow)"><path d="M180 680 L430 330 L680 680z" fill="#c8964e"/><path d="M430 330 L680 680 h-160z" fill="#8a6234"/>
<path d="M580 680 L760 420 L940 680z" fill="#b8864a"/><path d="M760 420 L940 680 h-110z" fill="#7a5530"/></g>
<g style="animation:caravan 6s linear infinite">{''.join(f'<ellipse cx="{x}" cy="690" rx="16" ry="8" fill="#3a2a1a"/>' for x in (100, 140, 180))}</g>
<style>@keyframes caravan{{0%{{transform:translateX(0)}}100%{{transform:translateX(160px)}}}}</style>"""
    return mirror(v, body)


@scene("temple-columns", glow=(600, 360, 340), tags="ancient greece rome philosophy history classics thinkers")
def temple_columns(v=0):
    cols = "".join(f'<rect x="{390 + i*90}" y="340" width="44" height="300" fill="url(#cream)"/>'
                   f'<rect x="{382 + i*90}" y="330" width="60" height="16" fill="#d9ccb8"/>' for i in range(5))
    return f"""{floor(600, 700, 400, 30)}<g filter="url(#shadow)"><path d="M350 330 L600 210 L850 330z" fill="url(#cream)"/><rect x="350" y="320" width="500" height="20" fill="#d9ccb8"/>
{cols}<rect x="330" y="640" width="540" height="24" fill="#d9ccb8"/><rect x="310" y="664" width="580" height="24" fill="url(#cream)"/></g>
<circle cx="600" cy="280" r="22" fill="url(#amber)" class="blink"/>"""


@scene("sailing-ship", glow=(860, 220, 260), tags="explorers voyages history adventure discovery courage journey")
def sailing_ship(v=0):
    body = f"""<path d="M0 600 Q 300 570 600 600 T 1200 600 V800 H0z" fill="#22292c"/>
<g style="animation:rock 3s ease-in-out infinite;transform-origin:600px 600px" filter="url(#shadow)">
<path d="M380 560 h440 l-60 90 h-320z" fill="url(#umber)"/><line x1="600" y1="560" x2="600" y2="200" stroke="#4a3525" stroke-width="12"/>
<path d="M610 220 q110 80 0 300z" fill="url(#cream)"/><path d="M590 240 q-120 80 0 260z" fill="#d9ccb8"/>
<path d="M600 200 l60 20 l-60 20z" fill="url(#ox)"/></g>
<path d="M0 640 Q 300 610 600 640 T 1200 640" stroke="{STONE}" stroke-width="4" fill="none" opacity="0.4" style="animation:drift 3s linear infinite"/>
<style>@keyframes rock{{0%,100%{{transform:rotate(-3deg)}}50%{{transform:rotate(3deg)}}}}</style>"""
    return mirror(v, body)


@scene("letter-envelope", glow=(600, 380, 320), tags="writing letters messages communication words kindness notes")
def letter_envelope(v=0):
    return f"""{floor(600, 690, 320, 26)}<g filter="url(#shadow)"><rect x="380" y="400" width="440" height="260" rx="12" fill="url(#cream)"/>
<g style="animation:letterup 3s ease-in-out infinite"><rect x="420" y="300" width="360" height="280" rx="8" fill="#fbf6ee"/>
{''.join(f'<line x1="460" y1="{350 + i*36}" x2="{740 - (i % 2)*60}" y2="{350 + i*36}" stroke="{STONE}" stroke-width="5" opacity="0.6"/>' for i in range(5))}</g>
<path d="M380 400 l220 160 l220 -160 v260 h-440z" fill="#e5d7c2"/><path d="M380 660 l220 -150 l220 150z" fill="#d9ccb8"/>
<circle cx="600" cy="540" r="34" fill="url(#ox)"/></g>
<style>@keyframes letterup{{0%,100%{{transform:translateY(60px)}}50%{{transform:translateY(-30px)}}}}</style>"""


@scene("holding-hands", glow=(600, 420, 300), tags="love support closeness relationships comfort togetherness")
def holding_hands(v=0):
    return f"""<g filter="url(#shadow)" style="animation:bob 3s ease-in-out infinite;transform-box:fill-box">
<path d="M120 470 h330 q50 0 80 30 q30 40 -10 60 h-400z" fill="url(#umber)"/>
<path d="M1080 470 h-330 q-50 0 -80 30 q-30 40 10 60 h400z" fill="url(#ox)"/>
<path d="M520 500 q50 -30 90 0 q30 30 0 60 q-50 20 -90 0z" fill="#7d4a30"/>
{''.join(f'<path d="M{530 + i*22} 500 q6 -30 20 -10" stroke="#5c3424" stroke-width="10" fill="none" stroke-linecap="round"/>' for i in range(4))}</g>
<path d="M600 360 q-30 -30 -52 -8 q-15 22 52 60 q67 -38 52 -60 q-22 -22 -52 8z" fill="url(#amber)" class="pulse"/>"""


@scene("campfire", glow=(600, 480, 380), tags="friendship community belonging stories gathering warmth")
def campfire(v=0):
    sparks = "".join(f'<circle cx="{580 + (i * 17) % 50}" cy="520" r="4" fill="{AMBER}" style="animation:rise 1.5s ease-out {-i*0.25:.2f}s infinite"/>' for i in range(6))
    body = f"""{floor(600, 690, 480, 34)}<g filter="url(#shadow)">{person(300, 680, 280, "url(#umber)")}{person(900, 680, 280, "url(#ox)")}{person(760, 640, 220, "url(#stone)")}</g>
<path d="M520 650 l160 -30 M520 620 l160 30" stroke="#4a3525" stroke-width="22" stroke-linecap="round"/>
<g transform="translate(600 640) scale(1.6)"><ellipse cx="0" cy="-30" rx="50" ry="70" fill="{AMBER}" opacity="0.35" filter="url(#soft)"/>
<path class="flick" d="M0 -90 q40 46 24 80 q-8 18 -24 18 q-16 0 -24 -18 q-16 -34 24 -80z" fill="url(#amber)"/>
<path class="flick" d="M0 -48 q14 20 8 34 q-4 7 -8 7 q-4 0 -8 -7 q-6 -14 8 -34z" fill="#fff3d6"/></g>{sparks}"""
    return mirror(v, body)


@scene("pencil-paper", tags="writing practice learning notes drafting skill clear thinking")
def pencil_paper(v=0):
    body = f"""{floor(600, 700, 380, 28)}<g filter="url(#shadow)"><rect x="380" y="230" width="420" height="440" rx="10" fill="url(#cream)" transform="rotate(-4 590 450)"/>
<path d="M430 330 q40 -30 80 0 t80 0 t80 0 t80 0" stroke="{UMBER}" stroke-width="6" fill="none" stroke-dasharray="500" style="animation:scribble 3s ease-out infinite"/>
{''.join(f'<line x1="430" y1="{400 + i*44}" x2="{740 - (i % 3)*50}" y2="{396 + i*44}" stroke="{STONE}" stroke-width="4" opacity="0.5"/>' for i in range(5))}
<g style="animation:pen 3s ease-in-out infinite"><path d="M700 520 l200 -260 l40 30 l-200 260z" fill="url(#amber)"/><path d="M700 520 l40 30 l-50 20z" fill="#e5d7c2"/><path d="M900 260 l40 30 l20 -26 l-40 -30z" fill="url(#ox)"/></g></g>
<style>@keyframes scribble{{0%{{stroke-dashoffset:500}}70%,100%{{stroke-dashoffset:0}}}}@keyframes pen{{0%,100%{{transform:translate(0,0)}}50%{{transform:translate(-50px,-20px)}}}}</style>"""
    return mirror(v, body)


@scene("tree-roots", glow=(600, 300, 340), tags="roots heritage family history foundations identity ancestors")
def tree_roots(v=0):
    roots = "".join(f'<path d="M600 520 q{dx/2} 60 {dx} {dy}" stroke="url(#umber)" stroke-width="{14 - i}" fill="none" stroke-linecap="round" stroke-dasharray="400" style="animation:rootgrow 3s ease-out {-i*0.3:.1f}s infinite"/>' for i, (dx, dy) in enumerate([(-260, 220), (-140, 260), (0, 270), (150, 250), (270, 200)]))
    return f"""<rect x="0" y="520" width="1200" height="280" fill="#2a1e14"/>{roots}
<g filter="url(#shadow)"><path d="M570 520 q-10 -150 10 -260 h40 q20 110 10 260z" fill="url(#umber)"/>
<g class="sway"><circle cx="600" cy="220" r="130" fill="#6e4524"/><circle cx="500" cy="260" r="90" fill="#7d4a28"/><circle cx="700" cy="260" r="90" fill="#5a3a1e"/></g></g>
<style>@keyframes rootgrow{{0%{{stroke-dashoffset:400}}60%,100%{{stroke-dashoffset:0}}}}</style>"""
