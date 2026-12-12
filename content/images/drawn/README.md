# Drawn card pictures

Every library card without a picture gets a gently animated drawing made in
code: no image model, no cost. 103 scenes (`scenes.py`, `scenes2.py`,
`scenes3.py`, `scenes4.py`) are SVG with CSS/SMIL animation on the
Candlelight palette (`kit_base.py`). Each card picks the scene that fits its
title and text (`assign.py`), and its id seeds a different background tone,
glow, framing, facing and ambient life (embers, dust or stars), so cards that
share a scene still look different. Charts, climbs and scenes with letters are
never mirrored.

    python3 assign.py all > specs/cards.json             # card -> scene
    python3 render.py sheet out/                          # contact sheet of the kit
    python3 render.py cards specs/cards.json out/cards    # 3 s loop: <id>.webp (animated) + <id>.jpg (still)
    reborn media-upload out/cards images/cards/drawn      # upload bucket; deploy copies to media.iamreborn.app
    python3 to_manifest.py specs/cards.json out/cards     # add to content/images/manifest.json

Rendering needs Python (Pillow) and Playwright's Chromium (`capture.js` takes
36 frames over the 3 s loop). Pictures are 900x600; the still frame is what
readers see when they turn animations off, and what shares use.
