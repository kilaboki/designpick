/* designpick core — pack registry, selection state, export engine.
 * Zero dependencies. Works from file:// and from any static server.
 * UI layer talks to this API only:
 *   DP.registerPack(meta, items)          packs self-register on script exec
 *   DP.load(SOURCES, done)                injects pack.js files (file:// safe)
 *   DP.groups() / DP.items(g) / DP.item(g,id)
 *   DP.getSelected(g)                     single -> item|null; single-per-category -> {cat:item}
 *   DP.choose(g, itemId)                  toggles respecting select mode; fires listeners
 *   DP.clear() / DP.hasSelection()
 *   DP.subscribe(fn)                      change listener
 *   DP.exportPlan() -> {md, tokens, css}  the AI-consumable design plan
 *   DP.download(filename, text, mime)
 */
(function () {
  const dims = new Map();        // dimension id -> registry entry
  const packs = new Map();     // groupId -> [{meta, items}] (multiple packs may share a group)
  const order = [];            // group insertion order
  const listeners = new Set();
  const LS_KEY = "designpick.selection.v1";
  const LS_LANG = "designpick.lang";
  const detectLang = () => {
    try {
      const saved = localStorage.getItem(LS_LANG);
      if (saved === "zh" || saved === "en") return saved;
    } catch (e) {}
    try {
      const nav = (typeof navigator !== "undefined" && (navigator.language || (navigator.languages || [])[0])) || "";
      const env = (typeof process !== "undefined" && process.env && (process.env.LANG || process.env.LANGUAGE || process.env.LC_ALL)) || "";
      const intl = (typeof Intl !== "undefined" && Intl.DateTimeFormat().resolvedOptions().language) || "";
      return /^zh/i.test(nav || env || intl) ? "zh" : "en";
    } catch (e) { return "en"; }
  };
  let lang = detectLang();
  let sel = {};                // group -> itemId | {category:itemId}

  function registerPack(meta, items) {
    if (!meta || !meta.group || !Array.isArray(items)) {
      console.error("[designpick] bad pack", meta);
      return;
    }
    if (!packs.has(meta.group)) { packs.set(meta.group, []); order.push(meta.group); }
    items.forEach(it => { it._pack = meta.id; it._group = meta.group; });
    packs.get(meta.group).push({ meta, items });
  }

  function load(sources, done) {
    let pending = sources.length;
    if (!pending) return done && done();
    sources.forEach(src => {
      const s = document.createElement("script");
      s.src = src;
      s.onload = () => { if (--pending === 0 && done) done(); };
      s.onerror = () => { console.error("[designpick] pack failed:", src); if (--pending === 0 && done) done(); };
      document.head.appendChild(s);
    });
  }

  function registerDimensions(reg) {
    Object.entries(reg || {}).forEach(([k, v]) => dims.set(k, v));
  }
  const groups = () => order.map(g => {
    const ps = packs.get(g);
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
    };
  });

  const items = g => (packs.get(g) || []).flatMap(p => p.items);
  const item = (g, id) => items(g).find(i => i.id === id) || null;

  function defaultsFromState() { try { sel = JSON.parse(localStorage.getItem(LS_KEY)) || {}; } catch (e) { sel = {}; } }
  function persist() { try { localStorage.setItem(LS_KEY, JSON.stringify(sel)); } catch (e) { /* private mode */ } }
  function fire() { persist(); listeners.forEach(fn => fn()); }
  const subscribe = fn => { listeners.add(fn); return () => listeners.delete(fn); };

  function getSelected(g) {
    const mode = (packs.get(g) && packs.get(g)[0].meta.select) || "single";
    const v = sel[g];
    if (mode !== "single-per-category") {
      return v ? item(g, v) : null;
    }
    const out = {};
    // re-bucket by the item's CURRENT category: persisted keys may predate a taxonomy remap
    if (v && typeof v === "object") Object.keys(v).forEach(c => { const it = item(g, v[c]); if (it) out[it.category || "default"] = it; });
    return out;
  }

  function choose(g, itemId) {
    const mode = (packs.get(g) && packs.get(g)[0].meta.select) || "single";
    const it = item(g, itemId);
    if (!it) return;
    if (mode === "single") {
      sel[g] = sel[g] === itemId ? null : itemId;
      if (!sel[g]) delete sel[g];
    } else if (mode === "single-per-category") {
      const cat = it.category || "default";
      const cur = sel[g] || (sel[g] = {});
      Object.keys(cur).forEach(k => { const it = item(g, cur[k]); if (it && (it.category || "default") === cat && k !== cat) delete cur[k]; });
      cur[cat] = cur[cat] === itemId ? null : itemId;
      if (!cur[cat]) delete cur[cat];
      if (!Object.keys(cur).length) delete sel[g];
    } else { // multi
      const set = new Set(sel[g] || []);
      set.has(itemId) ? set.delete(itemId) : set.add(itemId);
      if (set.size) sel[g] = [...set]; else delete sel[g];
    }
    fire();
  }

  function clear() { sel = {}; fire(); }
  function reload() { defaultsFromState(); fire(); }
  function setLang(l) {
    if (l === "zh" || l === "en") { lang = l; try { localStorage.setItem(LS_LANG, l); } catch (e) {} }
    else { lang = detectLang(); try { localStorage.removeItem(LS_LANG); } catch (e) {} }
    fire();
  }
  const getLang = () => lang;
  const hasSelection = () => Object.keys(sel).length > 0;

  /* ---------- export ---------- */
  const esc = s => String(s == null ? "" : s).trim();
  // zh-first field access: item.zh may hold Chinese overrides for human-readable fields
  const z = (it, f) => (lang === "zh" && it && it.zh && it.zh[f] != null && it.zh[f] !== "") ? it.zh[f] : (it ? it[f] : "");
  const zlist = (it, f) => {
    const v = z(it, f);
    if (Array.isArray(v)) return v;
    if (v && typeof v === "object") return Object.keys(v).sort((a, b) => +a - +b).map(k => v[k]);
    return v ? [v] : [];
  };

  const T = {
    zh: {
      title: "# 前端设计方案 / Design Plan",
      intro: "> 由 designpick 面板导出于 {d}。这是给 AI 编码智能体（Claude Code / Codex / Cursor / ZCode 等）的设计实施契约：实现界面时必须遵循以下风格、动效、图标、字体与配色决策。",
      sum: "## 0. 一句话摘要",
      styleSec: "## 1. 视觉风格：", motionSec: "## 2. 动效规范（{n} 类）", iconSec: "## 3. 图标系列：",
      typoSec: "## 4. 字体搭配：", colorSec: "## 5. 配色方案：", engSec: "## 6. 工程验收底线（不论上面选了什么都必须满足）",
      tone: "定调：", era: "年代/源流：", cx: "复杂度：", kw: "关键词：", pc: "主色：", sc: "辅助色：",
      fx: "效果与动效基调：", for: "适用：", avoid: "不适用/回避：", note: "注意：", feats: "风格特征：",
      pal: "色板：", prompt: "AI prompt 关键词（可直接用于生图/文案上下文）：", cssk: "CSS/技术要点：",
      chk: "实现清单：", recipe: "关键 CSS 配方：", vars: "设计变量（CSS custom properties）：",
      modes: "明暗模式：light {a} / dark {b} / 移动端 {c} / 无障碍 {d}",
      nfonts: "风格原生字体（可选）：", nfontsTip: "（正式项目以字体搭配章节为准）",
      trig: "触发：", dur: "时长：", ease: "缓动：", do: "要点：", dont: "禁忌：", perf: "性能注记：", fw: "框架注意：",
      motionRule: "全局硬规则：只动画 transform/opacity（禁 width/height/margin 动画）；所有动效尊重 `prefers-reduced-motion`；弹层/过渡 0.2~0.3s。",
      style: "风格：", count: "数量：", lic: "许可：", install: "安装：", gallery: "画廊：", pos: "定位：",
      rules: "使用规则：", mapping: "代表图标映射（语义 → {n} 图标名）：", sem: "语义", iconCol: "图标",
      iconRule: "图标纪律：SVG 本地托管（禁依赖 CDN，断网会退化成方框）；禁 emoji 当图标；图标按钮必须有可访问名称（aria-label 或 tooltip）；全站只用这一套图标系。",
      heading: "标题：", body: "正文：", category: "类别：", mood: "气质：", notes: "注记：",
      gfonts: "Google Fonts：", gfontsTip: "（生产环境建议本地托管 woff2）", tw: "Tailwind 配置：",
      valHead: "值",
      eng1: "图标/字体本地托管，禁止运行时依赖境外 CDN；", eng2: "动效只用 transform/opacity，支持 `prefers-reduced-motion`；",
      eng3: "文本对比度 ≥ 4.5:1，可点击元素有可见 focus 态；", eng4: "风格一致性优先于图标数量：宁可少图标，也不混用两套图标系；",
      eng5: "用兜底默认值掩盖配置缺失是缺陷（错误要暴露，不要静默降级）。",
      footer: "导出器：designpick（本文件的机读版见 tokens.json）",
      pStyle: "视觉风格用「{v}」", pMotion: "动效整体走 {v}", pIcon: "图标统一用 {v}", pTypo: "字体用 {v}", pColor: "配色以「{v}」方案为准",
      dmNoStyle: "未选择风格——仅应用下方 tokens。", dmColorsNote: "全部语义色值已声明在 front matter 的 colors 组；引用 token，不要硬编码 hex。",
      dmColorsInherit: "颜色沿用所选风格的默认值。",
      dmTypo: "搭配「{n}」（{c}）：标题字体 **{h}**，正文字体 **{b}**。", dmMood: "气质：{v}。",
      dmGfonts: "Google Fonts: {u} —— 生产环境请本地托管 woff2（禁止运行时依赖 CDN）。",
      dmTypoFallback: "使用 front matter 的 typography 组；全站最多一套标题字体 + 一套正文字体。",
      dmLayout: "布局与密度要点：{v}", dmLayoutFallback: "工具类产品用高密度网格，营销页留白充分；只用一套间距刻度。",
      dmElev: "（阴影/模糊/层级严格跟随上述风格；不得混用两套高度体系）",
      dmElevFallback: "单一 elevation 阶梯；仅在深度表达层级处使用阴影。",
      dmShapes: "圆角跟随风格 token（sm 4px / md {r}）；同一视图内禁混圆角与直角。", dmShapesFallback: "全站只用一套圆角刻度。",
      dmMotionRule: "所有动画只允许 transform/opacity（禁 width/height/margin 动画）。必须尊重 `prefers-reduced-motion`：跳过非必要动效并直接渲染终态。弹层与路由转场控制在 0.2–0.6s。",
      dmMotionFallback: "默认刻度：悬停反馈 150–250ms，入场显现 300–500ms，路由转场 200–600ms，缓动统一 ease-out 系。",
      dmIcon: "图标体系：**{n}**（{s}，{c}）。{b}", dmIconSem: "语义映射（装饰性图标 aria-hidden；无可见文字的语义图标须给文本替代；可交互图标按钮须有可访问名称）：",
      dmIconCol: "场景", dmIconRules: "规则：{v}。图标必须本地托管 SVG，禁运行时 CDN。",
      dmIconFallback: "全站只用一套图标系；纯图标按钮必须有可访问名称。",
      dmRecipe: "关键表面 CSS 配方：", dmDontsNote: "",
      dos1: "全产品只保留一种风格、一套图标、一个圆角/高度体系。", dos2: "所有设计值以 front matter token 暴露；组件内禁魔数。",
      dnt1: "禁 emoji 当图标；禁混用图标系。", dnt2: "禁动画布局属性（width/height/margin）；禁无 reduced-motion 回退的动效。",
      dnt3: "禁用掩盖配置缺失的静默兜底；错误要如实暴露。",
      trigD: "触发：{a} ｜ 时长：{b} ｜ 缓动：{c}", tierSuffix: "档",
      dmTypoSrc: "来源：{v}",
    },
    en: {
      title: "# Frontend Design Plan",
      intro: "> Exported by designpick on {d}. This is a design implementation contract for coding agents (Claude Code / Codex / Cursor / ZCode…): the UI must follow the style, motion, icon, type and color decisions below.",
      sum: "## 0. Summary",
      styleSec: "## 1. Visual Style: ", motionSec: "## 2. Motion Spec ({n} categories)", iconSec: "## 3. Icon Set: ",
      typoSec: "## 4. Typography: ", colorSec: "## 5. Color System: ", engSec: "## 6. Engineering Baseline (always applies)",
      tone: "Tone: ", era: "Era/origin: ", cx: "Complexity: ", kw: "Keywords: ", pc: "Primary colors: ", sc: "Secondary colors: ",
      fx: "Effects & motion tone: ", for: "Best for: ", avoid: "Avoid: ", note: "Watch out: ", feats: "Style features:",
      pal: "Palette: ", prompt: "AI prompt keywords (reuse verbatim for image/copy contexts): ", cssk: "CSS/technical notes: ",
      chk: "Implementation checklist: ", recipe: "Key CSS recipe: ", vars: "Design variables (CSS custom properties):",
      modes: "Modes: light {a} / dark {b} / mobile {c} / a11y {d}",
      nfonts: "Native style fonts (optional): ", nfontsTip: " (typography section wins for production)",
      trig: "Trigger: ", dur: "Duration: ", ease: "Easing: ", do: "Do: ", dont: "Don't: ", perf: "Perf: ", fw: "Framework notes: ",
      motionRule: "Global rules: animate transform/opacity only (never width/height/margin); respect `prefers-reduced-motion`; overlays/transitions 0.2–0.3s.",
      style: "Style: ", count: "Count: ", lic: "License: ", install: "Install: ", gallery: "Gallery: ", pos: "Positioning: ",
      rules: "Usage rules:", mapping: "Semantic mapping (context → {n} icon):", sem: "Context", iconCol: "Icon",
      iconRule: "Icon discipline: self-hosted SVG (no runtime CDN); no emoji as icons; icon buttons need accessible names; one icon family across the product.",
      heading: "Heading: ", body: "Body: ", category: "Category: ", mood: "Mood: ", notes: "Notes: ",
      gfonts: "Google Fonts: ", gfontsTip: " (self-host woff2 in production)", tw: "Tailwind config:",
      valHead: "Value",
      eng1: "Self-host icons/fonts; no runtime CDN dependency;", eng2: "Animate transform/opacity only; support `prefers-reduced-motion`;",
      eng3: "Text contrast ≥ 4.5:1; visible focus states on interactive elements;", eng4: "Consistency beats coverage: fewer icons over mixed icon families;",
      eng5: "Never hide missing config behind silent fallbacks; surface exact errors.",
      footer: "Exporter: designpick (machine-readable version: tokens.json)",
      pStyle: "Visual style: \"{v}\"", pMotion: "Motion at {v} tier", pIcon: "Icons: {v}", pTypo: "Type: {v}", pColor: "Palette: \"{v}\"",
      dmNoStyle: "No style selected — apply only the tokens below.", dmColorsNote: "All semantic color values are declared in the front matter colors group; reference tokens instead of hard-coding hex.",
      dmColorsInherit: "Colors inherit the selected style defaults.",
      dmTypo: "Pairing \"{n}\" ({c}): headings in **{h}**, body in **{b}**.", dmMood: "Mood: {v}.",
      dmGfonts: "Google Fonts: {u} — self-host the woff2 files in production (no runtime CDN dependency).",
      dmTypoFallback: "Use the front matter typography group; one display family and one text family maximum.",
      dmLayout: "Grid & density cues: {v}", dmLayoutFallback: "Dense grids for tools, generous whitespace for marketing; keep a single spacing scale.",
      dmElev: "(derive shadows/blur/stacking strictly from the style above; do not mix elevation systems)",
      dmElevFallback: "Single elevation ladder; shadows only where depth conveys hierarchy.",
      dmShapes: "Corner radius follows the style token (sm 4px / md {r}); never mix rounded and sharp corners in one view.", dmShapesFallback: "One radius scale across the whole product.",
      dmMotionRule: "All animation must be transform/opacity only (never width/height/margin). Respect `prefers-reduced-motion`: skip non-essential motion and render the final state immediately. Overlays and route transitions stay within 0.2–0.6s.",
      dmMotionFallback: "Default scale: hover feedback 150–250ms, reveals 300–500ms, route transitions 200–600ms, all eased `ease-out` family.",
      dmIcon: "Icon system: **{n}** ({s}, {c}). {b}", dmIconSem: "Semantic mapping (decorative icons: aria-hidden; meaningful icons without visible text: provide a text alternative; interactive icon buttons need an accessible name):",
      dmIconCol: "Context", dmIconRules: "Rules: {v}. Icons must be self-hosted SVG, no runtime CDN.",
      dmIconFallback: "Pick one icon family for the whole product; icon-only buttons need accessible names.",
      dmRecipe: "Key CSS recipe for primary surfaces:", dmDontsNote: "",
      dos1: "Keep one style, one icon set, one radius/elevation system across the product.", dos2: "Expose every design value as the front-matter token; no magic numbers in components.",
      dnt1: "No emoji as icons; no mixing icon families.", dnt2: "No animating layout properties (width/height/margin); no motion without reduced-motion fallback.",
      dnt3: "No silent fallbacks that hide missing config; surface exact errors.",
      trigD: "Trigger: {a} ｜ Duration: {b} ｜ Easing: {c}", tierSuffix: "",
      dmTypoSrc: "Source: {v}",
    },
  };
  const t = k => (T[lang] && T[lang][k] != null) ? T[lang][k] : T.en[k];
  const tf = (k, map) => Object.entries(map).reduce((a, [r, v]) => a.split("{" + r + "}").join(String(v)), t(k));

  function summaryLine() {
    const parts = [];
    const st = getSelected("style"); if (st) parts.push(tf("pStyle", {v: z(st, "name")}));
    const mo = Object.values(getSelected("motion") || {});
    if (mo.length) parts.push(tf("pMotion", {v: mo.map(m => z(m, "tier")).join("/")}));
    const ic = getSelected("icon"); if (ic) parts.push(tf("pIcon", {v: ic.name}));
    const ty = getSelected("typography"); if (ty) parts.push(tf("pTypo", {v: ty.headingFont + " + " + ty.bodyFont}));
    const co = getSelected("color"); if (co) parts.push(tf("pColor", {v: z(co, "name")}));
    return parts.join(lang === "zh" ? "；" : "; ") + (lang === "zh" ? "。" : ".");
  }

  function buildMD() {
    const L = [];
    const d = new Date().toISOString().slice(0, 10);
    L.push(t("title"));
    L.push("");
    L.push(tf("intro", {d}));
    L.push("");
    L.push(t("sum"));
    L.push("");
    L.push(esc(summaryLine()));
    L.push("");

    const st = getSelected("style");
    if (st) {
      L.push(t("styleSec") + z(st, "name"));
      L.push("");
      if (z(st, "tagline")) L.push("**" + t("tone") + "** " + z(st, "tagline"));
      if (z(st, "description")) L.push("\n" + z(st, "description"));
      if (st.era) L.push("\n- " + t("era") + (z(st, "era") || st.era));
      if (st.complexity) L.push("- " + t("cx") + st.complexity);
      if (z(st, "keywords")) L.push("- " + t("kw") + z(st, "keywords"));
      if (st.primaryColors) L.push("- " + t("pc") + st.primaryColors);
      if (st.secondaryColors) L.push("- " + t("sc") + st.secondaryColors);
      if (z(st, "effects")) L.push("- " + t("fx") + z(st, "effects"));
      if (z(st, "bestFor")) L.push("- " + t("for") + z(st, "bestFor"));
      if (typeof z(st, "avoid") === "string" && z(st, "avoid")) L.push("- " + t("avoid") + z(st, "avoid"));
      if (zlist(st, "use").length) L.push("- " + t("for") + "\n" + zlist(st, "use").map(x => "  - " + x).join("\n"));
      if (zlist(st, "avoid").length) L.push("- " + t("note") + "\n" + zlist(st, "avoid").map(x => "  - " + x).join("\n"));
      if ((st.features || []).length) {
        L.push("\n**" + t("feats") + "**");
        st.features.forEach(f => L.push("- " + f.t + "：" + f.d));
      }
      if ((st.palette || []).length) L.push("\n**" + t("pal") + "** " + st.palette.map(p => "`" + p.hex + "`" + (p.label ? " (" + p.label + ")" : "")).join(" "));
      if (st.promptKeywords) L.push("\n**" + t("prompt") + "**\n\n> " + st.promptKeywords);
      if (st.cssKeywords) L.push("\n**" + t("cssk") + "** " + st.cssKeywords);
      if (st.checklist) L.push("\n**" + t("chk") + "** " + st.checklist);
      if (st.recipe) L.push("\n**" + t("recipe") + "**\n\n```css\n" + st.recipe + "\n```");
      if (Object.keys(st.tokens || {}).length) {
        L.push("\n**" + t("vars") + "**\n\n```css\n:root {\n" + Object.entries(st.tokens).map(([k, v]) => "  " + k + ": " + v + ";").join("\n") + "\n}\n```");
      }
      if (st.lightMode) L.push("\n- " + tf("modes", {a: st.lightMode, b: st.darkMode || "", c: st.mobile || "", d: st.accessibility || ""}));
      if ((st.fonts || []).length) L.push("- " + t("nfonts") + st.fonts.join(", ") + t("nfontsTip"));
      L.push("");
    }

    const mitems = Object.values(getSelected("motion") || {});
    if (mitems.length) {
      L.push(tf("motionSec", {n: mitems.length}));
      L.push("");
      mitems.forEach(m => {
        L.push("### " + z(m, "category") + " — " + z(m, "tier") + " " + t("tierSuffix"));
        L.push("");
        L.push("- " + tf("trigD", {a: z(m, "trigger"), b: m.duration, c: m.easing + (m.cubic ? "（" + m.cubic + "）" : "")}));
        L.push("- " + t("do") + z(m, "do"));
        L.push("- " + t("dont") + z(m, "dont"));
        L.push("- " + t("perf") + z(m, "perf"));
        if (m.gsap) L.push("\n```js\n" + m.gsap + "\n```");
        if (z(m, "framework")) L.push("\n" + t("fw") + z(m, "framework"));
        L.push("");
      });
      L.push(t("motionRule") + "\n");
    }

    const ic = getSelected("icon");
    if (ic) {
      L.push(t("iconSec") + ic.name);
      L.push("");
      L.push("- " + t("style") + ic.style + " ｜ " + t("count") + ic.count + " ｜ " + t("lic") + ic.license);
      L.push("- " + t("install") + ic.install + " ｜ " + t("gallery") + "：<" + ic.gallery + ">");
      L.push("- " + t("pos") + ic.blurb);
      L.push("\n**" + t("rules") + "**\n" + ic.rules.map(r => "- " + r).join("\n"));
      L.push("\n**" + tf("mapping", {n: ic.name}) + "**\n");
      L.push("| " + t("sem") + " | " + t("iconCol") + " |");
      L.push("|---|---|");
      ic.samples.forEach(s => L.push("| " + s.label + " | `" + s.icon + "` |"));
      L.push("\n" + t("iconRule") + "\n");
    }

    const ty = getSelected("typography");
    if (ty) {
      L.push(t("typoSec") + z(ty, "name"));
      L.push("");
      L.push("- " + t("heading") + ty.headingFont + " ｜ " + t("body") + ty.bodyFont + " ｜ " + t("category") + z(ty, "category"));
      L.push("- " + t("mood") + z(ty, "mood") + " ｜ " + t("for") + z(ty, "bestFor"));
      if (z(ty, "notes")) L.push("- " + t("notes") + z(ty, "notes"));
      if (ty.gfonts) L.push("\n**" + t("gfonts") + "** " + ty.gfonts + t("gfontsTip"));
      if (ty.cssImport) L.push("\n```css\n" + ty.cssImport + "\n```");
      if (ty.tailwind) L.push("\n**" + t("tw") + "**\n\n```\n" + ty.tailwind + "\n```");
      L.push("");
    }

    const co = getSelected("color");
    if (co) {
      L.push(t("colorSec") + z(co, "name"));
      L.push("");
      L.push("| token | " + t("valHead") + " |");
      L.push("|---|---|");
      Object.entries(co.tokens).forEach(([k, v]) => L.push("| " + k + " | `" + v + "` |"));
      if (z(co, "notes")) L.push("\n> " + z(co, "notes"));
      L.push("");
    }

    L.push(t("engSec"));
    L.push("");
    ["eng1", "eng2", "eng3", "eng4", "eng5"].forEach((k, i) => L.push((i + 1) + ". " + t(k)));
    L.push("");
    L.push("---");
    L.push(t("footer"));
    return L.join("\n");
  }

  function buildTokens() {
    const t = { generated: new Date().toISOString(), style: null, motion: [], icon: null, typography: null, color: null };
    const st = getSelected("style");
    if (st) t.style = { id: st.id, name: st.name, source: st._pack, tagline: st.tagline || "", tokens: st.tokens || {}, promptKeywords: st.promptKeywords || "", cssKeywords: st.cssKeywords || "", checklist: st.checklist || "", recipe: st.recipe || "" };
    Object.values(getSelected("motion") || {}).forEach(m => t.motion.push({ id: m.id, category: m.category, tier: m.tier, trigger: m.trigger, duration: m.duration, easing: m.easing, cubic: m.cubic, gsap: m.gsap }));
    const ic = getSelected("icon");
    if (ic) t.icon = { id: ic.id, name: ic.name, license: ic.license, install: ic.install, rules: ic.rules };
    const ty = getSelected("typography");
    if (ty) t.typography = { id: ty.id, name: ty.name, heading: ty.headingFont, body: ty.bodyFont, gfonts: ty.gfonts, cssImport: ty.cssImport };
    const co = getSelected("color");
    if (co) t.color = { id: co.id, name: co.name, tokens: co.tokens };
    return t;
  }

  function buildCSS() {
    const out = [];
    const st = getSelected("style");
    if (st && Object.keys(st.tokens || {}).length) {
      out.push(`/* style: ${st.name} */\n:root {`);
      Object.entries(st.tokens).forEach(([k, v]) => out.push(`  ${k}: ${v};`));
      out.push(`}`);
    }
    if (st && !Object.keys(st.tokens || {}).length && (st.palette || []).length) {
      out.push(`/* palette: ${st.name} */\n:root {`);
      st.palette.forEach((p, i) => out.push(`  --palette-${i + 1}: ${p.hex};${p.label ? ` /* ${p.label} */` : ""}`));
      out.push(`}`);
    }
    if (st && st.recipe) out.push(`/* recipe highlights: ${st.name} */\n${st.recipe}`);
    const co = getSelected("color");
    if (co) {
      out.push(`/* palette: ${co.name} */\n:root {`);
      Object.entries(co.tokens).forEach(([k, v]) => out.push(`  --${k.toLowerCase().replace(/\s+/g, "-")}: ${v};`));
      out.push(`}`);
    }
    const ty = getSelected("typography");
    if (ty && ty.cssImport) out.push(`/* fonts: ${ty.name} */\n${ty.cssImport}`);
    return out.join("\n\n");
  }

  /* ---------- DESIGN.md (google-labs-code/design.md format, spec v0.5) ---------- */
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
  }
  const kebab = s => String(s || "").toLowerCase().replace(/[^a-z0-9\u4e00-\u9fff]+/g, "-").replace(/^-+|-+$/g, "") || "x";
  const yq = v => {
    const s = String(v);
    return /^["'#\[{}\|>&*!%@`]/.test(s.trim()) || /[:#]\s|\s#/.test(s) || s !== s.trim() ? JSON.stringify(s) : s;
  };

  function yamlFrontmatter() {
    const st = getSelected("style"), co = getSelected("color"), ty = getSelected("typography");
    const mItems = Object.values(getSelected("motion") || {});
    const ic = getSelected("icon");
    const L = ["---"];
    L.push(`name: ${yq(st ? z(st,"name") : (lang==="zh"?"DesignPick 方案":"DesignPick Plan"))}`);
    if (st && (z(st,"tagline") || z(st,"description"))) L.push(`description: ${yq((z(st,"tagline") || "") + (z(st,"description") ? " " + z(st,"description") : ""))}`);
    // colors: from color pack tokens (semantic) else style tokens palette-ish
    const colors = {};
    if (co) Object.entries(co.tokens).forEach(([k, v]) => { colors[kebab(k)] = v; });
    else if (st && st.tokens) {
      const map = { "--bg": "background", "--fg": "foreground", "--surface": "surface", "--accent": "accent", "--muted": "muted", "--border": "outline", "--ok": "success", "--warn": "warning", "--err": "danger" };
      Object.entries(map).forEach(([tk, cn]) => { if (st.tokens[tk]) colors[cn] = String(st.tokens[tk]).split(" ")[0]; });
      if (st.primaryColors && typeof st.primaryColors === "string") {
        const hx = st.primaryColors.match(/#[0-9a-fA-F]{3,8}/g);
        if (hx) { colors["primary"] = hx[0]; if (hx[1]) colors["secondary"] = hx[1]; }
      }
      if (!colors.primary && colors.accent) colors.primary = colors.accent;
      if (!colors.primary && (st.palette || []).length) colors.primary = st.palette[0].hex;
    }
    if (Object.keys(colors).length) { L.push("colors:"); Object.entries(colors).forEach(([k, v]) => L.push(`  ${k}: ${yq(v)}`)); }
    // typography
    const heads = st && st.fonts && st.fonts.length ? st.fonts : [];
    if (ty || heads.length) {
      L.push("typography:");
      const hf = ty ? ty.headingFont : heads[0], bf = ty ? ty.bodyFont : heads[0];
      if (hf) L.push(`  h1:\n    fontFamily: ${yq(hf)}\n    fontSize: 2.5rem`);
      if (hf) L.push(`  h2:\n    fontFamily: ${yq(hf)}\n    fontSize: 1.75rem`);
      if (bf) L.push(`  body-md:\n    fontFamily: ${yq(bf)}\n    fontSize: 1rem`);
      L.push(`  label-caps:\n    fontFamily: ${yq(bf || "system-ui")}\n    fontSize: 0.75rem`);
    }
    // rounded / spacing from style tokens if present
    const r = st && st.tokens && st.tokens["--radius"];
    if (r && /px/.test(String(r))) L.push(`rounded:\n  sm: 4px\n  md: ${String(r).split(" ")[0]}\n  lg: ${String(r).split(" ")[0]}`);
    // motion tokens
    if (mItems.length) {
      L.push("motion:");
      mItems.forEach(m => {
        L.push(`  ${kebab(m.category)}:`);
        if (m.durationMs) L.push(`    duration: ${m.durationMs}ms`);
        L.push(`    timingFunction: ${m.cubic || "ease-out"}`);
      });
    }
    L.push("---");
    return L.join("\n");
  }

  function buildDesignMD() {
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

  function exportPlan() { return { md: buildMD(), designmd: buildDesignMD(), tokens: JSON.stringify(buildTokens(), null, 2), css: buildCSS() }; }

  function download(filename, text, mime) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type: mime || "text/plain;charset=utf-8" }));
    a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }

  defaultsFromState();
  window.DP = { registerPack, registerDimensions, dims: () => [...dims.entries()], load, groups, items, item, getSelected, choose, clear, reload, hasSelection, subscribe, exportPlan, download, setLang, getLang, LS_KEY };
  if (typeof globalThis !== "undefined") globalThis.DP = window.DP; // node/test contexts
})();
