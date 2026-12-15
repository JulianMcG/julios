#!/usr/bin/env python3
"""Copy games + icons from ../site into public/, and enrich games.json.

Adds per game:
  color     – two colours sampled from the icon (for the ambient glow)
  clear     – the icon has see-through parts (it sits on a blurred copy of itself)
  controls  – keys/mouse found in the description, plus the sentence that mentions them
  tags      – categories + keywords for search
Also injects /bridge.js into each game page so the player can pause and mute it.
Hidden games (marked broken) are left out.
"""
import json, os, re, shutil, sys
from PIL import Image
from see_through import see_through

HERE = os.path.dirname(os.path.abspath(__file__))
APP = os.path.dirname(HERE)
SRC = os.path.join(os.path.dirname(APP), "site")
PUB = os.path.join(APP, "public")

KEYS = [  # (pattern, label)
    (r"\barrow keys?\b|\barrows\b", "Arrow keys"),
    (r"\bwasd\b|\bw,? ?a,? ?s,? (?:and|&|or)? ?d\b", "WASD"),
    (r"\bspace ?bar\b|\bspace\b", "Space"),
    (r"\bmouse\b|\bcursor\b", "Mouse"),
    (r"\bclick(?:ing|s)?\b", "Click"),
    (r"\btap(?:ping|s)?\b", "Tap"),
    (r"\bdrag(?:ging)?\b", "Drag"),
    (r"\benter\b", "Enter"),
    (r"\bshift\b", "Shift"),
    (r"\b(?:esc|escape)\b", "Esc"),
    (r"\b[zxc] (?:key|button)s?\b|\bz and x\b|\bx and z\b", "Z / X"),
    (r"\b(?:the )?([a-z]) key\b", None),
]
CTRL_WORD = re.compile(r"arrow|wasd|space ?bar|\bspace\b|mouse|click|tap|drag|\bkey(?:s|board)?\b|\benter\b|\bshift\b|\besc\b|press|control", re.I)
STOP = set("the a an and or of to in on for with your you is are as at by it its this that from be into game games play player players online free unblocked".split())


def controls_for(desc):
    if not desc:
        return None
    low = desc.lower()
    keys = []
    for pat, label in KEYS:
        for m in re.finditer(pat, low):
            lab = label or (m.group(1).upper() + " key")
            if lab not in keys:
                keys.append(lab)
    if not keys:
        return None
    sentences = [s.strip() for s in re.split(r"(?<=[.!?])\s+", desc) if CTRL_WORD.search(s)]
    return {"keys": keys[:6], "text": " ".join(sentences[:2])[:280]}


def icon_colors(path):
    im = Image.open(path).convert("RGB").resize((24, 24))
    def avg(box):
        px = list(im.crop(box).getdata())
        return "#%02x%02x%02x" % tuple(sum(p[i] for p in px) // len(px) for i in range(3))
    return [avg((0, 0, 24, 12)), avg((0, 12, 24, 24))]


def main():
    meta = json.load(open(os.path.join(SRC, "games.json"), encoding="utf-8"))
    for d in ("games", "icons"):
        dst = os.path.join(PUB, d)
        if os.path.exists(dst):
            shutil.rmtree(dst)
    shutil.copytree(os.path.join(SRC, "icons"), os.path.join(PUB, "icons"))
    os.makedirs(os.path.join(PUB, "games"))
    out = []
    for g in meta["games"]:
        if not g.get("path") or g.get("hidden"):
            continue
        slug = g["slug"]
        src = os.path.join(SRC, "games", slug, "index.html")
        html = open(src, encoding="utf-8").read()
        tag = '<script src="/bridge.js"></script>'
        if re.search(r"<head[^>]*>", html, re.I):
            html = re.sub(r"(<head[^>]*>)", r"\1" + tag, html, count=1, flags=re.I)
        else:
            html = tag + html
        os.makedirs(os.path.join(PUB, "games", slug))
        open(os.path.join(PUB, "games", slug, "index.html"), "w", encoding="utf-8").write(html)
        e = {"slug": slug, "name": g["name"], "categories": g.get("categories", [])}
        if g.get("description"):
            e["description"] = g["description"]
        if g.get("icon"):
            e["icon"] = "/" + g["icon"]
            try:
                e["color"] = icon_colors(os.path.join(SRC, g["icon"]))
                if see_through(os.path.join(SRC, g["icon"])):
                    e["clear"] = True
            except Exception:
                pass
        c = controls_for(g.get("description"))
        if c:
            e["controls"] = c
        words = re.findall(r"[a-z0-9]+", (g["name"] + " " + g.get("description", "")).lower())
        kw = []
        for w in words:
            if len(w) > 2 and w not in STOP and w not in kw:
                kw.append(w)
        e["tags"] = sorted(set(g.get("categories", []))) + kw[:25]
        # embedded-by-link games run on another site: the player can't pause or mute them
        e["external"] = bool(g.get("url")) or bool(re.search(r"<iframe[^>]+src=[\"'](?:https?:)?//", html, re.I)) and not re.search(r"<canvas|UnityLoader|createUnityInstance|RufflePlayer", html)
        # these load a game engine script but actually play the game from another site
        if g["slug"] in ("basket-bros", "house-of-hazards", "mini-battles", "santa-tracker"):
            e["external"] = True
        out.append(e)
    json.dump({"categories": meta["categories"], "games": out},
              open(os.path.join(PUB, "games.json"), "w", encoding="utf-8"), ensure_ascii=False)
    print(f"{len(out)} games, {sum(1 for x in out if 'controls' in x)} with controls, "
          f"{sum(1 for x in out if x['external'])} hosted elsewhere")


if __name__ == "__main__":
    sys.exit(main())
