# -*- coding: utf-8 -*-
"""Extract translatable strings from packs into work/i18n/src-*.json batches.
Output per file: {"<item-id>": {"<field>": "<english text>", ...}}
Arrays are emitted as {"0":..,"1":..} maps. Run: E:/Python313/python.exe -I scripts/extract_i18n.py
"""
import ast, io, os, json

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
OUT = os.path.join(ROOT, "work", "i18n")
os.makedirs(OUT, exist_ok=True)

def load(name):
    src = io.open(os.path.join(ROOT, "packs", name, "pack.js"), encoding="utf-8").read()
    body = src[src.index("DP.registerPack(") + 16:].rstrip().rstrip(";").rstrip(")")
    dec = json.JSONDecoder()
    meta, idx = dec.raw_decode(body)
    items, _ = dec.raw_decode(body[idx:].lstrip().lstrip(",").lstrip())
    return meta, items

FIELDS = {
    "styles.ui-styles": dict(id_prefix=None, fields=["tagline", "description"], arrays=["use", "avoid"]),
    "styles.deep": dict(fields=["name", "keywords", "effects", "bestFor", "avoid", "era"], arrays=[]),
    "motion.gsap17": dict(fields=["category", "keywords", "do", "dont", "perf", "framework"], arrays=[]),
    "typography.pairings": dict(fields=["name", "category", "mood", "bestFor", "notes"], arrays=[]),
    "colors.palettes": dict(fields=["name", "notes"], arrays=[]),
}

def main():
    for pack, spec in FIELDS.items():
        _, items = load(pack)
        batch = {}
        for it in items:
            entry = {}
            for f in spec["fields"]:
                v = it.get(f)
                if isinstance(v, str) and v.strip() and not re_cjk(v):
                    entry[f] = v
            for f in spec["arrays"]:
                v = it.get(f)
                if isinstance(v, list) and v:
                    lst = {str(i): s for i, s in enumerate(v) if not re_cjk(s)}
                    if lst: entry[f] = lst
            if entry:
                batch[it["id"]] = entry
        p = os.path.join(OUT, f"src-{pack}.json")
        io.open(p, "w", encoding="utf-8").write(json.dumps(batch, ensure_ascii=False, indent=1))
        print(f"{pack}: {len(batch)} items -> {os.path.basename(p)}")

def re_cjk(s):
    return any('\u4e00' <= c <= '\u9fff' for c in str(s))

if __name__ == "__main__":
    main()
