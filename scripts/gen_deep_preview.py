# -*- coding: utf-8 -*-
"""Generate simplified live-preview CSS for the 89 deep styles from their
dataset fields (primaryColors/secondaryColors hex + Design System Variables),
so every style card renders the same demo component (consistency).
Injects preview:{type:'live-css', css, generated:true} into
packs/styles.deep/pack.js items. Idempotent.
Run: E:/Python313/python.exe -I scripts/gen_deep_preview.py
"""
import io, os, json, re

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
P = os.path.join(ROOT, "packs", "styles.deep", "pack.js")
DEC = json.JSONDecoder()

HEX = re.compile(r"#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b")

def lum(h):
    h = h.lstrip("#")
    if len(h) == 3: h = "".join(c * 2 for c in h)
    r, g, b = (int(h[i:i+2], 16) for i in (0, 2, 4))
    return 0.2126 * r + 0.7152 * g + 0.0722 * b

def pick_hexes(text, want_dark_first=True):
    """return (bg, fg, accent) from a colors text"""
    hx = HEX.findall(text or "")
    if not hx:
        return None
    dark = [h for h in hx if lum(h) < 110]
    light = [h for h in hx if lum(h) >= 200]
    mid = [h for h in hx if 110 <= lum(h) < 200]
    accent = None
    # accent = most saturated color
    def sat(h):
        h = h.lstrip("#")
        if len(h) == 3: h = "".join(c*2 for c in h)
        r, g, b = (int(h[i:i+2], 16) for i in (0, 2, 4))
        return max(r, g, b) - min(r, g, b)
    if hx:
        accent = max(hx, key=sat)
    bg = (light[0] if light else (mid[0] if mid else "#F5F5F4"))
    fg = dark[0] if dark else "#1C1917"
    if lum(bg) < 110:  # dark style
        bg, fg = dark[0], (light[0] if light else "#F3F1FF")
    return bg, fg, accent

def parse_vars(dv):
    out = {}
    for m in re.finditer(r"--([\w-]+)\s*:\s*([^,]+(?:,[^,)]*(?=\s+--|$))?)", dv or ""):
        out[m.group(1)] = m.group(2).strip()
    return out

TEXTURE_RULES = [
    # (keyword detectors over name+keywords+effects, extra css builder w)
    (lambda t: any(k in t for k in ["glassmorphism", "frosted", "backdrop", "玻璃"]),
     lambda w: f"{w} .card, {w} .panel {{ backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px); background: rgba(255,255,255,.55); }}"),
    (lambda t: any(k in t for k in ["brutalism", "brutalist", "hard shadow", "thick border", "粗黑", "neo-brutal"]),
     lambda w: f"{w} .card, {w} .panel, {w} .btn {{ border: 3px solid #000; box-shadow: 5px 5px 0 #000; border-radius: 0; }}"),
    (lambda t: "neumorphism" in t or "soft ui" in t or "软拟" in t,
     lambda w: f"{w} .card, {w} .panel {{ box-shadow: -6px -6px 14px rgba(0,0,0,.08), 6px 6px 14px rgba(0,0,0,.10); border: none; }} {w} .btn {{ box-shadow: -3px -3px 8px rgba(0,0,0,.08), 3px 3px 8px rgba(0,0,0,.10); border: none; }}"),
    (lambda t: any(k in t for k in ["terminal", "monospace", "crt", "scanline", "cli"]),
     lambda w: f"{w} {{ font-family: ui-monospace, monospace; }} {w} .stage {{ background-image: repeating-linear-gradient(0deg, rgba(255,255,255,.04) 0 1px, transparent 1px 3px); }}"),
    (lambda t: any(k in t for k in ["clay", "claymorphism", "puffy", "黏土"]),
     lambda w: f"{w} .card, {w} .panel {{ border-radius: 28px; box-shadow: inset 0 -6px 12px rgba(0,0,0,.08), 0 10px 20px rgba(0,0,0,.10); }}"),
    (lambda t: any(k in t for k in ["gradient", "aurora", "mesh", "vaporwave", "synthwave", "chromatic", "holographic"]),
     lambda w: f"{w} .deco {{ background: linear-gradient(120deg, var(--accent), #a855f7, #22d3ee); filter: blur(30px); opacity: .5; }}"),
    (lambda t: any(k in t for k in ["pixel", "8-bit", "arcade", "retro-gaming"]),
     lambda w: f"{w} {{ image-rendering: pixelated; }} {w} .card, {w} .panel, {w} .btn {{ border-radius: 0; border-width: 2px; }}"),
    (lambda t: any(k in t for k in ["serif", "editorial", "japanese", "e-ink", "eink", "纸"]),
     lambda w: f"{w} .card-title, {w} .brand {{ font-family: Georgia, 'Noto Serif SC', serif; }}"),
    (lambda t: any(k in t for k in ["minimal", "swiss", "flat", "clean", "whitespace"]),
     lambda w: f"{w} .card, {w} .panel {{ box-shadow: none; border: 1px solid var(--border); }} {w} .deco {{ display: none; }}"),
    (lambda t: any(k in t for k in ["neon", "cyberpunk", "glow", "hud"]),
     lambda w: f"{w} .stat-value {{ text-shadow: 0 0 12px var(--accent); }} {w} .badge {{ box-shadow: 0 0 8px var(--accent); }}"),
]

