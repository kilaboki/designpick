# -*- coding: utf-8 -*-
"""Merge work/i18n/zh-<pack>.json translations into packs/<pack>/pack.js as item.zh.
Idempotent: re-running replaces existing zh. Run after gen_* scripts and after
new translations land:  E:/Python313/python.exe -I scripts/merge_i18n.py
"""
import io, os, json, glob

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
I18N = os.path.join(ROOT, "work", "i18n")
DEC = json.JSONDecoder()

def load_pack(name):
    src = io.open(os.path.join(ROOT, "packs", name, "pack.js"), encoding="utf-8").read()
    body = src[src.index("DP.registerPack(") + 16:].rstrip().rstrip(";").rstrip(")")
    meta, idx = DEC.raw_decode(body)
    items, _ = DEC.raw_decode(body[idx:].lstrip().lstrip(",").lstrip())
    return src[:src.index("DP.registerPack(")], meta, items

def main():
    for zf in sorted(glob.glob(os.path.join(I18N, "zh-*.json"))):
        pack = os.path.basename(zf)[3:-5]
        pdir = os.path.join(ROOT, "packs", pack)
        if not os.path.isdir(pdir):
            print(f"skip {pack}: no such pack"); continue
        zh = json.load(io.open(zf, encoding="utf-8"))
        prefix, meta, items = load_pack(pack)
        hit = 0
        for it in items:
            if it["id"] in zh:
                it["zh"] = zh[it["id"]]
                hit += 1
        out = prefix + "DP.registerPack(" + json.dumps(meta, ensure_ascii=False) + ",\n[\n"
        out += ",\n".join(json.dumps(it, ensure_ascii=False) for it in items)
        out += "\n]);\n"
        io.open(os.path.join(pdir, "pack.js"), "w", encoding="utf-8").write(out)
        print(f"{pack}: zh merged {hit}/{len(items)} items")

if __name__ == "__main__":
    main()
