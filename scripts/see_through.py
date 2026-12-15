#!/usr/bin/env python3
"""Marks every game whose icon has see-through parts with "clear": true in
public/games.json, so it sits on a blurred copy of itself (like 2048's).

The dev panel does the same check when it publishes an icon (readIcon in
src/pages/Dev.jsx), and prepare.py uses see_through() below, so this is only
needed for icons added some other way. Run it from anywhere:
    python3 scripts/see_through.py
"""
import json, os, sys
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
PUB = os.path.join(os.path.dirname(HERE), "public")

# Same rule as the dev panel: looked at 350px across, more than 0.1% of the icon
# is at all see-through (so a stray soft pixel or two doesn't count, but rounded
# corners, cut-out shapes and see-through tiles do).
SIZE, SHARE = 350, 0.001


def see_through(path):
    im = Image.open(path)
    if "A" not in im.getbands() and "transparency" not in im.info:
        return False
    a = im.convert("RGBA").resize((SIZE, SIZE), Image.LANCZOS).getchannel("A")
    hist = a.histogram()
    return sum(hist[:250]) > SIZE * SIZE * SHARE


def main():
    path = os.path.join(PUB, "games.json")
    data = json.load(open(path, encoding="utf-8"))
    added = []
    for g in data["games"]:
        if not g.get("icon") or g.get("clear"):
            continue
        try:
            if see_through(os.path.join(PUB, g["icon"].lstrip("/"))):
                g["clear"] = True
                added.append(g["slug"])
        except OSError as e:
            print(f"couldn't read {g['icon']}: {e}", file=sys.stderr)
    if added:
        with open(path, "w", encoding="utf-8") as f:
            f.write(json.dumps(data, ensure_ascii=False, separators=(",", ":")))
    print(f"{len(added)} more icons get the blurred backing" + (": " + ", ".join(added) if added else ""))


if __name__ == "__main__":
    sys.exit(main())
