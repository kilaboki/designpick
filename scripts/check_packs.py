# -*- coding: utf-8 -*-
import ast, io, json, os, re, sys

ROOT = r"E:/AAwork/前端风格/designpick"

def load_pack(name):
    src = io.open(os.path.join(ROOT, "packs", name, "pack.js"), encoding="utf-8").read()
    body = src[src.index("DP.registerPack(") + len("DP.registerPack("):]
    body = body.rstrip().rstrip(";").rstrip(")")
    obj = ast.literal_eval("(" + body + ")")
    return obj[0], obj[1]

meta, items = load_pack("styles.ui-styles")
aurora = next(i for i in items if i["id"] == "aurora")
css = aurora["preview"]["css"]
bad = [l for l in css.splitlines() if "{" in l and "[data-style" not in l and not l.strip().startswith(("@", ".", "}"))]
print("ui-styles:", len(items), "aurora css 前400:", css[:200].replace("\n", " | "))
print("未 scope 选择器行数:", len(bad), bad[:3])
print("aurora tokens:", len(aurora["tokens"]), dict(list(aurora["tokens"].items())[:3]))

meta2, items2 = load_pack("styles.gallery")
nofeat = sum(1 for i in items2 if not i["features"])
nop = sum(1 for i in items2 if not i["palette"])
print("gallery:", len(items2), "空features:", nofeat, "空palette:", nop)
y2k = next((i for i in items2 if i["slug"] == "y2k"), items2[0])
print("y2k:", y2k["name"], "| tagline:", y2k["tagline"][:40], "| feat0:", y2k["features"][0] if y2k["features"] else None, "| pal:", y2k["palette"][:2])

meta3, items3 = load_pack("styles.deep")
have_prompt = sum(1 for i in items3 if i["promptKeywords"])
have_vars = sum(1 for i in items3 if i["designVars"])
print("deep:", len(items3), "有promptKeywords:", have_prompt, "有designVars:", have_vars)

meta4, items4 = load_pack("icons.sets")
print("icons:", len(items4), "sets;", "每套samples:", [len(i["samples"]) for i in items4])
luc = items4[0]
print("lucide sample0:", luc["samples"][0]["label"], luc["samples"][0]["svg"][:120])
EOF = None
