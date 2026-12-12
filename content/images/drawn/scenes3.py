"""The drawn scene kit, wave 3: leadership, resilience, science, AI, justice,
creativity, faith, love, grief, manners, study and everyday health."""
from kit_base import coin, floor, person, AMBER, CREAM, OX, STONE, UMBER
from scenes import scene, mirror
from scenes2 import flame


@scene("summit-flag", glow=(760, 240, 320), tags="leadership achievement goals summit vision lead the way")
def summit_flag(v=0):
    body = f"""<path d="M0 800 L420 420 L560 520 L760 300 L1200 800z" fill="url(#umber)"/><path d="M760 300 l-60 70 l40 -10 l20 30 l30 -40 l40 20z" fill="{CREAM}" opacity="0.8"/>
<line x1="760" y1="300" x2="760" y2="140" stroke="{STONE}" stroke-width="8"/>
<path d="M764 145 q60 -20 120 0 q-60 20 -120 40z" fill="url(#ox)" style="transform-origin:764px 165px;animation:wave 1.5s ease-in-out infinite"/>
<g>{person(690, 330, 120, "url(#amber)")}</g>
<style>@keyframes wave{{0%,100%{{transform:skewY(0) scaleX(1)}}50%{{transform:skewY(6deg) scaleX(.9)}}}}</style>"""
    return mirror(v, body)


@scene("team-rope", tags="teamwork together cooperation team pull same direction")
def team_rope(v=0):
    people = "".join(f'<g style="animation:pull 1.5s ease-in-out {-i*0.1:.1f}s infinite">{person(360 + i*150, 690, 260, f)}</g>'
                     for i, f in enumerate(("url(#umber)", "url(#ox)", "url(#amber)", "url(#stone)")))
    body = f"""{floor(600, 700, 520, 30)}<line x1="200" y1="560" x2="1100" y2="540" stroke="#c9a46a" stroke-width="12"/>{people}
<style>@keyframes pull{{0%,100%{{transform:translateX(0) rotate(0)}}50%{{transform:translateX(-14px) rotate(-4deg)}}}}</style>"""
    return mirror(v, body)


@scene("chess-king", glow=(600, 360, 320), tags="strategy planning think ahead competition decisions moves")
def chess_king(v=0):
    sq = "".join(f'<rect x="{300 + c*100}" y="{560 + r*40}" width="100" height="40" fill="{"#4a3525" if (r + c) % 2 else "#a39380"}" opacity="0.8"/>' for r in range(3) for c in range(6))
    return f"""{sq}<g filter="url(#shadow)"><g class="bob"><path d="M540 590 h120 l-20 -50 q-10 -60 0 -140 h-80 q10 80 0 140z" fill="url(#cream)"/>
<ellipse cx="600" cy="400" rx="60" ry="22" fill="url(#cream)"/><rect x="590" y="300" width="20" height="80" fill="url(#amber)"/><rect x="565" y="320" width="70" height="20" fill="url(#amber)"/></g>
<path d="M790 590 h90 l-14 -40 q-10 -40 0 -80 h-60 q10 40 0 80z" fill="#2a241e"/><circle cx="835" cy="450" r="30" fill="#2a241e"/></g>"""


@scene("anchor", tags="steady stability calm resilience grounded values")
def anchor(v=0):
    return f"""<path d="M0 260 Q 300 230 600 260 T 1200 260 V800 H0z" fill="#1c2226" opacity="0.6"/>
<g style="transform-origin:600px 220px;animation:sway 3s ease-in-out infinite" filter="url(#shadow)"><line x1="600" y1="0" x2="600" y2="300" stroke="{STONE}" stroke-width="6" stroke-dasharray="14 8"/>
<circle cx="600" cy="320" r="26" fill="none" stroke="url(#amber)" stroke-width="12"/><rect x="590" y="340" width="20" height="300" fill="url(#amber)"/>
<rect x="520" y="380" width="160" height="18" rx="8" fill="url(#amber)"/><path d="M460 540 q20 120 140 120 q120 0 140 -120 l30 10 l-20 -60 l-50 40 l30 0 q-20 90 -130 100 q-110 -10 -130 -100 l30 0 l-50 -40 l-20 60z" fill="url(#amber)"/></g>"""


@scene("oak-wind", glow=(600, 320, 340), tags="resilience bend not break storms strength endure adversity")
def oak_wind(v=0):
    gusts = "".join(f'<path d="M{100 + i*60} {200 + i*90} q80 -20 160 0" stroke="{CREAM}" stroke-width="5" fill="none" opacity="0.4" stroke-linecap="round" style="animation:gust 1.5s linear {-i*0.4:.1f}s infinite"/>' for i in range(4))
    body = f"""{floor(640, 700, 400, 30)}{gusts}<g filter="url(#shadow)"><path d="M620 700 q-10 -200 20 -330 h40 q20 150 10 330z" fill="url(#umber)"/>
<g style="transform-origin:650px 420px;animation:bend 3s ease-in-out infinite"><circle cx="680" cy="300" r="150" fill="#5a3a1e"/><circle cx="560" cy="330" r="110" fill="#6e4524"/><circle cx="780" cy="350" r="100" fill="#4a3018"/></g></g>
<style>@keyframes bend{{0%,100%{{transform:rotate(2deg)}}50%{{transform:rotate(7deg)}}}}@keyframes gust{{0%{{transform:translateX(-100px);opacity:0}}30%{{opacity:.5}}100%{{transform:translateX(500px);opacity:0}}}}</style>"""
    return mirror(v, body)


