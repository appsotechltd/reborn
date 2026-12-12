"""The drawn scene kit, wave 2: second pictures for the busiest money ideas
(contentment, giving, spending, saving, protection, debt, knowledge) and the
first scenes for people, mind, health, learning and history."""
from kit_base import coin, floor, person, AMBER, CREAM, OX, STONE, UMBER
from scenes import scene, mirror


def flame(x, y, s=1.0):
    """A small flickering candle flame with its halo, base at (x, y)."""
    return (f'<g transform="translate({x} {y}) scale({s})"><ellipse cx="0" cy="-30" rx="40" ry="60" fill="{AMBER}" opacity="0.35" filter="url(#soft)"/>'
            f'<path class="flick" d="M0 -70 q28 36 16 62 q-6 13 -16 13 q-10 0 -16 -13 q-12 -26 16 -62z" fill="url(#amber)"/>'
            f'<path class="flick" d="M0 -36 q10 16 6 27 q-3 5 -6 5 q-3 0 -6 -5 q-4 -11 6 -27z" fill="#fff3d6"/></g>')


def steam(x, y, n=3):
    return "".join(
        f'<path d="M{x + i*26 - 26} {y} q-14 -30 0 -60 q14 -30 0 -60" fill="none" stroke="{CREAM}" stroke-width="6" '
        f'stroke-linecap="round" opacity="0.5" style="animation:rise 3s ease-out {-i:.1f}s infinite"/>' for i in range(n))


# ---------- money, second pictures ----------

@scene("piggy-bank", tags="saving put money aside small amounts")
def piggy_bank(v=0):
    drops = "".join(f'<g style="animation:slot 3s ease-in {-i*1.5}s infinite">{coin(600, 300, 24)}</g>' for i in range(2))
    body = f"""{floor(600, 690, 330, 30)}{drops}
<style>@keyframes slot{{0%{{transform:translateY(-200px);opacity:0}}15%{{opacity:1}}70%{{transform:translateY(60px);opacity:1}}80%,100%{{transform:translateY(80px);opacity:0}}}}</style>
<g filter="url(#shadow)" class="bob"><ellipse cx="600" cy="520" rx="230" ry="160" fill="url(#ox)"/>
<ellipse cx="810" cy="520" rx="46" ry="54" fill="#b0483a"/><circle cx="800" cy="505" r="7" fill="#4a1a14"/><circle cx="825" cy="530" r="7" fill="#4a1a14"/>
<path d="M500 380 l-20 -60 l70 40z" fill="#8f3428"/><circle cx="720" cy="450" r="10" fill="#1c0f0b"/>
<rect x="470" y="640" width="46" height="60" rx="12" fill="#7d2c22"/><rect x="660" y="640" width="46" height="60" rx="12" fill="#7d2c22"/>
<rect x="560" y="358" width="90" height="12" rx="6" fill="#2a120d"/>
<path d="M370 500 q-40 -10 -30 -40" stroke="#8f3428" stroke-width="10" fill="none" stroke-linecap="round"/></g>"""
    return mirror(v, body)


@scene("wallet-moths", tags="empty wallet overspending money gone broke")
def wallet_moths(v=0):
    moths = "".join(
        f'<g style="animation:flutter 3s ease-in-out {-i*0.6:.1f}s infinite"><path d="M{560 + i*25} 430 q-26 -30 -40 -6 q20 16 40 6z M{560 + i*25} 430 q26 -30 40 -6 q-20 16 -40 6z" fill="{STONE}" opacity="0.85"/></g>'
        for i in range(5))
    body = f"""{floor(600, 690, 360, 30)}
<style>@keyframes flutter{{0%{{transform:translate(0,40px) scale(.6);opacity:0}}20%{{opacity:1}}50%{{transform:translate(-60px,-120px) scale(1)}}100%{{transform:translate(80px,-300px) scale(.8);opacity:0}}}}</style>
<g filter="url(#shadow)"><path d="M380 470 h440 q20 0 20 20 v170 q0 20 -20 20 h-440 q-20 0 -20 -20 v-170 q0 -20 20 -20z" fill="url(#umber)"/>
<path d="M380 470 l220 -70 l240 70z" fill="#4a3525"/><path d="M370 480 h460 v40 h-460z" fill="#3a2a1a" opacity="0.6"/>
<rect x="740" y="560" width="100" height="56" rx="14" fill="#4a3525"/><circle cx="790" cy="588" r="10" fill="{AMBER}"/></g>{moths}"""
    return mirror(v, body)


