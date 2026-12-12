"""Render drawn scenes: SVG -> 36 frames (Chromium) -> animated WebP + still.
python3 render.py sheet           -> contact sheet of every scene in the kit
python3 render.py cards specs.json -> one picture per card"""
import json, os, subprocess, sys, tempfile, glob
from PIL import Image
from kit_base import frame
from scenes import SCENES
import scenes2, scenes3, scenes4  # noqa: F401  register waves 2-4


NO_FLIP = {"bars-up", "curve-up", "coin-stacks", "stairs-sunrise", "ladder", "mountain-path", "dominoes",
           "ball-chain", "flashcards", "sleep-moon"}  # the last three carry letters
HERE = os.path.dirname(os.path.abspath(__file__))
CAPTURE = os.path.join(HERE, "capture.js")


def svg_for(name, v=0, seed=None):
    f, glow, _ = SCENES[name]
    # Charts and climbs read left to right: flipping them would turn growth into decline.
    return frame(f(v), glow, seed, flip=name not in NO_FLIP)


def render(jobs, size=(900, 600)):
    """jobs: list of (svg_text, out_base). Writes out_base.webp (animated) and out_base.jpg (still)."""
    with tempfile.TemporaryDirectory() as tmp:
        lst = []
        for i, (svg, out) in enumerate(jobs):
            p = os.path.join(tmp, f"{i}.svg"); open(p, "w").write(svg)
            lst.append({"svg": p, "frames": os.path.join(tmp, f"f{i}")})
        json.dump(lst, open(os.path.join(tmp, "jobs.json"), "w"))
        subprocess.run(["node", CAPTURE, os.path.join(tmp, "jobs.json"), str(size[0]), str(size[1])], check=True)
        for j, (_, out) in zip(lst, jobs):
            fr = [Image.open(f).convert("RGB") for f in sorted(glob.glob(j["frames"] + "/*.png"))]
            fr[0].save(out + ".webp", save_all=True, append_images=fr[1:], duration=83, loop=0, quality=72, method=4)
            fr[len(fr) // 2].save(out + ".jpg", quality=86)


if __name__ == "__main__":
    if sys.argv[1] == "sheet":
        out = sys.argv[2]; os.makedirs(out, exist_ok=True)
        names = sys.argv[3:] or list(SCENES)
        render([(svg_for(n), os.path.join(out, n)) for n in names])
    elif sys.argv[1] == "cards":
        specs = json.load(open(sys.argv[2])); out = sys.argv[3]; os.makedirs(out, exist_ok=True)
        todo = [s for s in specs if not os.path.exists(os.path.join(out, s["id"] + ".webp"))]
        for k in range(0, len(todo), 20):
            render([(svg_for(s["scene"], s["v"], s["id"]), os.path.join(out, s["id"])) for s in todo[k:k + 20]])
            print(f"{min(k + 20, len(todo))}/{len(todo)}", flush=True)