@scene("rock-waves", glow=(600, 300, 320), tags="stoicism endurance steady control what you can calm under pressure")
def rock_waves(v=0):
    spray = "".join(f'<circle cx="{560 + i*20}" cy="470" r="{6 + i % 3*3}" fill="{CREAM}" opacity="0.7" style="animation:spray 1.5s ease-out {-i*0.15:.2f}s infinite"/>' for i in range(6))
    return f"""<path d="M0 600 Q 300 570 600 600 T 1200 600 V800 H0z" fill="#22292c"/>
<g filter="url(#shadow)"><path d="M440 620 q20 -190 120 -230 q100 -20 160 60 q60 90 40 170z" fill="url(#stone)"/></g>
<path d="M0 620 q150 -60 300 -20 q90 30 160 -20 v200 h-460z" fill="#3a5560" opacity="0.8" style="animation:surge 3s ease-in-out infinite"/>
<path d="M1200 620 q-150 -60 -300 -20 q-90 30 -140 -20 v200 h440z" fill="#3a5560" opacity="0.8" style="animation:surge 3s ease-in-out -1.5s infinite"/>{spray}
<style>@keyframes surge{{0%,100%{{transform:translateX(-40px)}}50%{{transform:translateX(20px)}}}}@keyframes spray{{0%{{transform:translate(0,0);opacity:.8}}100%{{transform:translate(30px,-140px);opacity:0}}}}</style>"""


@scene("rocket", glow=(600, 380, 320), tags="launch startup growth ambition start business take off")
def rocket(v=0):
    smoke = "".join(f'<circle cx="{600 + (i % 3 - 1)*30}" cy="640" r="{30 + i*6}" fill="{STONE}" opacity="0.35" style="animation:puff 1.5s ease-out {-i*0.25:.2f}s infinite"/>' for i in range(6))
    return f"""{smoke}<g style="animation:shake .25s linear infinite"><g filter="url(#shadow)">
<path d="M600 150 q90 90 80 300 h-160 q-10 -210 80 -300z" fill="url(#cream)"/><circle cx="600" cy="320" r="36" fill="#3a5560" stroke="url(#amber)" stroke-width="10"/>
<path d="M520 400 l-60 120 l70 -20z M680 400 l60 120 l-70 -20z" fill="url(#ox)"/><rect x="540" y="450" width="120" height="40" rx="8" fill="url(#umber)"/></g>
<path class="flick" d="M560 490 q40 160 40 160 q0 0 40 -160z" fill="url(#amber)"/></g>
<style>@keyframes shake{{0%,100%{{transform:translate(0,0)}}50%{{transform:translate(1px,-2px)}}}}@keyframes puff{{0%{{transform:translateY(0) scale(.5);opacity:.5}}100%{{transform:translateY(120px) scale(1.4);opacity:0}}}}</style>"""


@scene("robot-chip", glow=(600, 380, 340), tags="artificial intelligence AI machine learning computers technology future")
def robot_chip(v=0):
    pins = "".join(f'<rect x="{430 + i*50}" y="{y}" width="16" height="50" rx="4" fill="{STONE}"/>' for i in range(7) for y in (170, 580))
    pins += "".join(f'<rect x="{x}" y="{230 + i*50}" width="50" height="16" rx="4" fill="{STONE}"/>' for i in range(7) for x in (370, 780))
    trace = "".join(f'<path d="M{a} {b} h{c}" stroke="{AMBER}" stroke-width="4" stroke-dasharray="12 10" class="dash"/>' for a, b, c in [(500, 330, 200), (520, 400, 160), (500, 470, 200)])
    return f"""{floor(600, 690, 300, 26)}<g filter="url(#shadow)">{pins}<rect x="420" y="220" width="360" height="360" rx="30" fill="url(#umber)"/>
<rect x="470" y="270" width="260" height="260" rx="18" fill="#1a1410"/>{trace}
<circle cx="600" cy="400" r="40" fill="url(#amber)" class="pulse"/></g>"""


@scene("atom", glow=(600, 400, 340), tags="science physics atoms matter energy discovery")
def atom(v=0):
    orbit = lambda r, d: (f'<g transform="rotate({r} 600 400)"><ellipse cx="600" cy="400" rx="230" ry="80" fill="none" stroke="{CREAM}" stroke-width="5" opacity="0.6"/>'
                          f'<circle r="16" fill="url(#amber)"><animateMotion dur="1.5s" begin="{d}s" repeatCount="indefinite" path="M830 400 a230 80 0 1 1 -460 0 a230 80 0 1 1 460 0"/></circle></g>')
    return f"""{orbit(0, 0)}{orbit(60, -0.5)}{orbit(-60, -1)}<circle cx="600" cy="400" r="44" fill="url(#ox)" class="pulse"/><circle cx="590" cy="388" r="14" fill="#c0503f"/>"""