@scene("shopping-bags", tags="buying spending lifestyle shopping consumption wants")
def shopping_bags(v=0):
    bag = lambda x, y, w, h, f, d: (
        f'<g style="animation:bob 3s ease-in-out {d}s infinite;transform-box:fill-box"><path d="M{x-w/2} {y} h{w} l12 {h} h{-w-24}z" fill="{f}"/>'
        f'<path d="M{x-w/4} {y} q0 -60 {w/4} -60 q{w/4} 0 {w/4} 60" fill="none" stroke="{CREAM}" stroke-width="7" opacity="0.7"/></g>')
    tag = f'<g style="transform-origin:720px 360px;animation:sway 1.5s ease-in-out infinite"><line x1="720" y1="360" x2="760" y2="420" stroke="{CREAM}" stroke-width="3"/><path d="M745 415 l50 -10 l14 40 l-50 12z" fill="url(#amber)"/><circle cx="756" cy="425" r="5" fill="#14100c"/></g>'
    body = f"""{floor(600, 700, 420, 30)}<g filter="url(#shadow)">{bag(450, 440, 180, 250, 'url(#ox)', 0)}{bag(640, 380, 210, 310, 'url(#amber)', -1)}{bag(830, 470, 160, 220, 'url(#stone)', -2)}</g>{tag}"""
    return mirror(v, body)


@scene("lighthouse", glow=(600, 260, 300), tags="guidance safety protection storms steady principles")
def lighthouse(v=0):
    body = f"""<path d="M0 620 Q 300 590 600 620 T 1200 620 V800 H0z" fill="#2a2018"/>
<path d="M0 650 Q 300 620 600 650 T 1200 650" fill="none" stroke="{STONE}" stroke-width="4" opacity="0.4" style="animation:drift 3s linear infinite"/>
<g style="transform-origin:600px 250px;animation:spin 3s linear infinite"><path d="M600 250 L1300 170 L1300 330z" fill="{AMBER}" opacity="0.22"/><path d="M600 250 L-100 170 L-100 330z" fill="{AMBER}" opacity="0.12"/></g>
<g filter="url(#shadow)"><path d="M540 640 l20 -340 h80 l20 340z" fill="url(#cream)"/>
<path d="M550 470 h100 l4 50 h-108z M545 560 h110 l4 50 h-118z" fill="url(#ox)"/>
<rect x="555" y="220" width="90" height="80" rx="8" fill="#fff3d6"/><rect x="555" y="220" width="90" height="80" rx="8" fill="url(#amber)" opacity="0.6" class="pulse"/>
<path d="M545 220 l55 -50 l55 50z" fill="url(#ox)"/><rect x="530" y="300" width="140" height="14" fill="url(#umber)"/>
<path d="M460 640 q140 -40 280 0 v30 h-280z" fill="url(#umber)"/></g>"""
    return mirror(v, body)


@scene("shield", tags="protection security defence safety buffer insurance")
def shield(v=0):
    return f"""{floor(600, 700, 300, 26)}
<g filter="url(#shadow)" class="bob"><path d="M600 170 q120 50 230 40 q10 260 -230 450 q-240 -190 -230 -450 q110 10 230 -40z" fill="url(#umber)"/>
<path d="M600 210 q100 40 190 34 q0 220 -190 380 q-190 -160 -190 -380 q90 6 190 -34z" fill="url(#ox)"/>
<path d="M600 250 v330 M450 370 h300" stroke="url(#amber)" stroke-width="26" stroke-linecap="round"/>
<clipPath id="shc"><path d="M600 210 q100 40 190 34 q0 220 -190 380 q-190 -160 -190 -380 q90 6 190 -34z"/></clipPath>
<g clip-path="url(#shc)"><rect x="300" y="150" width="60" height="520" fill="#fff" opacity="0.18" transform="skewX(-20)" style="animation:glint 3s ease-in-out infinite"/></g></g>
<style>@keyframes glint{{0%,40%{{transform:skewX(-20deg) translateX(0)}}80%,100%{{transform:skewX(-20deg) translateX(700px)}}}}</style>"""


@scene("roof-rain", tags="home shelter safety enough security buffer rainy day")
def roof_rain(v=0):
    rain = "".join(
        f'<line x1="{x}" y1="40" x2="{x-10}" y2="80" stroke="{STONE}" stroke-width="3" opacity="0.6" style="animation:fall 1.5s linear {-(x % 7)*0.2:.1f}s infinite"/>'
        for x in range(60, 1180, 55))
    body = f"""{rain}{floor(600, 700, 380, 28)}
<g filter="url(#shadow)"><rect x="390" y="400" width="420" height="290" fill="url(#umber)"/>
<path d="M340 420 L600 220 L860 420z" fill="url(#ox)"/><rect x="690" y="260" width="50" height="90" fill="#4a3525"/>
<rect x="450" y="470" width="110" height="100" rx="6" fill="#fff3d6"/><rect x="450" y="470" width="110" height="100" rx="6" fill="url(#amber)" opacity="0.65" class="pulse"/>
<path d="M505 470 v100 M450 520 h110" stroke="#4a3525" stroke-width="6"/>
<rect x="630" y="530" width="90" height="160" rx="6" fill="#3a2a1a"/><circle cx="700" cy="612" r="6" fill="{AMBER}"/></g>
<ellipse cx="505" cy="700" rx="90" ry="12" fill="{AMBER}" opacity="0.25"/>"""
    return mirror(v, body)


