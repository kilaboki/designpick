# -*- coding: utf-8 -*-
"""Generate icon-set packs from @iconify-json data.

Reads extracted icons.json per collection, picks ~14 representative icons
(resolving aliases / fuzzy matching across naming conventions), and writes
packs/icons.<set>/pack.js registering a DP pack item of preview type svg-grid.
Run with: E:/Python313/python.exe -I scripts/gen_icons.py
"""
import json, io, os, re, sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
RAW = os.path.join(ROOT, "work", "iconraw")

# concept -> candidate icon names (tried in order; resolved via icons+aliases)
CONCEPTS = [
    ("navigation", ["menu", "hamburger-menu", "bars", "list", "text-rows"]),
    ("home", ["home", "house", "home-2", "home-5-line", "home-smile-outline", "house-2"]),
    ("search", ["search", "magnifying-glass", "search-2-line", "zoom-in", "lens", "search-circle-linear"]),
    ("settings", ["settings", "gear", "cog", "settings-2", "settings-gear", "settings-3-outline", "settings-2-line", "adjustments", "sliders-horizontal"]),
    ("user", ["user", "circle-user", "user-1-line", "user-line-duotone", "profile", "user-2-line", "person", "account"]),
    ("notifications", ["bell", "notifications", "notification-3-line", "bell-broken", "notification-sms", "alarm"]),
    ("mail", ["mail", "envelope", "mail-1-line", "email", "message", "mail-linear", "mailbox", "inbox", "at-sign"]),
    ("folder", ["folder", "folder-open", "folder-2-line", "folder-open-linear", "folders", "folder-2"]),
    ("analytics", ["bar-chart", "chart", "chart-bar", "bar-chart-2", "chart-line", "chart-line-up", "analytics", "chart-square", "window-power", "graph", "chart-2"]),
    ("favorites", ["star", "star-line", "star-linear", "star-filled", "bookmark", "favorites", "favorite"]),
    ("like", ["heart", "favorite-2", "heart-line", "heart-linear", "love", "heart-2"]),
    ("arrow-right", ["arrow-right", "arrow-forward", "arrow-right-line", "arrow-circle-right", "arrow-ios-forward", "chevron-right", "arrow-right-2", "arrow-forward"]),
    ("delete", ["trash", "delete", "trash-2", "bin", "delete-2", "trash-line-duotone", "delete-back", "trash-outline", "bin-2", "remove", "trash-3"]),
    ("edit", ["edit", "pencil", "pencil-line", "edit-2", "compose", "pen", "edit-2-squared", "edit-line", "write", "pencil-2", "edit-square", "edit-document"]),
    ("eye", ["eye", "visibility", "view", "eye-line", "viewshow", "eye-outline", "show"]),
    ("lock", ["lock", "padlock", "lock-2", "lock-line", "security", "password", "lock-keyhole", "shield-lock"]),
    ("refresh", ["refresh", "repeat", "sync", "reload", "refresh-2", "arrow-path", "cycle", "arrow-swap", "arrow-repeat"]),
    ("plus", ["plus", "add", "add-line", "circle-plus", "plus-circle", "add-circle", "plus-bold", "add-square"]),
]

# brand set uses fixed logos instead of UI concepts
BRAND_SET = {
    "simple-icons": ["github", "figma", "apple", "google", "openai", "wechat", "alipay", "tiktok", "x", "notion", "vercel", "nodedotjs", "stripe", "discord"],
    "svg-spinners": ["12-dots-scale-rotate", "3-dots-bounce", "3-dots-fade", "3-dots-scale", "bars-scale", "blocks-wave", "bouncing-ball", "clock", "gooey-balls-1", "pulse", "pulse-ring", "tadpole", "wifi", "90-ring"],
}

