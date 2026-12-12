"""Listen video: a card read aloud over its picture (animated when it is a drawing), with its words
on screen phrase by phrase, ending on the Reborn closing frame while the same voice says
"Find more ideas like this on Reborn, at iamreborn.app" (audio/outro/<voice>.mp3).

Shared from the app and web as "Listen video" (GET /v1/cards/:id/listen -> listen/<card>.mp4).
Needs Pillow, ffmpeg with libass, and the Inter font (fonts-inter). Built by
.github/workflows/listen-videos.yml, which uploads straight to the media bucket.
"""
import io, json, os, subprocess, sys, tempfile, textwrap, urllib.request
from PIL import Image, ImageDraw, ImageFont, ImageSequence

HERE = os.path.dirname(os.path.abspath(__file__))
R = os.path.abspath(os.path.join(HERE, "..", ".."))
F = ImageFont.truetype(R + "/app/assets/fonts/Fraunces-SemiBold.ttf", 50)
I = lambda s, w="Regular": ImageFont.truetype(f"/usr/share/fonts/opentype/inter/Inter-{w}.otf", s)
END = os.path.join(HERE, "end-tall.png")
OUTRO_URL = "https://media.iamreborn.app/audio/outro/"
MEDIA = "https://media.iamreborn.app/"
W, H = 720, 1280
BG = (20, 15, 11)
PIC_Y = 570
SUB_Y = 940
import re
sys.path.insert(0, R + "/content/audio")
import render_audio as ra

def silences(mp3):
    err = subprocess.run(["ffmpeg","-hide_banner","-i",mp3,"-af","silencedetect=noise=-42dB:d=0.3","-f","null","-"],capture_output=True,text=True).stderr
    st = [float(x) for x in re.findall(r"silence_start: ([\d.]+)", err)]
    en = [float(x) for x in re.findall(r"silence_end: ([\d.]+)", err)]
    return list(zip(st, en))

def phrases(text):
    out = []
    for sent in re.split(r"(?<=[.!?;:])\s+", text.strip()):
        if len(sent) <= 72: out.append(sent); continue
        cur = ""
        for piece in re.split(r"(?<=,)\s+", sent):
            if cur and len(cur) + len(piece) > 72: out.append(cur); cur = piece
            else: cur = (cur + " " + piece).strip()
        while len(cur) > 90:
            cut = cur.rfind(" ", 0, 72); out.append(cur[:cut]); cur = cur[cut+1:]
        if cur: out.append(cur)
    return [p for p in out if p]