@scene("ball-chain", tags="debt burden weight dragging owe obligations")
def ball_chain(v=0):
    links = "".join(f'<ellipse cx="{470 + i*38}" cy="{648 - (i % 2) * 4}" rx="22" ry="12" fill="none" stroke="{STONE}" stroke-width="7"/>' for i in range(7))
    body = f"""{floor(600, 700, 460, 30)}
<g style="animation:trudge 3s ease-in-out infinite">{person(400, 690, 340)}<path d="M330 560 l-60 -40" stroke="#5c4230" stroke-width="30" stroke-linecap="round"/></g>
<style>@keyframes trudge{{0%,100%{{transform:translateX(0) rotate(0)}}50%{{transform:translateX(8px) rotate(-2deg)}}}}</style>
{links}<g filter="url(#shadow)"><circle cx="790" cy="610" r="90" fill="#2a241e"/><circle cx="760" cy="580" r="30" fill="#4a3f34" opacity="0.7"/>
<text x="790" y="640" text-anchor="middle" font-family="Georgia" font-size="96" fill="{OX}" opacity="0.8">$</text></g>"""
    return body  # has lettering, so never mirrored


@scene("abacus", tags="counting numbers budget arithmetic tracking money literacy")
def abacus(v=0):
    rows = []
    for r in range(5):
        y = 300 + r * 80
        for b in range(6):
            x = 400 + b * 48
            anim = f'style="animation:slide 3s ease-in-out {-r*0.4 - b*0.05:.2f}s infinite"' if b >= 6 - (r % 3) - 1 else ""
            rows.append(f'<ellipse cx="{x}" cy="{y}" rx="22" ry="28" fill="{"url(#amber)" if r % 2 else "url(#ox)"}" {anim}/>')
    return f"""{floor(600, 700, 360, 28)}
<style>@keyframes slide{{0%,30%{{transform:translateX(0)}}60%,100%{{transform:translateX(180px)}}}}</style>
<g filter="url(#shadow)"><rect x="320" y="220" width="560" height="460" rx="16" fill="none" stroke="url(#umber)" stroke-width="34"/>
{''.join(f'<line x1="340" y1="{300 + r*80}" x2="860" y2="{300 + r*80}" stroke="{STONE}" stroke-width="5"/>' for r in range(5))}{''.join(rows)}</g>"""


@scene("lamp-book", glow=(500, 330, 320), tags="study learning reading knowledge books literacy wisdom")
def lamp_book(v=0):
    body = f"""{floor(600, 700, 460, 30)}
<polygon points="430,300 330,640 820,640 600,300" fill="{AMBER}" opacity="0.13" class="pulse"/>
<g filter="url(#shadow)"><path d="M380 290 l-60 -170 l40 -20 l80 190z" fill="url(#umber)"/><path d="M380 290 l100 -40 l20 60 l-100 40z" fill="url(#ox)"/>
<rect x="290" y="630" width="140" height="22" rx="8" fill="url(#umber)"/><line x1="340" y1="630" x2="330" y2="120" stroke="#4a3525" stroke-width="12"/>
<path d="M460 620 q140 -50 270 0 v-180 q-130 -50 -270 0z" fill="url(#cream)"/><path d="M730 620 q130 -50 270 0 v-180 q-140 -50 -270 0z" fill="#e5d7c2"/>
<path d="M730 440 q60 -30 130 -20 v180 q-70 -10 -130 20z" fill="url(#cream)" style="transform-origin:730px 530px;animation:page 3s ease-in-out infinite"/>
{''.join(f'<line x1="{500}" y1="{470 + i*24}" x2="{690}" y2="{462 + i*24}" stroke="{STONE}" stroke-width="4" opacity="0.6"/>' for i in range(5))}</g>
<style>@keyframes page{{0%,40%{{transform:scaleX(1)}}70%{{transform:scaleX(-.9)}}100%{{transform:scaleX(1)}}}}</style>"""
    return mirror(v, body)


@scene("teacup", glow=(600, 420, 300), tags="contentment simple pleasures enough calm rest slow down")
def teacup(v=0):
    return f"""{floor(600, 690, 300, 26)}{steam(600, 420)}
<g filter="url(#shadow)"><ellipse cx="600" cy="660" rx="220" ry="34" fill="url(#cream)"/><ellipse cx="600" cy="652" rx="170" ry="22" fill="#d9ccb8"/>
<path d="M440 450 h320 q0 200 -160 210 q-160 -10 -160 -210z" fill="url(#cream)"/><ellipse cx="600" cy="450" rx="160" ry="30" fill="#6e4a2a"/>
<ellipse cx="600" cy="452" rx="140" ry="22" fill="url(#amber)" opacity="0.55"/>
<path d="M758 490 q90 0 80 70 q-10 60 -110 60" fill="none" stroke="#e5d7c2" stroke-width="22"/>
<path d="M470 540 q130 30 260 0" stroke="{OX}" stroke-width="10" fill="none" opacity="0.7"/></g>"""