@scene("telescope-stars", glow=(820, 200, 260), tags="universe astronomy curiosity wonder space stars discovery")
def telescope_stars(v=0):
    stars = "".join(f'<circle class="blink" cx="{x}" cy="{y}" r="{r}" fill="{CREAM}" style="animation-delay:{-d}s"/>' for x, y, r, d in
                    [(700, 120, 4, 0), (820, 200, 6, .4), (960, 140, 3, .8), (1050, 260, 5, 1.1), (880, 320, 3, .2), (640, 260, 3, .6), (1120, 120, 4, 1.3)])
    body = f"""{stars}<path d="M1000 160 l-120 60" stroke="{AMBER}" stroke-width="3" stroke-dasharray="6 10" class="dash" opacity="0.6"/>
<path d="M0 700 q600 -80 1200 0 v100 h-1200z" fill="url(#umber)"/>
<g filter="url(#shadow)"><g transform="rotate(-28 520 440)"><rect x="380" y="400" width="300" height="70" rx="20" fill="url(#ox)"/><rect x="670" y="390" width="60" height="90" rx="12" fill="url(#amber)"/><rect x="330" y="415" width="60" height="40" rx="8" fill="url(#umber)"/></g>
<path d="M520 460 l-70 220 M520 460 l70 220 M520 460 v230" stroke="{STONE}" stroke-width="10"/></g>"""
    return mirror(v, body)


@scene("microscope", glow=(600, 360, 320), tags="research study evidence science biology look closely detail")
def microscope(v=0):
    body = f"""{floor(600, 690, 300, 26)}<g filter="url(#shadow)"><rect x="440" y="640" width="320" height="40" rx="12" fill="url(#umber)"/>
<path d="M660 640 q-20 -220 -120 -300" fill="none" stroke="url(#umber)" stroke-width="40"/>
<g transform="rotate(-30 560 300)"><rect x="520" y="180" width="80" height="220" rx="16" fill="url(#cream)"/><rect x="530" y="150" width="60" height="40" rx="8" fill="url(#amber)"/></g>
<rect x="470" y="500" width="200" height="20" rx="6" fill="{STONE}"/></g>
<circle cx="560" cy="490" r="18" fill="{AMBER}" class="blink"/>
<g opacity="0.85"><circle cx="890" cy="300" r="110" fill="#1a1a14" stroke="url(#amber)" stroke-width="8"/>
{''.join(f'<circle cx="{x}" cy="{y}" r="{r}" fill="#7da35a" opacity="0.8" style="animation:bob 3s ease-in-out {-d}s infinite"/>' for x, y, r, d in [(860, 280, 18, 0), (920, 320, 14, 1), (900, 250, 10, 2), (850, 340, 12, .5)])}</g>"""
    return mirror(v, body)


@scene("dna", glow=(600, 400, 300), tags="genes biology health inheritance body science life")
def dna(v=0):
    rungs = []
    import math
    for i in range(14):
        y = 140 + i * 38
        ph = i * 0.55
        x1, x2 = 600 + 120 * math.sin(ph), 600 - 120 * math.sin(ph)
        rungs.append(f'<line x1="{x1:.0f}" y1="{y}" x2="{x2:.0f}" y2="{y}" stroke="{STONE}" stroke-width="6"/>'
                     f'<circle cx="{x1:.0f}" cy="{y}" r="13" fill="url(#amber)"/><circle cx="{x2:.0f}" cy="{y}" r="13" fill="url(#ox)"/>')
    return f"""<g style="transform-origin:600px 400px;animation:twist 3s ease-in-out infinite">{''.join(rungs)}</g>
<style>@keyframes twist{{0%,100%{{transform:scaleX(1)}}50%{{transform:scaleX(-1)}}}}</style>"""


@scene("gavel-scales", tags="justice law crime courts fairness society rules")
def gavel_scales(v=0):
    body = f"""{floor(600, 700, 420, 30)}<g filter="url(#shadow)"><rect x="300" y="640" width="280" height="40" rx="10" fill="url(#umber)"/>
<g style="transform-origin:600px 560px;animation:strike 1.5s ease-in infinite"><rect x="560" y="400" width="24" height="200" rx="8" fill="url(#umber)" transform="rotate(-50 570 500)"/>
<rect x="380" y="430" width="170" height="80" rx="20" fill="url(#ox)" transform="rotate(-50 470 470)"/></g>
<line x1="860" y1="260" x2="860" y2="660" stroke="{AMBER}" stroke-width="12"/><rect x="800" y="650" width="120" height="20" rx="6" fill="url(#amber)"/>
<g style="transform-origin:860px 270px;animation:sway 3s ease-in-out infinite"><line x1="740" y1="280" x2="980" y2="280" stroke="{AMBER}" stroke-width="10"/>
<path d="M700 380 q40 40 80 0z M940 380 q40 40 80 0z" fill="url(#amber)"/><path d="M740 280 l-40 100 M740 280 l40 100 M980 280 l-40 100 M980 280 l40 100" stroke="{STONE}" stroke-width="3"/></g></g>
<style>@keyframes strike{{0%,60%,100%{{transform:rotate(0)}}75%{{transform:rotate(-22deg)}}}}</style>"""
    return mirror(v, body)


