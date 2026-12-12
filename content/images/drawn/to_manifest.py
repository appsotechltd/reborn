"""Add the rendered drawings to content/images/manifest.json.
python3 to_manifest.py specs/cards.json <render dir>
Only cards whose .webp and .jpg exist are added; cards that already have a
picture are left alone. Upload the render dir with
`reborn media-upload <render dir> images/cards/drawn` first."""
import json, os, sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..")
PREFIX = "images/cards/drawn"

# What each scene shows, for the "Image: ..." line and screen readers.
CAPTIONS = {
    "jar-in-out": "Coins falling into a jar that leaks from the side",
    "leaky-bucket": "Coins pouring into a bucket full of holes",
    "coin-stacks": "Stacks of coins growing taller",
    "curve-up": "A line curving steeply upward over time",
    "balance-scale": "A balance weighing two things",
    "seed-to-tree": "A seed growing into a tree",
    "hourglass": "Sand running through an hourglass",
    "ledger-magnifier": "A ledger read under a magnifying glass",
    "vault": "A strong vault door with a turning wheel",
    "umbrella-rain": "An umbrella keeping the rain off a pile of coins",
    "ladder": "A ladder rising toward the light",
    "mountain-path": "A winding path up a mountain",
    "checklist-focus": "A short checklist with one item lit",
    "target": "An arrow in the centre of a target",
    "fork-road": "A signpost where the road splits in two",
    "dominoes": "A row of dominoes tipping one into the next",
    "lightbulb": "A glowing light bulb",
    "gears": "Gears turning together",
    "giving-hands": "One person passing a coin to another",
    "flame-pass": "Two people sharing a flame",
    "house-chain": "A house held down by a chain",
    "candle-calm": "A single candle burning steadily",
    "fish-hook": "A fish swimming toward a baited hook",
    "storm-boat": "A small boat riding out a storm",
    "bars-up": "Bars rising on a chart",
    "chain-break": "A chain breaking apart",
    "open-door": "A door opening onto warm light",
    "piggy-bank": "A coin dropping into a piggy bank",
    "wallet-moths": "Moths flying out of an empty wallet",
    "shopping-bags": "Shopping bags with swinging price tags",
    "lighthouse": "A lighthouse sweeping its beam across the sea",
    "shield": "A shield catching the light",
    "roof-rain": "A lit house keeping out the rain",
    "ball-chain": "A person dragging a heavy ball and chain",
    "abacus": "Beads sliding on an abacus",
    "lamp-book": "An open book under a desk lamp",
    "teacup": "A steaming cup of tea",
    "window-moon": "A quiet window with the moon outside",
    "bench-tree": "A bench under a tree dropping leaves",
    "bread-share": "A loaf being broken to share",
    "lantern-handoff": "One person handing a lantern to another",
    "watering-can": "A watering can helping a seedling grow",
    "two-talk": "Two people in conversation",
    "heart-mend": "A broken heart stitched back together",
    "family-trio": "Two parents and a child together",
    "brain-sparks": "Ideas sparking inside a head",
    "compass": "A compass needle settling on its heading",
    "bridge": "A person crossing a bridge over a gap",
    "clock-face": "A clock with its hands turning",
    "stairs-sunrise": "A person climbing steps toward the sunrise",
    "crown": "A jewelled crown",
    "scroll-quill": "A quill writing on a scroll",
    "sprout-hands": "Cupped hands holding a young sprout",
    "mirror-self": "A person facing their reflection",
    "breathe-circle": "A circle of light slowly breathing in and out",
    "dumbbell": "A dumbbell being lifted",
    "heartbeat": "A heartbeat line on a monitor",
    "summit-flag": "A climber planting a flag on a summit",
    "team-rope": "A team pulling together on a rope",
    "chess-king": "A chess king facing its opponent",
    "anchor": "An anchor holding steady under water",
    "oak-wind": "A tree bending in the wind without breaking",
    "rock-waves": "Waves breaking against a rock",
    "rocket": "A rocket lifting off",
    "robot-chip": "A computer chip pulsing with light",
    "atom": "Electrons circling an atom",
    "telescope-stars": "A telescope pointed at the stars",
    "microscope": "A microscope and a magnified sample",
    "dna": "A twisting strand of DNA",
    "gavel-scales": "A judge's gavel and the scales of justice",
    "lock-key": "A key opening a padlock",
    "palette-brush": "A painter's palette and brush",
    "music-notes": "Musical notes rising from the staff",
    "dove": "A dove carrying an olive sprig",
    "open-book-rays": "An open book glowing with light",
    "rings-pair": "Two linked rings",
    "two-candles": "Two candles burning side by side",
    "feather-fall": "A feather drifting down",
    "memorial-candles": "A row of memorial candles",
    "handshake": "Two hands shaking",
    "table-setting": "A table laid for dinner by candlelight",
    "graduation-cap": "A graduation cap tossed in the air",
    "flashcards": "A stack of flashcards flipping over",
    "books-stack": "A stack of books",
    "checkbox-notebook": "A notebook with boxes being ticked",
    "sleep-moon": "A bed under the night moon",
    "apple-water": "An apple and a glass of water",
    "runner": "A person running",
    "masks": "A smiling mask and a sad mask",
    "puzzle-pieces": "Two puzzle pieces fitting together",
    "maze": "A path finding its way through a maze",
    "megaphone": "A megaphone sending out sound",
    "sun-cloud": "The sun coming out from behind a cloud",
    "hand-in-hand": "A parent and child walking hand in hand",
    "kite": "A parent and child flying a kite",
    "pyramids": "Pyramids in the desert sun",
    "temple-columns": "An ancient temple with columns",
    "sailing-ship": "A sailing ship on the sea",
    "letter-envelope": "A letter sliding out of its envelope",
    "holding-hands": "Two hands holding each other",
    "campfire": "Friends gathered around a campfire",
    "pencil-paper": "A pencil writing on paper",
    "tree-roots": "A tree with deep roots",
}

if __name__ == "__main__":
    specs, rdir = json.load(open(sys.argv[1])), sys.argv[2]
    path = os.path.join(ROOT, "content/images/manifest.json")
    man = json.load(open(path))
    added = 0
    for s in specs:
        cid = s["id"]
        if cid in man["cards"] and man["cards"][cid].get("type") != "drawing":
            continue
        if not (os.path.exists(os.path.join(rdir, cid + ".webp")) and os.path.exists(os.path.join(rdir, cid + ".jpg"))):
            continue
        man["cards"][cid] = {
            "file": f"{PREFIX}/{cid}.webp",
            "full": f"{PREFIX}/{cid}.jpg",
            "still": f"{PREFIX}/{cid}.jpg",
            "type": "drawing",
            "caption": CAPTIONS[s["scene"]],
            "scene": s["scene"],
            "credit": "Drawn in code by Reborn",
        }
        added += 1
    man["cards"] = dict(sorted(man["cards"].items()))
    with open(path, "w") as f:
        json.dump(man, f, indent=1, ensure_ascii=False)
        f.write("\n")
    print(f"added {added}; manifest now has {len(man['cards'])} cards")