@scene("window-moon", glow=(600, 330, 300), tags="reflection quiet calm night peace solitude think")
def window_moon(v=0):
    body = f"""<g filter="url(#shadow)"><rect x="390" y="160" width="420" height="480" rx="200" ry="200" fill="#1a1a24"/>
<circle cx="680" cy="300" r="60" fill="url(#cream)"/><circle cx="700" cy="290" r="56" fill="#1a1a24"/>
{''.join(f'<circle class="blink" cx="{x}" cy="{y}" r="3" fill="{CREAM}" style="animation-delay:{-d}s"/>' for x, y, d in [(480,300,0),(540,240,.5),(620,420,1),(720,430,.3),(500,460,.8)])}
<rect x="390" y="160" width="420" height="480" rx="200" ry="200" fill="none" stroke="url(#umber)" stroke-width="30"/>
<path d="M600 160 v480 M390 420 h420" stroke="#4a3525" stroke-width="12"/>
<rect x="350" y="630" width="500" height="34" rx="8" fill="url(#umber)"/></g>
<path d="M360 140 q60 240 0 500 h-60 v-500z" fill="url(#ox)" style="transform-origin:330px 140px;animation:sway 3s ease-in-out infinite"/>
{flame(470, 630, 0.7)}<rect x="455" y="560" width="30" height="72" rx="6" fill="url(#cream)"/>"""
    return mirror(v, body)


@scene("bench-tree", glow=(620, 320, 340), tags="rest enough contentment simple life peace nature pause")
def bench_tree(v=0):
    leaves = "".join(
        f'<ellipse cx="{x}" cy="300" rx="9" ry="5" fill="{c}" style="animation:fall 3s ease-in {-d:.1f}s infinite"/>'
        for x, c, d in [(520, AMBER, 0), (700, OX, 1), (610, "#d98d2b", 2), (780, AMBER, .5), (450, OX, 1.5)])
    body = f"""{floor(600, 700, 480, 30)}
<g filter="url(#shadow)"><path d="M720 690 q-20 -200 10 -380 h40 q20 180 0 380z" fill="url(#umber)"/>
<g class="sway"><circle cx="760" cy="260" r="150" fill="#6e3a22"/><circle cx="640" cy="300" r="110" fill="#8f4a28"/><circle cx="860" cy="320" r="100" fill="#7d3c22"/>
<circle cx="740" cy="200" r="90" fill="#a8582c"/></g>
<rect x="330" y="560" width="300" height="24" rx="6" fill="url(#umber)"/><rect x="330" y="510" width="300" height="20" rx="6" fill="url(#umber)"/>
<rect x="350" y="584" width="16" height="100" fill="#4a3525"/><rect x="594" y="584" width="16" height="100" fill="#4a3525"/></g>{leaves}"""
    return mirror(v, body)


@scene("bread-share", tags="sharing generosity community food helping others kindness")
def bread_share(v=0):
    crumbs = "".join(f'<circle cx="{600 + dx}" cy="470" r="5" fill="#d9a35a" style="animation:fall 1.5s ease-in {-i*0.3:.1f}s infinite"/>' for i, dx in enumerate((-20, 0, 18, -8, 10)))
    body = f"""{floor(600, 700, 420, 30)}
<g style="animation:apartL 3s ease-in-out infinite"><path d="M330 520 q0 -110 150 -110 q110 0 110 70 v80 q-130 30 -260 -40z" fill="url(#amber)"/>
<path d="M380 450 q20 -10 40 0 M440 440 q20 -10 40 0" stroke="#8a5420" stroke-width="6" fill="none"/></g>
<g style="animation:apartR 3s ease-in-out infinite"><path d="M870 520 q0 -110 -150 -110 q-110 0 -110 70 v80 q130 30 260 -40z" fill="url(#amber)"/>
<path d="M820 450 q-20 -10 -40 0 M760 440 q-20 -10 -40 0" stroke="#8a5420" stroke-width="6" fill="none"/></g>{crumbs}
<path d="M300 600 q150 30 300 10 q150 20 300 -10 v40 q-300 50 -600 0z" fill="url(#umber)"/>
<style>@keyframes apartL{{0%,20%{{transform:translateX(0)}}60%,100%{{transform:translateX(-50px)}}}}@keyframes apartR{{0%,20%{{transform:translateX(0)}}60%,100%{{transform:translateX(50px)}}}}</style>"""
    return body