SET_META = {
    "lucide": dict(
        id="lucide", name="Lucide", style="Linear 24×2 · stroke 2px", license="ISC",
        repo="lucide-icons/lucide", install="npm i lucide-react  (or lucide for vanilla)",
        gallery="https://lucide.dev/icons", count="1,600+",
        blurb="社区维护的 Feather 继任者，现代 SaaS 默认选择，全站一套即可覆盖绝大多数语义。",
        usage="Feather 继任者；组件库（shadcn 等）事实标准。",
        rules=["统一 strokeWidth=2，特殊需求整体改 stroke 值而非个别图标", "配合 size 16/20/24 三档使用"],
        pick=14,
    ),
    "tabler": dict(
        id="tabler", name="Tabler Icons", style="Outline 24×2 + Filled 双态", license="MIT",
        repo="tabler/tabler-icons", install="npm i @tabler/icons-react",
        gallery="https://tabler.io/icons", count="6,000+",
        blurb="规模最大的常用业务集合，outline/filled 同风格双态，后台/仪表盘语义覆盖最全。",
        usage="后台系统、需要 filled 选中态的场景。",
        rules=["列表默认 outline、激活态用 filled，保持同一图标两种态", "stroke 默认 2"],
        pick=14,
    ),
    "ph": dict(
        id="phosphor", name="Phosphor", style="6 字重（thin→fill）", license="MIT",
        repo="phosphor-icons/core", install="npm i @phosphor-icons/react",
        gallery="https://phosphoricons.com", count="1,500 × 6 字重",
        blurb="一套满足细线/粗线/填充/双色的弹性字重系统，深浅色与多密度界面都能保持同一调性。",
        usage="本机 ui-ux-pro-max 的默认集合（icons.csv 105 条即基于它）。",
        rules=["全站固定 1-2 个字重（如 regular + fill 表激活态）", "weight 与 size 走统一封装，不散写"],
        pick=14,
    ),
    "ri": dict(
        id="remix", name="Remix Icon", style="Line/Fill 双态 · 中性偏圆", license="Apache-2.0",
        repo="Remix-Design/RemixIcon", install="npm i remixicon  (CSS class) 或 @iconify-json/ri",
        gallery="https://remixicon.com", count="3,100+",
        blurb="中文团队出品，语义分类清晰（-line/-fill 后缀），文档与后台类项目覆盖高。",
        usage="中文产品、需要成套 -line/-fill 语义对时。",
        rules=["用 -line/-fill 后缀成对切换，不混用第三方图标补缺", "优先 system class 引入以保证风格统一"],
        pick=14,
    ),
    "heroicons": dict(
        id="heroicons", name="Heroicons", style="Outline/Solid/Mini 三态", license="MIT",
        repo="tailwindlabs/heroicons", install="npm i @heroicons/react（Tailwind 官方）",
        gallery="https://heroicons.com", count="~320",
        blurb="Tailwind Labs 官方，数量克制、质量高，小而稳，Tailwind 项目的零摩擦选择。",
        usage="Tailwind/React 项目、图标需求不多时。",
        rules=["数量少，缺语义时允许整体换集合，禁止临时混入其它库", "同一视图固定用 outline 或 solid 一种态"],
        pick=14,
    ),
    "solar": dict(
        id="solar", name="Solar Icons", style="圆润几何 · 5 变体(line/broken/circular/round/square)", license="CC-BY-4.0",
        repo="480x480/solar-icon-set", install="npm i @iconify-json/solar（或 solariconset Figma 包）",
        gallery="https://www.solaricons.antfu.me / solariconset.com", count="~9,200",
        blurb="高颜值圆润几何集合，移动端消费类产品友好；注意 CC-BY-4.0 需署名。",
        usage="C 端移动应用、颜值优先。",
        rules=["5 变体只选 1 种贯穿全站（推荐 linear）", "CC-BY 要求产品内或 README 保留署名"],
        pick=14,
    ),
    "mingcute": dict(
        id="mingcute", name="Mingcute", style="Linear/Filled 圆润", license="GPL-3.0（字体版）/ 图标集署名要求核对",
        repo="Rooling10/Mingcute（经 Iconify: mingcute:*）", install="npm i @iconify-json/mingcute",
        gallery="https://mingcute.com", count="数千 × 2 态",
        blurb="比 Lucide 圆润、比 Solar 轻盈，中文产品设计常用；商用前逐个核对许可证。",
        usage="想要柔和调性的消费类产品。",
        rules=["GPL 传染风险：内嵌 SVG 分发前核对上游 LICENSE 现状", "line/fill 二选一全站统一"],
        pick=14,
    ),
    "iconoir": dict(
        id="iconoir", name="Iconoir", style="线性 24×2 · 独立调性", license="MIT",
        repo="iconoir-icons/iconoir", install="npm i react-icons 或 @iconify-json/iconoir",
        gallery="https://iconoir.com", count="1,600+",
        blurb="想要『不像 Lucide』的差异化线性风格时的首选，MIT 且维护活跃。",
        usage="差异化品牌感的现代界面。",
        rules=["stroke 统一 1.5 或 2，全站固定一档", "缺图标优先复用同库，不混库"],
        pick=14,
    ),
    "pixelarticons": dict(
        id="pixelart", name="Pixelarticons", style="像素 16×16 栅格", license="MIT",
        repo="aaron-skrause/pixelarticons", install="npm i pixelarticons 或 @iconify-json/pixelarticons",
        gallery="https://pixelarticons.com", count="1,600+",
        blurb="像素风成套图标，复古/游戏/极客产品专用；与常规 UI 混用会破坏统一性。",
        usage="复古、游戏、终端美学产品。",
        rules=["渲染时禁用抗锯齿（image-rendering: pixelated）", "只用 16px 栅格显示，避免缩放糊边"],
        pick=14,
    ),
    "svg-spinners": dict(
        id="spinners", name="SVG Spinners", style="动效加载图标", license="MIT",
        repo="iconify-icons/svg-spinners（经 Iconify）", install="npm i @iconify-json/svg-spinners",
        gallery="https://icones.js.org/collection/svg-spinners", count="~40",
        blurb="自带 SMIL 动画的加载态图标集合，直接内联 SVG 即可动，零 JS 依赖。",
        usage="loading/进行中状态，替代自写 spinner。",
        rules=["只用于 indeterminate 进度；确定进度用 progress 组件", "reduced-motion 时换成静态提示文案"],
        pick=14, brand_like=False,
    ),
    "simple-icons": dict(
        id="brand", name="Simple Icons", style="品牌 logo 单色 24×24", license="CC0（logo 本体另受品牌规范约束）",
        repo="simple-icons/simple-icons", install="npm i simple-icons 或 @iconify-json/simple-icons",
        gallery="https://simpleicons.org", count="3,000+ 品牌",
        blurb="品牌 logo 统一源，仅用于第三方品牌标识场景，不参与功能图标体系。",
        usage="社交链接、登录方式、技术栈展示。",
        rules=["品牌色/形状不得改样；遵循各品牌自己的 logo 规范", "与功能图标分目录存放"],
        pick=14,
    ),
    "material-symbols": dict(
        id="material-symbols", name="Material Symbols", style="可变字体 · 3 风格 × 5 粗细", license="Apache-2.0",
        repo="google/material-design-icons", install="npm i @iconify-json/material-symbols 或 Google Fonts 可变字体",
        gallery="https://fonts.google.com/icons", count="5,000+",
        blurb="Google 官方可变图标：同一 icon 可调权重/填充/对称，Material 3 项目唯一正解；可变字体方式注意本地托管。",
        usage="Material 风格、需要图标粗细随字重联动时。",
        rules=["字体文件必须本地托管禁依赖 CDN", "weight/fill/grade 三轴全站定档"],
        pick=14,
    ),
}

