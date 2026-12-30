# -*- coding: utf-8 -*-
"""v2 data restructure:
  1. styles.ui-styles: merge same-name deep entries' research material into
     item.deep; add pack-level source pointer. styles.deep pack is retired.
  2. motion.gsap17: re-map 17 presets into the 11-category motion taxonomy
     (item.category = new category id, item.categoryLabel = bilingual).
  3. icons/typography/colors: add pack-level source pointers.
Run: E:/Python313/python.exe -I scripts/gen_v2_packs.py
Then: python scripts/merge_i18n.py  (re-inject zh after regeneration)
"""
import io, os, json, shutil

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
DEC = json.JSONDecoder()

def load(name):
    src = io.open(os.path.join(ROOT, "packs", name, "pack.js"), encoding="utf-8").read()
    body = src[src.index("DP.registerPack(") + 16:].rstrip().rstrip(";").rstrip(")")
    meta, idx = DEC.raw_decode(body)
    items, _ = DEC.raw_decode(body[idx:].lstrip().lstrip(",").lstrip())
    return meta, items

def write(name, meta, items):
    d = os.path.join(ROOT, "packs", name)
    os.makedirs(d, exist_ok=True)
    io.open(os.path.join(d, "pack.js"), "w", encoding="utf-8").write(
        "// AUTO-GENERATED (v2 taxonomy) — regenerate via scripts, translations via merge_i18n.py\n"
        "DP.registerPack(" + json.dumps(meta, ensure_ascii=False) + ",\n[\n"
        + ",\n".join(json.dumps(i, ensure_ascii=False) for i in items) + "\n]);\n")

# live id -> deep id whose research material augments it
DEEP_MAP = {
    "aurora": "d-aurora-ui",
    "bauhaus": "d-bauhaus",
    "bento": "d-bento-box-grid",
    "claymorphism": "d-claymorphism",
    "cyberpunk": "d-cyberpunk-ui",
    "glassmorphism": "d-glassmorphism",
    "material": "d-flat-design",
    "memphis": "d-memphis-design",
    "neo-brutalism": "d-neubrutalism",
    "neumorphism": "d-neumorphism",
    "ops-dashboard": "d-data-dense-dashboard",
    "skeuomorphism": "d-skeuomorphism",
    "swiss": "d-minimalism-and-swiss-style",
    "terminal": "d-terminal-cli-mobile",
    "vaporwave": "d-vaporwave",
}
DEEP_FIELDS = ["promptKeywords", "cssKeywords", "checklist", "designVars", "effects",
               "bestFor", "avoid", "accessibility", "performance", "lightMode", "darkMode",
               "mobile", "conversion", "frameworks", "complexity", "era"]

def merge_deep():
    _, deep = load("styles.deep")
    dmap = {i["id"]: i for i in deep}
    meta, items = load("styles.ui-styles")
    meta["source"] = {"skill": "ui-styles", "repo": "https://github.com/buracules/ui-styles",
                      "license": "MIT", "path": "styles/<id>/ (index.html, style.css, preview.png)",
                      "agentNote": "直接复用该风格目录 style.css 作为主题基底；完整资产含预览图与 recipe"}
    hit = 0
    for it in items:
        d = dmap.get(DEEP_MAP.get(it["id"], ""))
        if d:
            it["deep"] = {k: d.get(k) for k in DEEP_FIELDS if d.get(k)}
            hit += 1
    write("styles.ui-styles", meta, items)
    shutil.rmtree(os.path.join(ROOT, "packs", "styles.deep"))
    print(f"ui-styles: {hit}/18 augmented with deep material; styles.deep retired")