@scene("lantern-handoff", glow=(600, 380, 300), tags="mentoring giving passing on teaching legacy help")
def lantern_handoff(v=0):
    body = f"""{floor(600, 700, 460, 30)}<g filter="url(#shadow)">{person(330, 690, 360, "url(#umber)")}{person(880, 690, 260, "url(#ox)")}
<path d="M390 480 q100 -10 170 -40" stroke="#6e5038" stroke-width="32" stroke-linecap="round" fill="none"/>
<path d="M820 540 q-80 -20 -150 -60" stroke="#8f3428" stroke-width="28" stroke-linecap="round" fill="none"/></g>
<g style="transform-origin:600px 380px;animation:sway 3s ease-in-out infinite"><line x1="600" y1="380" x2="600" y2="420" stroke="{STONE}" stroke-width="4"/>
<rect x="560" y="420" width="80" height="100" rx="12" fill="#fff3d6" opacity="0.9"/><rect x="560" y="420" width="80" height="100" rx="12" fill="url(#amber)" opacity="0.5" class="pulse"/>
<rect x="552" y="410" width="96" height="16" rx="6" fill="url(#umber)"/><rect x="552" y="514" width="96" height="16" rx="6" fill="url(#umber)"/>{flame(600, 500, 0.5)}</g>"""
    return mirror(v, body)


@scene("watering-can", glow=(700, 420, 300), tags="nurture invest care growth patience tend")
def watering_can(v=0):
    drops = "".join(f'<circle cx="{720 + i*14}" cy="420" r="5" fill="#cfe2e8" opacity="0.8" style="animation:fall 1.5s linear {-i*0.3:.1f}s infinite"/>' for i in range(5))
    body = f"""{floor(700, 700, 360, 28)}
<g style="transform-origin:480px 400px;animation:tiltc 3s ease-in-out infinite" filter="url(#shadow)"><path d="M380 340 h200 v150 q0 30 -30 30 h-140 q-30 0 -30 -30z" fill="url(#stone)"/>
<path d="M580 380 l150 -70 l10 20 l-150 80z" fill="#8a7a68"/><path d="M380 360 q-70 10 -60 70 q10 40 60 30" fill="none" stroke="#6f6252" stroke-width="16"/></g>{drops}
<style>@keyframes tiltc{{0%,100%{{transform:rotate(0)}}50%{{transform:rotate(12deg)}}}}</style>
<g filter="url(#shadow)"><path d="M640 640 h160 l-20 60 h-120z" fill="url(#ox)"/><path d="M720 640 v-110" stroke="#6b8f4a" stroke-width="8" style="transform-origin:720px 640px;animation:grow 3s ease-out infinite"/>
<path d="M720 560 q-50 -20 -60 -60 q50 0 60 60z M720 540 q50 -30 70 -70 q-60 10 -70 70z" fill="#7da35a" class="sway"/></g>"""
    return mirror(v, body)


# ---------- people, mind, health, learning, history ----------

@scene("two-talk", glow=(600, 360, 340), tags="conversation communication listening talk dialogue")
def two_talk(v=0):
    body = f"""{floor(600, 700, 460, 30)}<g filter="url(#shadow)">{person(380, 690, 360, "url(#umber)")}{person(820, 690, 340, "url(#ox)")}</g>
<g style="animation:pop 3s ease-out infinite;transform-box:fill-box;transform-origin:0 100%"><path d="M440 300 h200 q30 0 30 30 v70 q0 30 -30 30 h-150 l-40 40 v-40 q-40 0 -40 -30 v-70 q0 -30 30 -30z" fill="url(#cream)"/>
{''.join(f'<circle cx="{510 + i*40}" cy="365" r="9" fill="{STONE}" class="blink" style="animation-delay:{-i*0.3:.1f}s"/>' for i in range(3))}</g>
<g style="animation:pop 3s ease-out -1.5s infinite;transform-box:fill-box;transform-origin:100% 100%"><path d="M760 230 h-150 q-30 0 -30 30 v60 q0 30 30 30 h110 l40 36 v-36 q30 0 30 -30 v-60 q0 -30 -30 -30z" fill="url(#amber)"/></g>
<style>@keyframes pop{{0%{{transform:scale(.3);opacity:0}}15%{{transform:scale(1);opacity:1}}85%{{opacity:1}}100%{{opacity:0}}}}</style>"""
    return mirror(v, body)