def resolve(name, icons, aliases):
    if name in icons:
        return name
    if name in aliases:
        t = aliases[name]
        target = t["parent"] if isinstance(t, dict) else t
        if target in icons:
            return target
    return None

def pick_for(collection, concepts):
    d = json.load(open(os.path.join(RAW, collection, "icons.json"), encoding="utf-8"))
    icons, aliases = d["icons"], d.get("aliases", {})
    out, missing = [], []
    for concept, cands in concepts:
        hit = None
        for c in cands:
            r = resolve(c, icons, aliases)
            if r:
                hit = r
                break
        if not hit:  # fuzzy: substring of first candidate
            for c in cands:
                for k in icons:
                    if c in k:
                        hit = k
                        break
                if hit:
                    break
        if hit:
            body = icons[hit].get("body", "")
            # strip comments/attrs noise
            body = re.sub(r"<!--.*?-->", "", body, flags=re.S)
            out.append(dict(concept=concept, icon=hit, body=body))
        else:
            missing.append(concept)
    w, h = d.get("width", 24), d.get("height", 24)
    return out, missing, (w, h)

def js_str(s):
    return json.dumps(s, ensure_ascii=False)

def gen():
    packs_dir = os.path.join(ROOT, "packs")
    report = []
    items_js = []
    for coll, meta in SET_META.items():
        if coll in BRAND_SET:
            concepts = [(n, [n]) for n in BRAND_SET[coll]]
        else:
            concepts = CONCEPTS
        picked, missing, dims = pick_for(coll, concepts)
        picked = picked[: meta["pick"]]
        samples = []
        for p in picked:
            svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {dims[0]} {dims[1]}" width="24" height="24" fill="currentColor" aria-hidden="true">{p["body"]}</svg>'
            samples.append(dict(label=p["concept"], icon=p["icon"], svg=svg))
        entry = dict(
            id=meta["id"], name=meta["name"], style=meta["style"], license=meta["license"],
            repo=meta["repo"], install=meta["install"], gallery=meta["gallery"], count=meta["count"],
            blurb=meta["blurb"], usage=meta["usage"], rules=meta["rules"], samples=samples,
        )
        items_js.append(json.dumps(entry, ensure_ascii=False, indent=1))
        report.append(f'{coll}: {len(samples)} icons, missing={missing}')

    body = "\n".join(items_js)
    content = (
        "// AUTO-GENERATED by scripts/gen_icons.py — icon set packs.\n"
        "// Bodies from @iconify-json collections (each set keeps its upstream license, see per-item license field).\n"
        "DP.registerPack("
        + json.dumps(dict(id="icons.sets", group="icon", groupLabel="图标系列", select="single",
                          description="12 套开源图标系列的代表图标实拍（SVG 本体内联，离线可看）",
                          version="1"), ensure_ascii=False)
        + ", [\n" + ",\n".join(items_js) + "\n]);\n"
    )
    os.makedirs(os.path.join(packs_dir, "icons.sets"), exist_ok=True)
    io.open(os.path.join(packs_dir, "icons.sets", "pack.js"), "w", encoding="utf-8").write(content)
    print("\n".join(report))
    print("written packs/icons.sets/pack.js", len(content) // 1024, "KB")

if __name__ == "__main__":
    gen()