@scene("lock-key", glow=(600, 380, 320), tags="solution unlock secret security crime answer access")
def lock_key(v=0):
    return f"""{floor(600, 690, 280, 26)}<g filter="url(#shadow)"><path d="M500 360 v-80 q0 -100 100 -100 q100 0 100 100 v80" fill="none" stroke="{STONE}" stroke-width="34" style="animation:unlock 3s ease-in-out infinite"/>
<rect x="440" y="350" width="320" height="300" rx="30" fill="url(#amber)"/><circle cx="600" cy="470" r="28" fill="#2a1a0c"/><rect x="588" y="480" width="24" height="80" rx="8" fill="#2a1a0c"/></g>
<g style="animation:keyin 3s ease-in-out infinite"><circle cx="880" cy="500" r="50" fill="none" stroke="url(#cream)" stroke-width="20"/><rect x="680" y="490" width="160" height="20" fill="url(#cream)"/><rect x="700" y="510" width="16" height="30" fill="url(#cream)"/></g>
<style>@keyframes unlock{{0%,50%{{transform:translateY(0)}}70%,90%{{transform:translateY(-40px)}}100%{{transform:translateY(0)}}}}@keyframes keyin{{0%{{transform:translateX(120px);opacity:0}}20%{{opacity:1}}45%,90%{{transform:translateX(0);opacity:1}}100%{{opacity:0}}}}</style>"""


@scene("palette-brush", glow=(600, 400, 340), tags="creativity art painting imagination make express")
def palette_brush(v=0):
    blobs = "".join(f'<circle cx="{x}" cy="{y}" r="34" fill="{c}" class="pulse" style="animation-delay:{-d}s"/>' for x, y, c, d in
                    [(470, 380, OX, 0), (560, 320, AMBER, .5), (680, 320, "#3a6a8a", 1), (760, 400, "#7da35a", 1.5), (720, 500, CREAM, 2)])
    body = f"""{floor(600, 700, 360, 28)}<g filter="url(#shadow)"><path d="M380 450 q0 -200 240 -200 q240 0 240 170 q0 120 -140 120 q-60 0 -60 60 q0 60 -80 60 q-200 0 -200 -210z" fill="url(#cream)"/>
<circle cx="520" cy="560" r="36" fill="#14100c"/>{blobs}</g>
<g style="transform-origin:880px 600px;animation:paint 3s ease-in-out infinite"><rect x="870" y="300" width="20" height="300" rx="8" fill="url(#umber)" transform="rotate(25 880 450)"/>
<path d="M915 290 q20 -60 0 -100 q-30 40 -20 100z" fill="url(#ox)" transform="rotate(25 880 450)"/></g>
<style>@keyframes paint{{0%,100%{{transform:rotate(0)}}50%{{transform:rotate(-10deg)}}}}</style>"""
    return mirror(v, body)


@scene("music-notes", glow=(600, 380, 340), tags="music creativity joy rhythm practice art expression")
def music_notes(v=0):
    notes = "".join(f'<g style="animation:floatn 3s ease-out {-i*0.75:.2f}s infinite"><ellipse cx="{x}" cy="420" rx="26" ry="20" fill="url(#amber)" transform="rotate(-20 {x} 420)"/><rect x="{x + 20}" y="320" width="7" height="100" fill="url(#amber)"/></g>' for i, x in enumerate((420, 560, 700, 840)))
    return f"""{''.join(f'<line x1="200" y1="{330 + i*30}" x2="1000" y2="{310 + i*30}" stroke="{STONE}" stroke-width="3" opacity="0.4"/>' for i in range(5))}{notes}
<style>@keyframes floatn{{0%{{transform:translateY(80px);opacity:0}}25%{{opacity:1}}100%{{transform:translate(40px,-160px);opacity:0}}}}</style>"""


@scene("dove", glow=(600, 320, 340), tags="peace faith hope spirit forgiveness freedom")
def dove(v=0):
    body = f"""<g style="animation:glide 3s ease-in-out infinite" filter="url(#shadow)"><path d="M440 420 q120 -40 240 0 q80 20 120 -10 q-20 60 -100 70 q-100 40 -260 -60z" fill="url(#cream)"/>
<path d="M560 400 q-60 -160 60 -220 q20 120 40 200z" fill="#f6eee1" style="transform-origin:600px 400px;animation:flap .75s ease-in-out infinite"/>
<circle cx="770" cy="405" r="6" fill="#14100c"/><path d="M800 410 l40 6 l-40 8z" fill="url(#amber)"/>
<path d="M830 420 q30 20 60 10 M850 418 q10 20 30 24" stroke="#7da35a" stroke-width="5" fill="none"/></g>
<style>@keyframes glide{{0%,100%{{transform:translateY(0)}}50%{{transform:translateY(-24px)}}}}@keyframes flap{{0%,100%{{transform:scaleY(1)}}50%{{transform:scaleY(-.4)}}}}</style>"""
    return mirror(v, body)