@scene("heart-mend", glow=(600, 400, 320), tags="healing heartbreak love relationships repair forgiveness")
def heart_mend(v=0):
    return f"""{floor(600, 700, 300, 26)}
<g filter="url(#shadow)" style="transform-box:fill-box;transform-origin:50% 50%;animation:beat 1.5s ease-in-out infinite">
<path d="M600 640 q-260 -170 -260 -330 q0 -110 120 -110 q90 0 140 90 q50 -90 140 -90 q120 0 120 110 q0 160 -260 330z" fill="url(#ox)"/>
<path d="M600 290 l-30 70 l40 50 l-30 70 l30 60" fill="none" stroke="#3a120d" stroke-width="10" stroke-linejoin="round"/>
{''.join(f'<line x1="{560 + (i % 2) * 10}" y1="{320 + i*48}" x2="{640 - (i % 2) * 10}" y2="{330 + i*48}" stroke="url(#amber)" stroke-width="8" stroke-linecap="round"/>' for i in range(5))}</g>
<style>@keyframes beat{{0%,100%{{transform:scale(1)}}20%{{transform:scale(1.05)}}40%{{transform:scale(.98)}}}}</style>"""


@scene("family-trio", glow=(600, 380, 360), tags="family parenting children home together care")
def family_trio(v=0):
    body = f"""{floor(600, 700, 460, 30)}<g filter="url(#shadow)">{person(420, 690, 380, "url(#umber)")}{person(780, 690, 360, "url(#ox)")}
<g class="bob">{person(600, 690, 200, "url(#amber)")}</g>
<path d="M470 520 q60 30 100 40 M730 520 q-60 30 -100 40" stroke="#6e5038" stroke-width="26" stroke-linecap="round" fill="none"/></g>
<path d="M600 250 q-40 -40 -70 -10 q-20 30 70 80 q90 -50 70 -80 q-30 -30 -70 10z" fill="url(#amber)" class="pulse"/>"""
    return mirror(v, body)


@scene("brain-sparks", glow=(600, 360, 340), tags="mind thinking psychology brain ideas learning neuroscience")
def brain_sparks(v=0):
    nodes = [(520, 300), (600, 260), (680, 300), (560, 370), (650, 380), (610, 450), (700, 440), (520, 440)]
    edges = [(0, 1), (1, 2), (0, 3), (3, 4), (2, 4), (3, 5), (4, 6), (5, 7), (3, 7), (4, 5)]
    body = f"""{floor(600, 700, 300, 26)}<g filter="url(#shadow)"><path d="M420 690 q-20 -120 20 -170 q-60 -60 -40 -160 q30 -150 200 -160 q190 0 230 160 q20 80 -20 130 l40 70 h-40 v60 q0 40 -40 40 h-60 v30z" fill="url(#umber)"/></g>
{''.join(f'<line x1="{nodes[a][0]}" y1="{nodes[a][1]}" x2="{nodes[b][0]}" y2="{nodes[b][1]}" stroke="{AMBER}" stroke-width="4" stroke-dasharray="10 8" class="dash" opacity="0.7"/>' for a, b in edges)}
{''.join(f'<circle class="blink" cx="{x}" cy="{y}" r="11" fill="url(#amber)" style="animation-delay:{-i*0.19:.2f}s"/>' for i, (x, y) in enumerate(nodes))}"""
    return mirror(v, body)


@scene("compass", tags="direction values purpose principles choose path meaning")
def compass(v=0):
    ticks = "".join(f'<line x1="600" y1="225" x2="600" y2="{245 if i % 2 else 265}" stroke="{UMBER}" stroke-width="6" transform="rotate({i*45} 600 420)"/>' for i in range(8))
    return f"""{floor(600, 690, 280, 26)}<g filter="url(#shadow)"><circle cx="600" cy="420" r="230" fill="url(#amber)"/><circle cx="600" cy="420" r="200" fill="url(#cream)"/>
<rect x="570" y="170" width="60" height="40" rx="12" fill="url(#amber)"/>{ticks}
<g style="transform-origin:600px 420px;animation:needle 3s ease-in-out infinite"><path d="M600 260 l26 160 h-52z" fill="url(#ox)"/><path d="M600 580 l26 -160 h-52z" fill="{STONE}"/></g>
<circle cx="600" cy="420" r="16" fill="{UMBER}"/></g>
<style>@keyframes needle{{0%{{transform:rotate(-40deg)}}35%{{transform:rotate(18deg)}}60%{{transform:rotate(-8deg)}}80%,100%{{transform:rotate(0)}}}}</style>"""


@scene("bridge", glow=(600, 300, 340), tags="connection bridge gap reach out relationships understanding cross over")
def bridge(v=0):
    body = f"""<path d="M0 480 h330 l40 320 h-370z" fill="url(#umber)"/><path d="M1200 480 h-330 l-40 320 h370z" fill="url(#umber)"/>
<path d="M330 480 q270 110 540 0" fill="none" stroke="url(#amber)" stroke-width="14"/>
<path d="M330 420 q270 110 540 0" fill="none" stroke="{STONE}" stroke-width="5"/>
{''.join(f'<line x1="{360 + i*60}" y1="{430 + 50 - abs(4.5 - i)*11}" x2="{360 + i*60}" y2="{490 + 50 - abs(4.5 - i)*11}" stroke="{STONE}" stroke-width="4"/>' for i in range(9))}
<g style="animation:cross 3s linear infinite">{person(380, 486, 150, "url(#ox)")}</g>
<style>@keyframes cross{{0%{{transform:translate(0,0)}}50%{{transform:translate(220px,52px)}}100%{{transform:translate(440px,0)}}}}</style>"""
    return mirror(v, body)


