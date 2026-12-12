"""Pick a scene for each card from its title and body (keyword rules, first
match wins), spreading cards that share a scene across its variants.
python3 assign.py <topic> > specs/<topic>.json"""
import glob, json, re, sys, collections, os

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..")
RULES = [
    (r"scam|bait|too good|sure thing|gambl|something for nothing|sells a dream|free offer|hidden string|wild gamble|tiny chances|get rich quick|lottery", ["fish-hook"]),
    (r"co-sign|guarantee a loan|lend|lending|repaid", ["fork-road"]),
    (r"one debt leads|spiral|creeps|one 'deserved'|chain reaction", ["dominoes"]),
    (r"\bdebt|borrow|credit|owe\b|loan", ["chain-break", "ball-chain"]),
    (r"panic|market|ups and downs|volatil|downturn|optimistic|short run|siege|outlast", ["storm-boat", "lighthouse"]),
    (r"room for error|worst.case|insur|defen[cs]e|single points? of failure|sleep at night|protect|security|flexib|trouble is coming|spread your", ["umbrella-rain", "shield", "roof-rain"]),
    (r"reserve|emergency|lean one|good season", ["vault", "piggy-bank"]),
    (r"\bhouse\b|\bhome\b|own you|possess|luxury you add", ["house-chain", "roof-rain"]),
    (r"\bgive\b|giving|generous|generosity|charity|help(ing)? others|share it|doing good|loved? ones|people you love|leave your name", ["giving-hands", "bread-share", "lantern-handoff"]),
    (r"enough|content|want(ing)? (less|fewer)|wants few|simple life|peace|calm|poverty is|craving|satisf|happily do without|let it go|don't miss them|wellbeing|mental health|life satisfaction|lift", ["candle-calm", "teacup", "window-moon", "bench-tree"]),
    (r"hours? of your life|best years|time does|price things|shortness|cost more to keep", ["hourglass", "clock-face"]),
    (r"compound|grow(s|th)? faster|long run|time does more|patient|patience|first savings|years", ["curve-up", "coin-stacks", "watering-can"]),
    (r"pay yourself|slice|save|saving|savings|thrift|defer consumption", ["jar-in-out", "piggy-bank"]),
    (r"spend|spending|show|luxur|neighbou|look like|look bigger|wages|purchase|buy|lifestyle|ego", ["leaky-bucket", "wallet-moths", "shopping-bags"]),
    (r"account|record|literacy|know-how|knowledge|learn|understand|numbers|advice|advis|history|patterns", ["ledger-magnifier", "abacus", "lamp-book"]),
    (r"earning power|better at your work|move up|first more than fill|career|earn more|invest in yourself|become", ["ladder", "stairs-sunrise"]),
    (r"stream of income|asset|work for you|put your savings to work|servant|systems?|who gets paid", ["gears"]),
    (r"goal|clear about|why you|purpose|plan|aim|what your money is", ["target", "compass"]),
    (r"decide|decision|choice|choose|mental .?accounts|game you're playing|offer pulls|integrity|honou?r|honest|fair", ["fork-road"]),
    (r"freedom|without working|independen|free your mind", ["open-door"]),
    (r"value|business|jobs|build|success|power law|bets|wins", ["bars-up"]),
    (r"start (small|now)|tiny|start again|stumble|starting with little", ["seed-to-tree", "sprout-hands"]),
    (r"reasonable|rational|judgment|feeling skilled|luck|risk", ["balance-scale"]),
]
GENERAL = [  # used for every topic after the money rules
    (r"\bking|queen|emperor|empire|kingdom|dynasty|throne|pharaoh|conquer", ["crown", "pyramids", "temple-columns"]),
    (r"generals?\b|army|battle|war\b|soldier", ["chess-king", "crown"]),
    (r"ancient|greek|greece|rome|roman|egypt|pharaoh", ["temple-columns", "pyramids"]),
    (r"explor|voyage|sail|ship\b|ocean|expedition", ["sailing-ship"]),
    (r"letters?\b|wrote|diary|journal", ["letter-envelope", "scroll-quill", "pencil-paper"]),
    (r"history|century|historian|ancestor|heritage|roots", ["scroll-quill", "tree-roots", "books-stack"]),
    (r"court|law|crime|criminal|prison|police|justice|jury|judge", ["gavel-scales", "lock-key"]),
    (r"ai\b|artificial|machine learning|algorithm|robot|chatbot|language models?|prompt|computer|software", ["robot-chip"]),
    (r"planet|stars?\b|galax|universe|cosmos|telescope|outer space|astronom", ["telescope-stars"]),
    (r"atom|physic|energy|quantum|chemistry|element", ["atom"]),
    (r"gene|dna|evolution|cell|biolog|species", ["dna", "microscope"]),
    (r"research|experiment|evidence|study found|scientist|trial|data shows", ["microscope", "lamp-book"]),
    (r"sleep|tired|nap\b|insomnia", ["sleep-moon"]),
    (r"breath|meditat|mindful|present moment|anxiety|anxious|calm", ["breathe-circle", "candle-calm", "teacup"]),
    (r"exercise|walk|run\b|running|fitness|muscle|strength training|active", ["runner", "dumbbell"]),
    (r"food|eat\b|eating|diet|nutrition|sugar|drink|alcohol|meal", ["apple-water"]),
    (r"heart disease|blood pressure|doctor|medicine|disease|symptom|illness", ["heartbeat", "apple-water"]),
    (r"grief|griev|mourn|death|died|loss|bereave|funeral", ["memorial-candles", "feather-fall", "window-moon"]),
    (r"heartbreak|breakup|broken heart|ex\b|healing|forgive", ["heart-mend", "feather-fall"]),
    (r"marriage|married|spouse|wedding|husband|wife", ["rings-pair", "two-candles"]),
    (r"date\b|dating|romance|romantic|partner|in love|attract", ["two-candles", "holding-hands", "heart-mend", "rings-pair"]),
    (r"child|kids?\b|parent|sons?\b|daughter|baby|toddler|teen|family", ["family-trio", "hand-in-hand", "kite", "sprout-hands"]),
    (r"manners|etiquette|polite|guest|host|table|dinner|thank", ["table-setting", "handshake"]),
    (r"meeting|negotiat|deal|agreement|trust|respect", ["handshake", "bridge"]),
    (r"listen|conversation|talk\b|talking|feedback", ["two-talk", "letter-envelope", "campfire"]),
    (r"public speaking|speech|audience|persuad|pitch|marketing", ["megaphone", "two-talk"]),
    (r"emotion|feeling|empathy|mood|anger|angry|sad|fear", ["masks", "sun-cloud"]),
    (r"faith|god|pray|spirit|soul|scripture|bible|church|holy|divine", ["open-book-rays", "dove"]),
    (r"peace|forgiv|hope|grace", ["dove", "sun-cloud"]),
    (r"lead|leader|vision|inspire|manage|boss", ["summit-flag", "lantern-handoff", "compass"]),
    (r"team|together|cooperat|collaborat|group|community", ["team-rope", "bridge"]),
    (r"strategy|plan ahead|compet|moves?\b", ["chess-king", "maze"]),
    (r"startup|launch|venture|entrepreneur|founder|founding", ["rocket", "seed-to-tree"]),
    (r"problem|solve|solution|puzzle|stuck", ["puzzle-pieces", "maze", "lock-key"]),
    (r"creativ|art\b|artist|paint|drawing|imagin|design", ["palette-brush", "lightbulb"]),
    (r"music|song|sing|instrument", ["music-notes"]),
    (r"idea|insight|think|curious|curiosity", ["lightbulb", "brain-sparks"]),
    (r"memory|recall|remember|revision|exam|test yourself|flashcard", ["flashcards", "brain-sparks"]),
    (r"study|school|student|class\b|classroom|learn|degree", ["graduation-cap", "lamp-book", "pencil-paper", "books-stack"]),
    (r"read\b|reading|reader|book|author", ["books-stack", "lamp-book"]),
    (r"brain|mind|psycholog|bias|belief|thought", ["brain-sparks", "mirror-self"]),
    (r"habit|routine|daily|consisten|streak|every day", ["checkbox-notebook", "dominoes", "seed-to-tree"]),
    (r"focus|distract|priorit|essential|deep work", ["checklist-focus", "target"]),
    (r"time\b|hours?\b|deadline|schedule|procrastinat|late\b", ["clock-face", "hourglass"]),
    (r"resilien|hard times|adversity|setback|fail|bounce back|endure", ["oak-wind", "rock-waves", "storm-boat"]),
    (r"stoic|control|discipline|steady|calm under", ["rock-waves", "anchor"]),
    (r"self|identity|who you are|honest|authentic|aware", ["mirror-self", "compass"]),
    (r"value|purpose|meaning|direction|principle", ["compass", "target"]),
    (r"grow|improve|better|progress|practice|skill|master", ["stairs-sunrise", "ladder", "seed-to-tree"]),
    (r"kind|help|give|generous|care|support", ["giving-hands", "sprout-hands", "bread-share"]),
    (r"friend|relationship|connect|lonely|people", ["bridge", "campfire", "holding-hands", "flame-pass"]),
    (r"fear|courage|brave|risk|chance|new\b", ["open-door", "fork-road"]),
    (r"choice|decide|decision", ["fork-road", "balance-scale"]),
    (r"business|customer|sell|product|profit|company|market", ["bars-up", "gears", "handshake"]),
]
TOPIC_POOL = {
    "lives-history": ["scroll-quill", "crown", "temple-columns", "pyramids", "sailing-ship", "tree-roots"],
    "personal-development": ["stairs-sunrise", "mirror-self", "compass", "seed-to-tree"],
    "productivity": ["checklist-focus", "clock-face", "checkbox-notebook", "target", "gears"],
    "leadership": ["summit-flag", "lantern-handoff", "compass", "team-rope"],
    "mental-strength": ["oak-wind", "rock-waves", "anchor", "mountain-path"],
    "learning": ["lamp-book", "brain-sparks", "lightbulb", "books-stack", "pencil-paper"],
    "health": ["heartbeat", "apple-water", "runner", "sleep-moon"],
    "relationships": ["bridge", "two-talk", "holding-hands", "campfire", "heart-mend", "flame-pass"],
    "parenting": ["family-trio", "hand-in-hand", "kite", "sprout-hands", "watering-can"],
    "communication": ["two-talk", "megaphone", "letter-envelope", "bridge"],
    "emotional-intelligence": ["masks", "sun-cloud", "mirror-self"],
    "business": ["bars-up", "handshake", "gears", "rocket"],
    "science": ["atom", "microscope", "dna", "telescope-stars"],
    "study-smarter": ["flashcards", "graduation-cap", "lamp-book", "clock-face"],
    "dating-marriage": ["two-candles", "rings-pair", "heart-mend"],
    "faith-wisdom": ["open-book-rays", "dove", "candle-calm", "lantern-handoff"],
    "ai-skills": ["robot-chip", "brain-sparks", "gears"],
    "skills-mastery": ["stairs-sunrise", "ladder", "target", "checkbox-notebook"],
    "mindfulness": ["breathe-circle", "teacup", "candle-calm", "window-moon"],
    "crime-society": ["gavel-scales", "lock-key", "maze"],
    "psychology": ["brain-sparks", "masks", "mirror-self"],
    "creativity": ["palette-brush", "music-notes", "lightbulb"],
    "grief-loss": ["memorial-candles", "feather-fall", "window-moon"],
    "mental-health": ["breathe-circle", "sun-cloud", "sprout-hands", "teacup"],
    "etiquette": ["table-setting", "handshake", "two-talk"],
    "entrepreneurship": ["rocket", "seed-to-tree", "bars-up", "fork-road"],
    "heartbreak-healing": ["heart-mend", "feather-fall", "sun-cloud"],
    "money": ["candle-calm", "coin-stacks", "target", "seed-to-tree", "lightbulb"],
}