@scene("open-book-rays", glow=(600, 360, 360), tags="faith scripture wisdom teachings holy book truth")
def open_book_rays(v=0):
    rays = "".join(f'<rect x="596" y="120" width="8" height="200" rx="4" fill="{AMBER}" opacity="0.35" transform="rotate({a} 600 420)" class="pulse" style="animation-delay:{-i*0.3:.1f}s"/>' for i, a in enumerate(range(-60, 61, 20)))
    return f"""{rays}{floor(600, 690, 340, 28)}<g filter="url(#shadow)"><path d="M300 640 q150 -60 300 0 v-220 q-150 -60 -300 0z" fill="url(#cream)"/><path d="M900 640 q-150 -60 -300 0 v-220 q150 -60 300 0z" fill="#e5d7c2"/>
{''.join(f'<line x1="340" y1="{470 + i*26}" x2="560" y2="{466 + i*26}" stroke="{STONE}" stroke-width="4" opacity="0.5"/><line x1="640" y1="{466 + i*26}" x2="860" y2="{470 + i*26}" stroke="{STONE}" stroke-width="4" opacity="0.5"/>' for i in range(5))}
<rect x="594" y="420" width="12" height="230" fill="url(#ox)"/></g>"""


@scene("rings-pair", glow=(600, 400, 320), tags="marriage commitment love partnership wedding together")
def rings_pair(v=0):
    return f"""{floor(600, 680, 280, 26)}<g filter="url(#shadow)" class="bob"><circle cx="530" cy="430" r="110" fill="none" stroke="url(#amber)" stroke-width="30"/>
<circle cx="670" cy="430" r="110" fill="none" stroke="#d9ccb8" stroke-width="30"/><path d="M530 320 a110 110 0 0 1 104 74" fill="none" stroke="url(#amber)" stroke-width="30"/>
<path d="M670 290 l-26 30 l26 30 l26 -30z" fill="#e8f2f6" class="blink"/></g>"""


@scene("two-candles", glow=(600, 380, 340), tags="romance dating love closeness date night connection")
def two_candles(v=0):
    return f"""{floor(600, 690, 360, 28)}<g filter="url(#shadow)"><rect x="440" y="420" width="80" height="240" rx="12" fill="url(#cream)"/><rect x="680" y="380" width="80" height="280" rx="12" fill="url(#cream)"/>
<ellipse cx="600" cy="660" rx="240" ry="24" fill="url(#umber)"/></g>{flame(480, 420, 0.9)}{flame(720, 380, 0.9)}
<path d="M600 330 q-30 -30 -52 -8 q-15 22 52 60 q67 -38 52 -60 q-22 -22 -52 8z" fill="url(#ox)" class="pulse"/>"""


@scene("feather-fall", glow=(600, 300, 340), tags="grief loss letting go gentle memory sorrow softness")
def feather_fall(v=0):
    return f"""{floor(600, 700, 300, 26)}<g style="animation:drift2 6s ease-in-out infinite"><g transform="rotate(30 600 300)">
<path d="M600 180 q70 80 30 240 q-10 20 -30 20 q-20 0 -30 -20 q-40 -160 30 -240z" fill="url(#cream)" opacity="0.9"/><line x1="600" y1="200" x2="600" y2="490" stroke="{STONE}" stroke-width="4"/></g></g>
<style>@keyframes drift2{{0%{{transform:translate(-120px,-60px) rotate(-10deg)}}50%{{transform:translate(120px,80px) rotate(14deg)}}100%{{transform:translate(-120px,-60px) rotate(-10deg)}}}}</style>"""


@scene("memorial-candles", glow=(600, 420, 360), tags="grief remembrance mourning loss honour memory")
def memorial_candles(v=0):
    cs = [(420, 120), (520, 170), (620, 140), (720, 190), (800, 110)]
    return f"""{floor(600, 690, 420, 30)}<g filter="url(#shadow)">{''.join(f'<rect x="{x-26}" y="{660-h}" width="52" height="{h}" rx="8" fill="url(#cream)"/>' for x, h in cs)}</g>
{''.join(flame(x, 660 - h, 0.6) for x, h in cs)}"""


@scene("handshake", tags="agreement trust business etiquette respect deal meeting partnership")
def handshake(v=0):
    body = f"""<g style="animation:shakeh 1.5s ease-in-out infinite" filter="url(#shadow)">
<path d="M120 380 h300 q40 0 70 30 l60 50 q20 30 -10 50 q-30 20 -60 -10 l-30 -20 v20 h-330z" fill="url(#umber)"/>
<path d="M1080 380 h-300 q-50 0 -90 30 l-140 90 q-20 20 0 40 q30 20 60 0 l80 -40 h40 v20 h350z" fill="url(#ox)"/>
<path d="M500 460 q30 20 60 10 M520 490 q30 20 60 10" stroke="#3a2418" stroke-width="5" fill="none"/>
<rect x="80" y="370" width="60" height="160" rx="10" fill="url(#cream)"/><rect x="1060" y="370" width="60" height="160" rx="10" fill="url(#cream)"/></g>
<style>@keyframes shakeh{{0%,100%{{transform:translateY(0)}}50%{{transform:translateY(16px)}}}}</style>"""
    return mirror(v, body)


