# -*- coding: utf-8 -*-
"""v2 engine patch for dp-core.js: dimension registry + single-file DESIGN.md
export with timestamp title, skill pointers, embedded tokens. Run once."""
import io, os

p = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets", "dp-core.js")
s = io.open(p, encoding="utf-8").read()
if "registerDimensions" in s:
    raise SystemExit("already patched")

# ---------- dimension registry ----------
s = s.replace(
    'const packs = new Map();',
    '''const dims = new Map();        // dimension id -> registry entry
  const packs = new Map();''')

s = s.replace(
    'const groups = () => order.map(g => {',
    '''function registerDimensions(reg) {
    Object.entries(reg || {}).forEach(([k, v]) => dims.set(k, v));
  }
  const groups = () => order.map(g => {''')

# groups(): merge registry metadata
s = s.replace(
    '''    const ps = packs.get(g);
    return {
      name: g,
      label: ps[0].meta.groupLabel || g,
      select: ps[0].meta.select || "single",
      description: ps[0].meta.description || "",
      packs: ps.map(p => p.meta),
    };''',
    '''    const ps = packs.get(g);
    const d = dims.get(g);
    const L = o => (o && (o[lang] || o.en)) || "";
    return {
      name: g,
      label: d ? L(d.label) : (ps[0].meta.groupLabel || g),
      select: d ? d.select : (ps[0].meta.select || "single"),
      note: d ? L(d.note) : "",
      categories: (d && d.categories) || null,
      description: ps[0].meta.description || "",
      packs: ps.map(pm => pm.meta),
    };''')

# API surface
s = s.replace('window.DP = { registerPack,', 'window.DP = { registerPack, registerDimensions, dims: () => [...dims.entries()],')

# ---------- export v2 helpers ----------
s = s.replace('  /* ---------- DESIGN.md (google-labs-code/design.md format, spec v0.5) ---------- */',
'''  /* ---------- DESIGN.md (google-labs-code/design.md format, spec v0.5) ---------- */
  const stamp = () => {
    const d = new Date();
    const z2 = n => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${z2(d.getMonth() + 1)}-${z2(d.getDate())} ${z2(d.getHours())}:${z2(d.getMinutes())}`;
  };
  const packOf = it => it && (packs.get(it._group) || []).flatMap(x => x.items).find ? null : null;
  function sourceOf(it) {
    if (!it) return "";
    const pm = (packs.get(it._group) || []).map(x => x.meta).find(m => m.id === it._pack);
    const src = (pm && pm.source) || {};
    const parts = [];
    if (src.skill) parts.push("`" + src.skill + "` skill");
    if (src.path) parts.push("→ `" + (src.path.includes("<id>") ? src.path.replace("<id>", it.id.replace(/^g-|^d-|^m-|^t-|^c-/, "")) : src.path) + "`");
    if (src.repo) parts.push("upstream: " + src.repo + (src.license ? " (" + src.license + ")" : ""));
    if (it.license && it.repo && src.skill && !src.repo) parts.push("upstream: " + it.repo + " (" + it.license + ")");
    return parts.join(" · ");
  }
  function agentNoteOf(it) {
    const pm = (packs.get(it._group) || []).map(x => x.meta).find(m => m.id === it._pack);
    const src = (pm && pm.source) || {};
    let n = src.agentNote || "";
    if (n && src.path && src.path.includes("<id>")) n = n.replace(/该(风格|图标)?目录|该目录/, "对应条目目录");
    return n;
  }''')