@scene("clock-face", tags="time management productivity deadlines schedule hours")
def clock_face(v=0):
    marks = "".join(f'<circle cx="600" cy="215" r="{9 if i % 3 == 0 else 5}" fill="{UMBER}" transform="rotate({i*30} 600 420)"/>' for i in range(12))
    return f"""{floor(600, 690, 280, 26)}<g filter="url(#shadow)"><circle cx="600" cy="420" r="230" fill="url(#umber)"/><circle cx="600" cy="420" r="205" fill="url(#cream)"/>{marks}
<line x1="600" y1="420" x2="600" y2="300" stroke="{UMBER}" stroke-width="16" stroke-linecap="round" style="transform-origin:600px 420px;animation:spin 3s linear infinite"/>
<line x1="600" y1="420" x2="600" y2="250" stroke="{OX}" stroke-width="8" stroke-linecap="round" style="transform-origin:600px 420px;animation:spin 1.5s linear infinite"/>
<circle cx="600" cy="420" r="16" fill="url(#amber)"/><rect x="580" y="160" width="40" height="40" rx="8" fill="url(#amber)"/></g>"""


@scene("stairs-sunrise", glow=(860, 260, 300), tags="self improvement growth progress steps rise better every day")
def stairs_sunrise(v=0):
    steps = "".join(f'<rect x="{200 + i*110}" y="{640 - i*70}" width="{1000 - (200 + i*110)}" height="{70 + i*70}" fill="url(#umber)" opacity="{0.6 + i*0.06:.2f}"/>' for i in range(6))
    body = f"""<circle cx="880" cy="270" r="110" fill="url(#amber)" class="pulse"/><circle cx="880" cy="270" r="80" fill="#fff3d6" opacity="0.8"/>
{steps}<g style="animation:climb 3s ease-in-out infinite">{person(260, 640, 160, "url(#ox)")}</g>
<style>@keyframes climb{{0%{{transform:translate(0,0)}}100%{{transform:translate(330px,-210px)}}}}</style>"""
    return mirror(v, body)


@scene("crown", glow=(600, 380, 320), tags="kings rulers history power leadership empire")
def crown(v=0):
    return f"""{floor(600, 690, 300, 26)}<g filter="url(#shadow)"><rect x="380" y="620" width="440" height="60" rx="16" fill="url(#ox)"/>
<g class="bob"><path d="M400 560 l-20 -220 l120 110 l100 -170 l100 170 l120 -110 l-20 220z" fill="url(#amber)"/>
<rect x="400" y="540" width="400" height="44" rx="10" fill="#d98d2b"/>
{''.join(f'<circle cx="{x}" cy="562" r="13" fill="{c}"/>' for x, c in [(470, OX), (600, "#3a6a8a"), (730, OX)])}
{''.join(f'<circle class="blink" cx="{x}" cy="{y}" r="16" fill="#fff3d6" style="animation-delay:{-d}s"/>' for x, y, d in [(380, 330, 0), (600, 170, .5), (820, 330, 1)])}</g></g>"""


@scene("scroll-quill", glow=(600, 400, 320), tags="history writing letters documents records past authors")
def scroll_quill(v=0):
    lines = "".join(f'<line x1="440" y1="{360 + i*40}" x2="{760 - (i % 3)*40}" y2="{360 + i*40}" stroke="{UMBER}" stroke-width="6" stroke-dasharray="320" style="animation:write 3s ease-out {-i*0.2:.1f}s infinite"/>' for i in range(6))
    body = f"""{floor(600, 700, 360, 28)}<g filter="url(#shadow)"><rect x="400" y="300" width="400" height="320" fill="url(#cream)"/>
<rect x="380" y="280" width="440" height="40" rx="20" fill="#d9ccb8"/><rect x="380" y="600" width="440" height="40" rx="20" fill="#d9ccb8"/>{lines}
<g style="animation:quill 3s ease-in-out infinite"><path d="M780 560 q120 -200 200 -330 q-40 170 -190 340z" fill="url(#cream)" stroke="{STONE}" stroke-width="3"/><line x1="780" y1="560" x2="760" y2="600" stroke="{UMBER}" stroke-width="5"/></g></g>
<style>@keyframes write{{0%{{stroke-dashoffset:320}}60%,100%{{stroke-dashoffset:0}}}}@keyframes quill{{0%,100%{{transform:translate(0,0)}}50%{{transform:translate(-40px,10px)}}}}</style>"""
    return mirror(v, body)