def gen_css(it):
    sid = it["id"]
    wrap = f'.dpdemo[data-style="{sid}"]'
    cols = pick_hexes(it.get("primaryColors", "") + " " + it.get("secondaryColors", ""))
    bg, fg, accent = cols if cols else ("#F5F5F4", "#1C1917", "#3667C8")
    v = parse_vars(it.get("designVars", ""))
    radius = v.get("border-radius") or "8px"
    m = re.search(r"\d+px", radius)
    radius = m.group(0) if m else "8px"
    shadow = v.get("shadow") or "none"
    if not re.match(r"^(none|-?\d)", shadow.strip()):
        shadow = "none"
    fwn = v.get("font-weight") or ""
    fw = re.search(r"\d{3}", fwn)
    fw = fw.group(0) if fw else ("700" if any(k in (it.get("keywords","")+it.get("name","")).lower() for k in ["bold","brutal","loud","kinetic","maximalism","neo-brutalism","y2k","arcade","retro"]) else "600")
    dark = lum(bg) < 110
    surface = "#FFFFFF" if not dark else "rgba(255,255,255,.06)"
    muted = "rgba(0,0,0,.55)" if not dark else "rgba(255,255,255,.6)"
    border = "rgba(0,0,0,.14)" if not dark else "rgba(255,255,255,.18)"
    on_accent = "#FFFFFF" if accent and lum(accent) < 150 else "#1C1917"
    eff = (it.get("effects") or "").lower()
    anim = "none"
    if any(k in eff for k in ["glow", "neon", "animated", "parallax", "drift"]):
        anim = f"{wrap} .deco {{ animation: {sid}-drift 14s ease-in-out infinite alternate; }} @keyframes {sid}-drift {{ to {{ transform: translate(4%,-4%); }} }}"
    tex = ""
    hay = " ".join([it.get("name", ""), it.get("styleId", ""), it.get("keywords", ""), it.get("effects", ""), it.get("cssKeywords", "")]).lower()
    for det, build in TEXTURE_RULES:
        if det(hay):
            tex += build(wrap) + "\n"
    css = f"""{wrap} {{ --bg: {bg}; --fg: {fg}; --muted: {muted}; --surface: {surface}; --border: {border}; --accent: {accent}; --accent-fg: {on_accent}; --ok: #16a34a; --warn: #d97706; --err: #dc2626; --radius: {radius}; --shadow: {shadow}; }}
{wrap} .stat-value {{ font-weight: {fw}; }}
{wrap} .btn-primary {{ background: {accent}; color: {on_accent}; box-shadow: {shadow}; }}
{wrap} .card, {wrap} .panel {{ box-shadow: {shadow}; }}
{tex}{anim}"""
    return css.strip()

def main():
    src = io.open(P, encoding="utf-8").read()
    body = src[src.index("DP.registerPack(") + 16:].rstrip().rstrip(";").rstrip(")")
    meta, idx = DEC.raw_decode(body)
    items, _ = DEC.raw_decode(body[idx:].lstrip().lstrip(",").lstrip())
    for it in items:
        it["preview"] = {"type": "live-css", "css": gen_css(it), "generated": True}
    out = src[:src.index("DP.registerPack(")] + "DP.registerPack(" + json.dumps(meta, ensure_ascii=False) + ",\n[\n"
    out += ",\n".join(json.dumps(i, ensure_ascii=False) for i in items) + "\n]);\n"
    io.open(P, "w", encoding="utf-8").write(out)
    print(f"generated previews for {len(items)} deep items")

if __name__ == "__main__":
    main()