# ---------- buildDesignMD v2 ----------
i0 = s.index("  function buildDesignMD() {")
i1 = s.index("\n  }\n", s.index("return P.join(\"\\n\");", i0)) + 5
NEW = r'''  function buildDesignMD() {
    const st = getSelected("style"), co = getSelected("color"), ty = getSelected("typography"), ic = getSelected("icon");
    const mItems = Object.values(getSelected("motion") || {});
    const r = st && st.tokens && st.tokens["--radius"];
    const P = [];
    P.push(yamlFrontmatter());
    P.push(`\n# ${lang === "zh" ? "前端设计方案" : "Frontend Design Plan"} · ${stamp()}\n`);
    P.push(lang === "zh"
      ? "> 本方案由 designpick 面板于 " + stamp() + " 选定导出。给编码智能体：按以下决策实现界面，**优先复用每条决策的 source 指针资产（本机 skill 目录或上游仓库），不要重新发明样式**；指针资产不可用时按 tokens 与说明实现。\n"
      : "> Exported from the designpick panel at " + stamp() + ". To coding agents: implement per the decisions below and **reuse each decision's source-pointer assets (local skill dir or upstream repo) instead of inventing styles**; fall back to tokens + notes when an asset is unavailable.\n");
    P.push("\n## Overview\n");
    if (st) {
      P.push(tf("dmTypoSrc", { v: sourceOf(st) }) + "\n");
      if (z(st, "tagline")) P.push(z(st, "tagline") + "\n");
      if (z(st, "description")) P.push(z(st, "description") + "\n");
      if (z(st, "keywords")) P.push(`风格关键词：${z(st, "keywords")}\n`);
      if (st.promptKeywords) P.push(`> Prompt keywords: ${st.promptKeywords}\n`);
      if (z(st, "bestFor")) P.push(`适用场景：${z(st, "bestFor")}\n`);
      if (st.era) P.push(`年代/源流：${z(st, "era") || st.era}\n`);
      if (st.deep && st.deep.checklist) P.push(`实现清单：${st.deep.checklist}\n`);
    } else P.push(t("dmNoStyle") + "\n");
    P.push("\n## Colors\n");
    if (co) { P.push(`${z(co, "name")}。${z(co, "notes") || ""}\n`); P.push(tf("dmTypoSrc", { v: sourceOf(co) }) + "\n"); P.push(t("dmColorsNote") + "\n"); }
    else if (st && (st.primaryColors || (st.palette || []).length)) P.push(`Primary: ${st.primaryColors || st.palette.map(p => p.hex + (p.label ? " " + p.label : "")).join(", ")}.\n`);
    else P.push(t("dmColorsInherit") + "\n");
    P.push("\n## Typography\n");
    if (ty) P.push(tf("dmTypo", { n: z(ty, "name"), c: z(ty, "category"), h: ty.headingFont, b: ty.bodyFont }) + "\n" + tf("dmMood", { v: z(ty, "mood") }) + "\n" + tf("dmTypoSrc", { v: sourceOf(ty) }) + "\n" + tf("dmGfonts", { u: ty.gfonts }) + "\n");
    else P.push(t("dmTypoFallback") + "\n");
    P.push("\n## Layout\n");
    P.push(st && st.cssKeywords ? tf("dmLayout", { v: st.cssKeywords }) + "\n" : t("dmLayoutFallback") + "\n");
    P.push("\n## Elevation & Depth\n");
    P.push(st && z(st, "tagline") ? z(st, "tagline") + "\n" + t("dmElev") + "\n" : t("dmElevFallback") + "\n");
    P.push("\n## Shapes\n");
    P.push(r && /px/.test(String(r)) ? tf("dmShapes", { r: String(r).split(" ")[0] }) + "\n" : t("dmShapesFallback") + "\n");
    P.push("\n## Motion & Micro-interaction\n");
    P.push(t("dmMotionRule") + "\n");
    const g = dims.get("motion");
    const catReg = (g && g.categories) || {};
    const chosen = {};
    mItems.forEach(m => { chosen[m.category] = m; });
    Object.entries(catReg).forEach(([cid, lab]) => {
      const m = chosen[cid];
      P.push(`\n### ${lab[lang] || lab.en}\n`);
      if (m) {
        P.push(`- ${lang === "zh" ? "选定" : "Selected"}：**${z(m, "name")}**`);
        P.push("- " + tf("trigD", { a: z(m, "trigger"), b: m.duration, c: m.easing + "（" + m.cubic + "）" }));
        P.push("- " + t("do") + z(m, "do"));
        P.push("- " + t("dont") + z(m, "dont"));
        P.push("- " + t("perf") + z(m, "perf"));
        P.push("- " + tf("dmTypoSrc", { v: sourceOf(m) }));
        if (m.gsap) P.push("\n```js\n" + m.gsap + "\n```");
      } else if (Object.keys(chosen).length) {
        P.push(lang === "zh" ? "- 未选定：由 agent 按整体风格自定，遵循上方全局硬规则。" : "- Not selected: agent decides within the style; obey the global rules above.");
      }
    });
    P.push("\n## Components\n");
    if (ic) {
      P.push(tf("dmIcon", { n: ic.name, s: ic.style, c: ic.count, b: ic.blurb }) + "\n");
      P.push(tf("dmTypoSrc", { v: sourceOf(ic) }) + "\n");
      P.push("- " + t("install") + ic.install + " ｜ " + t("lic") + ic.license + " ｜ " + ic.repo + "\n");
      P.push("\n" + t("dmIconSem") + "\n");
      P.push("\n| " + t("dmIconCol") + " | " + t("iconCol") + " (" + ic.name + ") |\n|---|---|");
      ic.samples.forEach(x => P.push("| " + x.label + " | `" + x.icon + "` |"));
      P.push("\n" + tf("dmIconRules", { v: ic.rules.join(" / ") }) + "\n");
    } else P.push(t("dmIconFallback") + "\n");
    if (st && st.recipe) P.push("\n" + t("dmRecipe") + "\n\n```css\n" + st.recipe + "\n```\n");
    P.push("\n## Do's and Don'ts\n");
    const dos = [], donts = [];
    if (st) {
      if (z(st, "bestFor")) dos.push(t("for") + z(st, "bestFor"));
      zlist(st, "avoid").forEach(a => donts.push(String(a)));
      zlist(st, "use").forEach(u => dos.push(u));
    }
    if (st && st.deep && st.deep.avoid) donts.push(String(st.deep.avoid));
    if (st && st.deep && st.deep.bestFor) dos.push(t("for") + st.deep.bestFor);
    dos.push(t("dos1")); dos.push(t("dos2"));
    donts.push(t("dnt1")); donts.push(t("dnt2")); donts.push(t("dnt3"));
    P.push(dos.map(x => "- ✅ " + x).join("\n") + "\n" + donts.map(x => "- ❌ " + x).join("\n") + "\n");
    P.push("\n<details><summary>" + (lang === "zh" ? "机读 tokens（design-tokens.json）" : "Machine-readable tokens (design-tokens.json)") + "</summary>\n\n```json\n" + JSON.stringify(buildTokens(), null, 2) + "\n```\n\n</details>\n");
    return P.join("\n");
  }
'''
s = s[:i0] + NEW + s[i1:]

# T dict: add new keys
s = s.replace('trigD: "触发：{a} ｜ 时长：{b} ｜ 缓动：{c}", tierSuffix: "档",',
              'trigD: "触发：{a} ｜ 时长：{b} ｜ 缓动：{c}", tierSuffix: "档",\n      dmTypoSrc: "来源：{v}",')
s = s.replace('trigD: "Trigger: {a} ｜ Duration: {b} ｜ Easing: {c}", tierSuffix: "",',
              'trigD: "Trigger: {a} ｜ Duration: {b} ｜ Easing: {c}", tierSuffix: "",\n      dmTypoSrc: "Source: {v}",')

io.open(p, "w", encoding="utf-8").write(s)
print("v2 core patched")