@scene("sprout-hands", glow=(600, 400, 300), tags="care growth nurture hope gentle beginnings support")
def sprout_hands(v=0):
    return f"""{floor(600, 700, 300, 26)}<g filter="url(#shadow)"><path d="M380 520 q40 140 220 150 q180 -10 220 -150 q-60 30 -100 30 q-60 0 -120 -40 q-60 40 -120 40 q-40 0 -100 -30z" fill="url(#umber)"/>
<ellipse cx="600" cy="540" rx="150" ry="36" fill="#3a2a1a"/></g>
<g style="transform-origin:600px 540px;animation:grow 3s ease-out infinite"><path d="M600 540 v-140" stroke="#6b8f4a" stroke-width="10"/>
<path d="M600 440 q-80 -10 -100 -80 q80 0 100 80z" fill="#7da35a"/><path d="M600 420 q70 -40 110 -100 q-90 10 -110 100z" fill="#8fb866"/></g>"""


@scene("mirror-self", glow=(600, 360, 320), tags="self awareness reflection identity honesty look within")
def mirror_self(v=0):
    body = f"""{floor(600, 700, 460, 30)}<g filter="url(#shadow)"><ellipse cx="760" cy="420" rx="170" ry="250" fill="url(#umber)"/>
<ellipse cx="760" cy="420" rx="145" ry="225" fill="#2a2430"/><g opacity="0.55">{person(760, 620, 300, "url(#amber)")}</g>
<rect x="745" y="660" width="30" height="40" fill="#4a3525"/>{person(400, 690, 360, "url(#ox)")}</g>
<rect x="640" y="220" width="30" height="400" fill="#fff" opacity="0.08" transform="skewX(-12)" style="animation:shimmer 3s ease-in-out infinite"/>
<style>@keyframes shimmer{{0%,100%{{opacity:.04}}50%{{opacity:.16}}}}</style>"""
    return mirror(v, body)


@scene("breathe-circle", glow=(600, 400, 360), tags="breathing mindfulness meditation calm anxiety present moment")
def breathe_circle(v=0):
    return f"""<circle cx="600" cy="400" r="260" fill="none" stroke="{AMBER}" stroke-width="3" opacity="0.25"/>
<circle cx="600" cy="400" r="200" fill="url(#glow)" style="transform-origin:600px 400px;animation:breathe 6s ease-in-out infinite"/>
<circle cx="600" cy="400" r="150" fill="none" stroke="url(#amber)" stroke-width="10" style="transform-origin:600px 400px;animation:breathe 6s ease-in-out infinite"/>
<circle cx="600" cy="400" r="80" fill="url(#amber)" opacity="0.6" style="transform-origin:600px 400px;animation:breathe 6s ease-in-out -.5s infinite"/>
<style>@keyframes breathe{{0%,100%{{transform:scale(.7)}}50%{{transform:scale(1.15)}}}}</style>"""


@scene("dumbbell", tags="exercise strength fitness health body training")
def dumbbell(v=0):
    return f"""{floor(600, 700, 380, 30)}<g style="animation:lift 3s ease-in-out infinite" filter="url(#shadow)">
<rect x="380" y="430" width="440" height="34" rx="12" fill="{STONE}"/>
<rect x="330" y="360" width="60" height="174" rx="14" fill="url(#umber)"/><rect x="280" y="380" width="50" height="134" rx="12" fill="url(#ox)"/>
<rect x="810" y="360" width="60" height="174" rx="14" fill="url(#umber)"/><rect x="870" y="380" width="50" height="134" rx="12" fill="url(#ox)"/></g>
<style>@keyframes lift{{0%,100%{{transform:translateY(120px)}}50%{{transform:translateY(-60px)}}}}</style>"""


@scene("heartbeat", glow=(600, 400, 340), tags="health heart body medicine wellbeing vital signs")
def heartbeat(v=0):
    return f"""<rect x="200" y="220" width="800" height="360" rx="30" fill="#1a1410" stroke="url(#umber)" stroke-width="16"/>
{''.join(f'<line x1="{200 + i*80}" y1="230" x2="{200 + i*80}" y2="570" stroke="{UMBER}" stroke-width="2" opacity="0.4"/>' for i in range(1, 10))}
<path d="M220 420 h180 l30 -40 l30 40 h40 l30 -150 l40 280 l30 -130 h60 l20 -30 l20 30 h270" fill="none" stroke="url(#amber)" stroke-width="8" stroke-linejoin="round" stroke-dasharray="1400" style="animation:ecg 3s linear infinite"/>
<path d="M880 300 q-20 -20 -35 -5 q-10 15 35 40 q45 -25 35 -40 q-15 -15 -35 5z" fill="url(#ox)" class="pulse"/>
<style>@keyframes ecg{{0%{{stroke-dashoffset:1400}}70%,100%{{stroke-dashoffset:0}}}}</style>"""