def ass_time(t):
    t = max(0, t); h = int(t // 3600); m = int(t % 3600 // 60); return f"{h}:{m:02d}:{t%60:05.2f}"

def narration_ass(parts, mp3, dur, path):
    sil = [s for s in silences(mp3) if s[0] > 0.2 and s[1] < dur - 0.1]
    k = len(parts) - 1
    cuts = sorted(sorted(sil, key=lambda s: s[1]-s[0], reverse=True)[:k])
    bounds, start = [], 0.0
    for i in range(len(parts)):
        end = cuts[i][0] if i < len(cuts) else dur
        bounds.append((start, end)); start = cuts[i][1] if i < len(cuts) else dur
    ev = []
    for i, (p, (a, b)) in enumerate(zip(parts, bounds)):
        if i == 0: continue  # the title is already on screen
        ph = phrases(p); tot = sum(len(x) for x in ph) or 1; t = a
        for x in ph:
            d = (b - a) * len(x) / tot
            ev.append((t, t + d, x)); t += d
    head = ("[Script Info]\nScriptType: v4.00+\nPlayResX: 720\nPlayResY: 1280\nWrapStyle: 0\n\n[V4+ Styles]\n"
            "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding\n"
            "Style: N,Inter SemiBold,36,&H33D8E8F2,&H33D8E8F2,&H00000000,&H99000000,0,0,0,0,100,100,0,0,1,0,2,5,60,60,0,1\n\n"
            "[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n")
    with open(path, "w") as f:
        f.write(head)
        for a, b, x in ev:
            f.write(f"Dialogue: 0,{ass_time(a)},{ass_time(b)},N,,0,0,0,,{{\\pos(360,{SUB_Y})\\fad(180,120)}}{x}\n")


def fetch(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 reborn-builder"}), timeout=60) as r:
        return r.read()

def frames_of(img_bytes):
    im = Image.open(io.BytesIO(img_bytes))
    fr = [f.convert("RGB") for f in ImageSequence.Iterator(im)] if getattr(im, "is_animated", False) else [im.convert("RGB")]
    return fr

def wrap(draw, text, font, width):
    words, lines, cur = text.split(), [], ""
    for w in words:
        t = (cur + " " + w).strip()
        if draw.textlength(t, font=font) <= width: cur = t
        else: lines.append(cur); cur = w
    lines.append(cur); return lines

def chrome(title, credit):
    base = Image.new("RGB", (W, H), BG)
    glow = Image.new("RGB", (W, H), (46, 31, 16)).resize((W, H))
    d = ImageDraw.Draw(base)
    # soft radial glow behind the picture
    for r in range(520, 0, -8):
        a = int(26 * (1 - r / 520))
        d.ellipse([W/2-r, PIC_Y-r*0.8, W/2+r, PIC_Y+r*0.8], fill=(20+a, 15+int(a*0.7), 11+int(a*0.3)))
    d.text((W/2, 150), "LISTEN  ·  REBORN", font=I(22, "SemiBold"), fill=(233, 162, 59), anchor="mm")
    lines = wrap(d, title, F, W - 100)[:3]
    y = 255 - (len(lines) - 1) * 31
    for ln in lines:
        d.text((W/2, y), ln, font=F, fill=(242, 232, 216), anchor="mm"); y += 62
    for i, ln in enumerate(wrap(d, credit, I(21), W - 120)[:2]):
        d.text((W/2, 1120 + i * 30), ln, font=I(21), fill=(170, 156, 136), anchor="mm")
    d.text((W/2, 1215), "iamreborn.app", font=I(26, "SemiBold"), fill=(233, 162, 59), anchor="mm")
    return base

def card_audio(cid, voice, tmp):
    a = fetch(MEDIA + f"audio/{cid}.mp3")
    p = os.path.join(tmp, "a.mp3")
    with open(p, "wb") as f: f.write(a)
    dur = float(subprocess.run(["ffprobe","-v","error","-show_entries","format=duration","-of","csv=p=0",p],capture_output=True,text=True).stdout)
    full = os.path.join(tmp, "full.m4a")
    o = os.path.join(tmp, "o.mp3")
    with open(o, "wb") as f: f.write(fetch(OUTRO_URL + f"{voice}.mp3"))
    subprocess.run(["ffmpeg","-v","error","-y","-i",p,"-i",o,"-filter_complex","[0:a][1:a]concat=n=2:v=0:a=1","-c:a","aac","-b:a","64k",full],check=True)
    return full, dur

def make(card, img_url, audio_voice, out):
    with tempfile.TemporaryDirectory() as tmp:
        fr = frames_of(fetch(img_url))
        base = chrome(card["title"], card["credit"])
        pw = 660; ph = round(pw * fr[0].height / fr[0].width)
        if ph > 440: ph = 440; pw = round(ph * fr[0].width / fr[0].height)
        mask = Image.new("L", (pw, ph), 0); ImageDraw.Draw(mask).rounded_rectangle([0,0,pw-1,ph-1], 28, fill=255)
        step = max(1, len(fr) // 36)
        fr = fr[::step]
        for i, f in enumerate(fr):
            b = base.copy(); b.paste(f.resize((pw, ph), Image.LANCZOS), ((W-pw)//2, PIC_Y - ph//2), mask)
            b.save(os.path.join(tmp, f"f{i:03d}.png"))
        audio, dur = card_audio(card["id"], audio_voice, tmp)
        n = len(fr)
        sub = os.path.join(tmp, "n.ass"); narration_ass(card["parts"], os.path.join(tmp, "a.mp3"), dur, sub)
        fc = (f"[0:v]loop=loop=-1:size={n}:start=0,setpts=N/12/TB,fps=12,format=yuv420p,subtitles={sub}:fontsdir=/usr/share/fonts/opentype/inter[a];"
              f"[1:v]loop=loop=-1:size=1:start=0,setpts=N/12/TB,format=yuva420p,fade=in:st={dur:.2f}:d=0.6:alpha=1[e];"
              f"[a][e]overlay=enable='gte(t,{dur:.2f})'[v]")
        subprocess.run(["ffmpeg","-v","error","-y","-framerate","12","-i",os.path.join(tmp,"f%03d.png"),
                        "-i",END,"-i",audio,"-filter_complex",fc,"-map","[v]","-map","2:a",
                        "-shortest","-r","12","-c:v","libx264","-preset","veryfast","-threads","2","-crf","30","-tune","stillimage" if n==1 else "animation",
                        "-movflags","+faststart","-c:a","copy",out],check=True)

def jobs():
    import glob
    imgs = json.load(open(R + "/content/images/manifest.json"))["cards"]
    auds = json.load(open(R + "/content/audio/out/manifest.json"))["cards"]
    out = []
    for p in sorted(glob.glob(R + "/content/library/*.json")):
        d = json.load(open(p)); s = d["source"]
        credit = f"From {s.get('title','')}" + (f", by {', '.join(s['authors'])}" if s.get('authors') and s['authors'] != ['Reborn'] else "")
        for c in d["cards"]:
            if c["id"] in imgs and c["id"] in auds:
                out.append({"id": c["id"], "title": c["title"], "credit": credit, "parts": ra.spoken_parts(c, s),
                            "img": imgs[c["id"]]["file"], "voice": auds[c["id"]]["voice"]})
    return out


def live(cid):
    try:
        req = urllib.request.Request(MEDIA + f"listen/{cid}.mp4", method="HEAD", headers={"User-Agent": "Mozilla/5.0 reborn-builder"})
        with urllib.request.urlopen(req, timeout=30) as r:
            return r.status == 200
    except Exception:
        return False


def one(j):
    out_dir = os.environ["LISTEN_OUT"]
    if live(j["id"]): return j["id"], "live"
    for attempt in range(3):
        try:
            make(j, MEDIA + j["img"], j["voice"], os.path.join(out_dir, j["id"] + ".mp4"))
            return j["id"], "made"
        except Exception as e:
            err = repr(e)
    return j["id"], "FAIL " + err


if __name__ == "__main__":
    # make.py <out-dir> [shard] [shards] [--only id,id]: writes <out-dir>/<card>.mp4 for each card
    # in this shard that media.iamreborn.app doesn't serve yet (listen/<card>.mp4).
    out_dir = sys.argv[1]; shard = int(sys.argv[2]) if len(sys.argv) > 2 else 0; shards = int(sys.argv[3]) if len(sys.argv) > 3 else 1
    only = set(sys.argv[sys.argv.index("--only") + 1].split(",")) if "--only" in sys.argv else None
    os.makedirs(out_dir, exist_ok=True); os.environ["LISTEN_OUT"] = out_dir
    todo = [j for i, j in enumerate(jobs()) if i % shards == shard and (only is None or j["id"] in only)]
    print(f"shard {shard}/{shards}: {len(todo)} cards", flush=True)
    from concurrent.futures import ProcessPoolExecutor

    with ProcessPoolExecutor(int(os.environ.get("JOBS", "3"))) as ex:
        for cid, st in ex.map(one, todo):
            print(st, cid, flush=True)