@scene("table-setting", glow=(600, 400, 340), tags="etiquette manners dining hosting courtesy table")
def table_setting(v=0):
    return f"""<ellipse cx="600" cy="560" rx="520" ry="150" fill="url(#umber)"/>
<g filter="url(#shadow)"><ellipse cx="600" cy="540" rx="160" ry="60" fill="url(#cream)"/><ellipse cx="600" cy="540" rx="110" ry="40" fill="#e5d7c2"/>
<rect x="390" y="470" width="12" height="150" rx="6" fill="{STONE}"/><path d="M380 470 v40 M396 470 v40 M412 470 v40" stroke="{STONE}" stroke-width="5"/>
<rect x="800" y="470" width="14" height="150" rx="6" fill="{STONE}"/><path d="M800 470 q30 20 14 70" fill="{STONE}"/>
<path d="M860 360 h60 l-10 80 q-20 20 -40 0z" fill="#e8f2f6" opacity="0.5"/><rect x="886" y="440" width="8" height="60" fill="#e8f2f6" opacity="0.5"/></g>
{flame(600, 330, 0.7)}<rect x="588" y="330" width="24" height="90" rx="6" fill="url(#cream)"/>"""


@scene("graduation-cap", glow=(600, 380, 340), tags="education school degree study exams achievement graduate")
def graduation_cap(v=0):
    return f"""{floor(600, 690, 300, 26)}<g style="animation:toss 3s ease-in-out infinite" filter="url(#shadow)">
<path d="M360 380 l240 -110 l240 110 l-240 110z" fill="#2a241e"/><path d="M460 430 v100 q140 70 280 0 v-100 l-140 60z" fill="#1c1814"/>
<path d="M600 380 l170 30 v120" stroke="url(#amber)" stroke-width="6" fill="none"/><path d="M760 530 l20 0 l-6 60 h-8z" fill="url(#amber)"/></g>
<style>@keyframes toss{{0%,100%{{transform:translateY(0) rotate(0)}}50%{{transform:translateY(-70px) rotate(-8deg)}}}}</style>"""


@scene("flashcards", tags="study smarter memory recall revision practice testing flashcards")
def flashcards(v=0):
    body = f"""{floor(600, 700, 380, 28)}<g filter="url(#shadow)">{''.join(f'<rect x="{380 + i*30}" y="{300 + i*24}" width="360" height="230" rx="16" fill="{"url(#cream)" if i == 3 else "#d9ccb8"}" transform="rotate({-6 + i*3} 560 420)"/>' for i in range(4))}
<g style="transform-origin:650px 500px;animation:flipc 3s ease-in-out infinite"><rect x="470" y="380" width="360" height="230" rx="16" fill="url(#amber)"/>
<text x="650" y="525" text-anchor="middle" font-family="Georgia" font-size="110" fill="#2a1a0c">?</text></g></g>
<style>@keyframes flipc{{0%,40%{{transform:scaleX(1)}}50%{{transform:scaleX(0)}}60%,100%{{transform:scaleX(1)}}}}</style>"""
    return body  # has lettering, so never mirrored


@scene("books-stack", glow=(600, 360, 320), tags="reading books learning knowledge library authors wisdom")
def books_stack(v=0):
    cols = ["url(#ox)", "url(#amber)", "url(#umber)", "url(#stone)", "#3a5560"]
    stack = "".join(f'<rect x="{430 + (i % 2)*20 - i*4}" y="{620 - i*60}" width="{340 - i*10}" height="56" rx="8" fill="{c}"/><rect x="{450 + (i % 2)*20 - i*4}" y="{636 - i*60}" width="60" height="8" fill="{CREAM}" opacity="0.6"/>' for i, c in enumerate(cols))
    return f"""{floor(600, 690, 320, 26)}<g filter="url(#shadow)">{stack}</g>
<g style="animation:bob 3s ease-in-out infinite"><path d="M520 300 q80 -40 160 0 v-80 q-80 -40 -160 0z" fill="url(#cream)" style="transform-origin:600px 260px;animation:flap 1.5s ease-in-out infinite"/></g>
<style>@keyframes flap{{0%,100%{{transform:scaleY(1)}}50%{{transform:scaleY(.6)}}}}</style>"""


@scene("checkbox-notebook", tags="habits routine tracking daily practice consistency progress")
def checkbox_notebook(v=0):
    rows = "".join(f'<rect x="450" y="{300 + i*70}" width="40" height="40" rx="8" fill="none" stroke="{UMBER}" stroke-width="5"/><line x1="510" y1="{320 + i*70}" x2="{720 - (i % 2)*60}" y2="{320 + i*70}" stroke="{STONE}" stroke-width="6" opacity="0.6"/>'
                   f'<path d="M456 {318 + i*70} l12 14 l22 -26" stroke="{OX}" stroke-width="8" fill="none" stroke-linecap="round" stroke-dasharray="60" style="animation:tick 3s ease-out {-2.4 + i*0.6:.1f}s infinite"/>' for i in range(5))
    body = f"""{floor(600, 700, 340, 28)}<g filter="url(#shadow)"><rect x="400" y="230" width="400" height="460" rx="16" fill="url(#cream)"/>
{''.join(f'<circle cx="400" cy="{270 + i*60}" r="10" fill="{STONE}"/>' for i in range(7))}{rows}</g>
<style>@keyframes tick{{0%{{stroke-dashoffset:60}}30%,100%{{stroke-dashoffset:0}}}}</style>"""
    return mirror(v, body)