def cards(topic):
    have = json.load(open(os.path.join(ROOT, "content/images/manifest.json")))["cards"]
    for p in sorted(glob.glob(os.path.join(ROOT, "content/library/*.json"))):
        for c in json.load(open(p))["cards"]:
            if (topic == "all" or c.get("topic") == topic) and c["id"] not in have:
                yield c


USED = collections.Counter()
SPECIALIST = {"crown", "chess-king", "gavel-scales", "lock-key", "robot-chip", "telescope-stars", "atom", "dna",
              "microscope", "sleep-moon", "apple-water", "rings-pair", "two-candles", "memorial-candles",
              "family-trio", "table-setting", "pyramids", "temple-columns", "sailing-ship", "heartbeat", "graduation-cap", "flashcards", "music-notes"}


def pick(c, i):
    rules = (RULES if c.get("topic") == "money" else []) + GENERAL
    pool = TOPIC_POOL.get(c.get("topic"), TOPIC_POOL["personal-development"])
    for k, text in enumerate((c["title"].lower(), c.get("body", "").lower())):
        for pat, sc in rules:
            if re.search(r"\b(?:" + pat + ")", text):
                # A passing mention in the body (a king in an anecdote, a word about sleep)
                # shouldn't pull a card into a specialist picture outside its topic.
                ok = [n for n in sc if k == 0 or n not in SPECIALIST or n in pool]
                if ok:
                    return min(ok, key=lambda n: USED[n])
    pool = TOPIC_POOL.get(c.get("topic"), TOPIC_POOL["personal-development"])
    return min(pool, key=lambda n: USED[n])


if __name__ == "__main__":
    used = USED
    out = []
    for i, c in enumerate(cards(sys.argv[1])):
        sc = pick(c, i)
        out.append({"id": c["id"], "scene": sc, "v": used[sc] % 2, "caption": c["title"]})
        used[sc] += 1
    json.dump(out, sys.stdout, indent=0)
    print(dict(used.most_common()), file=sys.stderr)