# old preset id -> new category
MOTION_TAX = {
    "hover-feedback":  {"zh": "悬停反馈", "en": "Hover Feedback"},
    "press-feedback":  {"zh": "按压与表单反馈", "en": "Press & Form Feedback"},
    "entrance":        {"zh": "入场动画", "en": "Entrance"},
    "list-data":       {"zh": "列表与数据变化", "en": "List & Data Changes"},
    "route-transition":{"zh": "页面转场", "en": "Page & Route Transitions"},
    "overlay-disclosure": {"zh": "弹层与展开", "en": "Overlay & Disclosure"},
    "loading-async":   {"zh": "加载与异步", "en": "Loading & Async"},
    "scroll-story":    {"zh": "滚动叙事", "en": "Scroll Storytelling"},
    "ambient":         {"zh": "氛围与装饰", "en": "Ambient & Decorative"},
    "physics":         {"zh": "物理手感", "en": "Physics Feel"},
    "loop-carousel":   {"zh": "轮播与循环", "en": "Loop & Carousel"},
}
MOTION_MAP = {
    "m-hover-lift-min": "hover-feedback",
    "m-hover-lift": "hover-feedback",
    "m-hover-tilt": "hover-feedback",
    "m-reveal-fade": "entrance",
    "m-reveal-stagger": "entrance",
    "m-split-text": "entrance",
    "m-stagger-rows": "list-data",
    "m-stagger-grid-pop": "list-data",
    "m-reveal-scrub": "scroll-story",
    "m-parallax-1layer": "scroll-story",
    "m-parallax-3layer": "scroll-story",
    "m-route-fade": "route-transition",
    "m-route-wipe": "route-transition",
    "m-shared-element": "route-transition",
    "m-skeleton-shimmer": "loading-async",
    "m-dots-bounce": "loading-async",
    "m-carousel-auto": "loop-carousel",
}
OLD_LABEL = {
    "Hover Micro-interaction": "hover-feedback", "Scroll Reveal": None,
    "Stagger List": None, "Page Transition": "route-transition",
    "Parallax Scroll": "scroll-story", "Loading / Skeleton": "loading-async",
    "Carousel / Auto-Rotation": "loop-carousel",
}

def remap_motion():
    meta, items = load("motion.gsap17")
    meta["source"] = {"skill": "ui-ux-pro-max motion presets",
                      "repo": "https://github.com/nextlevelbuilder/ui-ux-pro-max-skill",
                      "path": "data/motion.csv",
                      "agentNote": "每条含可直接粘贴的 GSAP snippet；框架无关参数（时长/缓动/位移）"}
    meta["categories"] = MOTION_TAX
    for it in items:
        cat = MOTION_MAP.get(it["id"])
        if not cat:
            raise SystemExit("unmapped motion preset: " + it["id"])
        it["oldCategory"] = it["category"]
        it["category"] = cat
        it["categoryLabel"] = MOTION_TAX[cat]
    write("motion.gsap17", meta, items)
    cats = sorted({i["category"] for i in items})
    print(f"motion: {len(items)} presets -> {len(cats)} categories: {cats}")

def add_sources():
    for pack, src in {
        "icons.sets": {"skill": "Iconify collections", "repo": "https://github.com/iconify/iconify",
                       "path": "@iconify-json/<collection>",
                       "agentNote": "图标集各自保留上游许可（见每条 license）；工程接入推荐 unplugin-icons 按需内联"},
        "typography.pairings": {"skill": "ui-ux-pro-max typography", "repo": "https://github.com/nextlevelbuilder/ui-ux-pro-max-skill",
                       "path": "data/typography.csv", "agentNote": "生产环境本地托管 woff2"},
        "colors.palettes": {"skill": "ui-ux-pro-max colors", "repo": "https://github.com/nextlevelbuilder/ui-ux-pro-max-skill",
                       "path": "data/colors.csv", "agentNote": "语义色板按 token 引用，勿硬编码"},
    }.items():
        meta, items = load(pack)
        meta["source"] = src
        write(pack, meta, items)
        print("source added:", pack)

if __name__ == "__main__":
    merge_deep()
    remap_motion()
    add_sources()