@scene("sleep-moon", glow=(700, 260, 300), tags="sleep rest recovery night health energy")
def sleep_moon(v=0):
    zs = "".join(f'<text x="{640 + i*40}" y="{380 - i*50}" font-family="Georgia" font-size="{40 + i*14}" fill="{CREAM}" style="animation:rise 3s ease-out {-i:.0f}s infinite">z</text>' for i in range(3))
    body = f"""<circle cx="820" cy="220" r="90" fill="url(#cream)"/><circle cx="860" cy="200" r="84" fill="#1c1814"/>
{floor(600, 700, 460, 30)}<g filter="url(#shadow)"><rect x="280" y="520" width="640" height="120" rx="20" fill="url(#umber)"/><rect x="250" y="440" width="40" height="240" rx="10" fill="#4a3525"/>
<rect x="300" y="470" width="160" height="60" rx="26" fill="url(#cream)"/><path d="M420 520 q240 -40 480 0 v60 h-480z" fill="url(#ox)" style="animation:breath 3s ease-in-out infinite;transform-box:fill-box;transform-origin:50% 100%"/></g>{zs}
<style>@keyframes breath{{0%,100%{{transform:scaleY(1)}}50%{{transform:scaleY(1.08)}}}}</style>"""
    return body  # has lettering, so never mirrored


@scene("apple-water", glow=(600, 400, 320), tags="nutrition food eating healthy diet water")
def apple_water(v=0):
    return f"""{floor(600, 690, 360, 28)}<g filter="url(#shadow)"><path d="M500 360 q-140 -20 -140 130 q0 150 140 170 q40 -10 60 0 q130 -20 140 -170 q0 -150 -140 -130 q-30 10 -60 0z" fill="url(#ox)"/>
<path d="M530 360 q0 -60 30 -80" stroke="#4a3525" stroke-width="10" fill="none"/><path d="M560 300 q50 -40 90 -10 q-50 30 -90 10z" fill="#7da35a" class="sway"/>
<ellipse cx="460" cy="430" rx="24" ry="40" fill="#fff" opacity="0.2"/>
<path d="M740 300 h130 l-14 370 h-102z" fill="#e8f2f6" opacity="0.25" stroke="#e8f2f6" stroke-opacity="0.5" stroke-width="4"/>
<path d="M752 420 h106 l-10 250 h-86z" fill="#6aa0b8" opacity="0.55" style="animation:bob 3s ease-in-out infinite"/></g>"""


@scene("runner", glow=(600, 380, 340), tags="exercise running movement fitness energy health activity")
def runner(v=0):
    body = f"""{''.join(f'<line x1="{200 + i*90}" y1="{330 + (i*53) % 200}" x2="{280 + i*90}" y2="{330 + (i*53) % 200}" stroke="{CREAM}" stroke-width="4" opacity="0.3" stroke-linecap="round" style="animation:drift 1.5s linear {-i*0.2:.1f}s infinite"/>' for i in range(6))}
<path d="M0 640 h1200" stroke="{UMBER}" stroke-width="6"/>
<g style="animation:bob .75s ease-in-out infinite" filter="url(#shadow)"><circle cx="640" cy="260" r="40" fill="url(#ox)"/>
<path d="M620 300 l-40 160" stroke="url(#ox)" stroke-width="44" stroke-linecap="round"/>
<g style="transform-origin:600px 330px;animation:armr .75s ease-in-out infinite"><path d="M610 330 l70 50 l40 -40" stroke="#8f3428" stroke-width="22" fill="none" stroke-linecap="round"/></g>
<g style="transform-origin:580px 460px;animation:legr .75s ease-in-out infinite"><path d="M580 460 l80 70 l-10 90" stroke="#7d2c22" stroke-width="28" fill="none" stroke-linecap="round"/></g>
<g style="transform-origin:580px 460px;animation:legl .75s ease-in-out infinite"><path d="M580 460 l-70 60 l-60 -10" stroke="#8f3428" stroke-width="28" fill="none" stroke-linecap="round"/></g></g>
<style>@keyframes legr{{0%,100%{{transform:rotate(-20deg)}}50%{{transform:rotate(20deg)}}}}@keyframes legl{{0%,100%{{transform:rotate(20deg)}}50%{{transform:rotate(-20deg)}}}}@keyframes armr{{0%,100%{{transform:rotate(15deg)}}50%{{transform:rotate(-25deg)}}}}</style>"""
    return mirror(v, body)


@scene("masks", glow=(600, 380, 330), tags="emotions feelings mood emotional intelligence empathy hide show")
def masks(v=0):
    return f"""{floor(600, 690, 320, 26)}<g filter="url(#shadow)"><g style="transform-origin:500px 420px;animation:sway 3s ease-in-out infinite">
<path d="M380 300 q120 -40 240 0 q10 180 -120 240 q-130 -60 -120 -240z" fill="url(#amber)"/><path d="M430 360 q20 -16 40 0 M530 360 q20 -16 40 0" stroke="#2a1a0c" stroke-width="10" fill="none" stroke-linecap="round"/>
<path d="M440 440 q60 50 120 0" stroke="#2a1a0c" stroke-width="10" fill="none" stroke-linecap="round"/></g>
<g style="transform-origin:720px 440px;animation:sway 3s ease-in-out -1.5s infinite"><path d="M600 340 q120 -40 240 0 q10 180 -120 240 q-130 -60 -120 -240z" fill="url(#stone)"/>
<path d="M650 410 q20 16 40 0 M750 410 q20 16 40 0" stroke="#2a1a0c" stroke-width="10" fill="none" stroke-linecap="round"/><path d="M660 510 q60 -40 120 0" stroke="#2a1a0c" stroke-width="10" fill="none" stroke-linecap="round"/>
<path d="M690 425 q-6 20 0 30 q6 -10 0 -30z" fill="#9fc4d6" style="animation:fall 3s ease-in infinite"/></g></g>"""


@scene("puzzle-pieces", glow=(600, 400, 320), tags="problem solving fit together understanding relationships connect")
def puzzle_pieces(v=0):
    piece = "M0 0 h70 q0 -40 30 -40 q30 0 30 40 h70 v70 q40 0 40 30 q0 30 -40 30 v70 h-200z"
    body = f"""{floor(600, 690, 320, 26)}<g filter="url(#shadow)"><path d="{piece}" transform="translate(380 330)" fill="url(#ox)"/>
<g style="animation:fitin 3s ease-in-out infinite"><path d="M0 0 h200 v200 h-200 v-70 q40 0 40 -30 q0 -30 -40 -30z" transform="translate(620 330)" fill="url(#amber)"/></g></g>
<style>@keyframes fitin{{0%,20%{{transform:translate(120px,-80px) rotate(8deg)}}60%,100%{{transform:translate(0,0)}}}}</style>"""
    return mirror(v, body)


@scene("maze", glow=(600, 400, 340), tags="problem solving find a way complexity confusion navigate path")
def maze(v=0):
    walls = "M340 180 h520 v440 h-520z M400 240 h340 M400 240 v320 h180 M640 300 v260 h160 M460 300 h120 v200 M800 240 v240 M520 560 v-60 M700 360 h40"
    return f"""<g filter="url(#shadow)"><path d="{walls}" fill="none" stroke="url(#umber)" stroke-width="22" stroke-linecap="round"/></g>
<path d="M370 600 v-370 h460 v270 h-90 v-140 h-120 v220" fill="none" stroke="{AMBER}" stroke-width="8" stroke-dasharray="1500" style="animation:solve 3s linear infinite" opacity="0.8"/>
<circle r="14" fill="url(#amber)"><animateMotion dur="3s" repeatCount="indefinite" path="M370 600 v-370 h460 v270 h-90 v-140 h-120 v220"/></circle>
<style>@keyframes solve{{0%{{stroke-dashoffset:1500}}100%{{stroke-dashoffset:0}}}}</style>"""


@scene("megaphone", tags="speaking public speaking voice marketing message persuasion influence")
def megaphone(v=0):
    waves = "".join(f'<path d="M{770 + i*50} {330 - i*20} q{40 + i*10} {90 + i*20} 0 {180 + i*40}" fill="none" stroke="url(#amber)" stroke-width="10" stroke-linecap="round" style="animation:blinkw 1.5s ease-out {-i*0.5:.1f}s infinite"/>' for i in range(3))
    body = f"""{floor(560, 690, 300, 26)}<g filter="url(#shadow)" style="transform-origin:500px 420px;animation:tilt 3s ease-in-out infinite"><path d="M400 380 l330 -120 v320 l-330 -120z" fill="url(#ox)"/>
<rect x="340" y="370" width="80" height="100" rx="14" fill="url(#umber)"/><path d="M430 460 l30 110 h50 l-30 -90z" fill="url(#umber)"/></g>{waves}
<style>@keyframes blinkw{{0%{{opacity:0;transform:translateX(-20px)}}30%{{opacity:1}}100%{{opacity:0;transform:translateX(40px)}}}}</style>"""
    return mirror(v, body)


@scene("sun-cloud", glow=(560, 320, 340), tags="mood emotions optimism hope after hard times outlook")
def sun_cloud(v=0):
    rays = "".join(f'<rect x="555" y="120" width="10" height="60" rx="5" fill="url(#amber)" transform="rotate({i*30} 560 320)"/>' for i in range(12))
    body = f"""<g style="transform-origin:560px 320px;animation:spin30 3s linear infinite">{rays}</g><circle cx="560" cy="320" r="110" fill="url(#amber)"/>
<g style="animation:drift3 6s ease-in-out infinite" filter="url(#shadow)"><path d="M520 520 q-10 -90 80 -100 q30 -80 120 -60 q80 20 80 100 q80 0 80 70 q0 60 -70 60 h-280 q-60 0 -60 -40 q0 -30 50 -30z" fill="url(#cream)"/></g>
<style>@keyframes spin30{{from{{transform:rotate(0)}}to{{transform:rotate(30deg)}}}}@keyframes drift3{{0%,100%{{transform:translateX(0)}}50%{{transform:translateX(120px)}}}}</style>"""
    return mirror(v, body)
