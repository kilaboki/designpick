/* designpick UI — tab-routed groups (#/style…), live previews, detail drawer, export dialog, combo preview.
 * Bilingual chrome: UI dict + ui(k); item text via z() which follows DP.getLang().
 * Talks to window.DP only. Zero deps, file:// safe. User input escaped via esc(). */
(function () {
  const $ = s => document.querySelector(s);
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const RM = window.matchMedia("(prefers-reduced-motion: reduce)");
  const ZOOM_OK = window.CSS && CSS.supports && CSS.supports("zoom", "0.5");
  const SELECT_LABEL = { single: "sel.single", "single-per-category": "sel.perCat", multi: "sel.multi", override: "sel.override" };

  const UI = {
    zh: {
      "page.title": "designpick · 设计方案选择面板",
      "brand.tag": "挑一套设计决策 → 导出 DESIGN.md 给 AI 实现 · Design plan picker, zero build",
      "nav.combo": "组合预览", "nav.clear": "清空", "nav.export": "导出",
      "loading": "正在装载内容 packs…",
      "noPacks": "未加载到任何 pack —— 请确认 packs/registry.js 与 packs/* 目录同 index.html 同级存在（本面板禁用 fetch，用 script 注入，控制台会列出失败的 pack）。",
      "sel.single": "单选", "sel.perCat": "每类单选", "sel.multi": "可多选", "sel.override": "可选覆写",
      "sec.count": "$n 项 · $p 个 pack",
      "search.ph": "搜索$l（名称 / 关键词）",
      "empty.filter": "没有匹配的条目——换个关键词，或点来源 chip 取消筛选。",
      "k.complexity": "复杂度 ", "meta.doPre": "Do：", "meta.dontPre": " ｜ Don't：",
      "d.tagline": "定调 Tagline", "d.desc": "说明 Description", "d.attrs": "属性", "d.era": "年代/源流", "d.type": "类别",
      "d.complexity": "复杂度", "d.category": "分类", "d.tier": "档位", "d.trigger": "触发", "d.duration": "时长", "d.easing": "缓动",
      "d.keywords": "关键词", "d.style": "形态", "d.count": "数量", "d.license": "许可", "d.install": "安装", "d.gallery": "画廊",
      "d.heading": "标题字体", "d.body": "正文字体", "d.mood": "气质", "d.bestFor": "适用", "d.usage": "定位", "d.notes": "注记",
      "d.modes": "明/暗/移动/无障碍", "d.use": "适用 Use", "d.avoid": "回避 Avoid", "d.do": "要点 Do", "d.dont": "禁忌 Don't",
      "d.perf": "性能", "d.framework": "框架注意", "d.features": "风格特征", "d.palette": "色板", "d.tokens": "设计变量",
      "d.tokensColor": "色板 Tokens", "d.rules": "使用规则", "d.samples": "代表图标", "d.specimen": "样字",
      "d.gfonts": "Google Fonts 链接（生产环境建议本地托管 woff2）", "d.cssimport": "CSS @import", "d.tailwind": "Tailwind 配置",
      "d.prompt": "AI prompt 关键词", "d.csskw": "CSS/技术要点", "d.checklist": "实现清单", "d.designvars": "设计变量说明",
      "d.effects": "效果基调", "d.recipe": "关键 CSS 配方", "d.gsap": "GSAP 实现片段", "d.alias": "别名", "d.from": "来自",
      "btn.copy": "复制", "btn.close": "关闭", "btn.choose": "选择此项", "btn.unchoose": "取消选择", "btn.chooseCat": "选择此项（$c）",
      "aria.viewDetail": "查看 $n 详情", "aria.pick": "选择 $n", "aria.langGroup": "界面语言", "aria.tabs": "内容分组",
      "exp.title": "导出设计方案",
      "exp.designmd": "google-labs-code/design.md 规范格式：front-matter 令牌 + 设计规范正文，AI 智能体直接消费",
      "exp.plan": "增强版设计方案（风格说明 / GSAP 片段 / 图标映射表 / 工程验收底线）",
      "exp.tokens": "机读令牌：选择项的 id / 来源 / 变量全量",
      "exp.css": ":root CSS 变量 + 关键配方，可直接 link 进项目",
      "exp.download": "下载", "exp.copymd": "复制 DESIGN.md 全文", "exp.copied": "已复制 ✓",
      "exp.primary": "下载 DESIGN.md（单文件指令）", "exp.advanced": "高级：下载全套（design-plan.md / tokens.json / tokens.css）",
      "exp.hint": "DESIGN.md 是单文件设计指令：每条决策自带 skill 源指针，AI 智能体按指针取规则，不复制资产。",
      "exp.lint": 'DESIGN.md 导出后可用 <code>npx @google/design.md lint DESIGN.md</code> 自检（该命令走 npm registry 下载，需联网）。',
      "exp.lang": "导出语言 = 当前界面语言；CLI 可用 <code>--lang zh|en|auto</code> 指定。",
      "exp.empty": "尚未选择任何内容 —— 先在上方各分组 tab 里挑：风格 / 动效 / 图标 / 字体 / 配色，选择会自动保存（localStorage），回来接着挑。",
      "exp.colorSrcStyle": "当前配色来源：风格「$s」自带配色（tokens/色板）", "exp.colorSrcOverride": "当前配色来源：配色方案「$c」覆写了风格「$s」的自带配色", "exp.colorSrcNone": "当前配色来源：未选风格也未选配色，DESIGN.md 将只含动效/图标/字体决策",
      "sum.hint": "尚未选择 —— 动效卡点预览区进体验窗、点文字区看详情；其他卡点卡片即详情，右上角圆圈选中。挑完点右上「导出」拿 DESIGN.md。",
      "sum.tryPreset": "试试示例组合", "sum.notSelected": "$l 未选", "sum.nItems": "$n 项", "sum.clearAll": "× 清除全部",
      "sum.colorFollow": "配色 跟随风格 $c", "sum.colorNone": "配色方案 未选", "sum.colorOverride": "配色 覆写为 $c", "sum.clearOverride": "× 清除覆写",
      "badge.override": "可选覆写",
      "card.hide": "隐藏卡片「$n」", "card.unhide": "取消隐藏",
      "sum.hidden": "已隐藏 $n 项 · 管理",
      "hid.title": "已隐藏的项目", "hid.hint": "隐藏只影响面板展示，已选中的内容仍会保留并参与导出。",
      "hid.restore": "恢复", "hid.all": "全部恢复",
      "sec.allHidden": "本组内容已全部隐藏——点顶栏「管理」恢复。", "sec.hiddenCount": "已隐藏 $h 项",
      "cat.exclusive": "每类选 1 · 互斥", "cat.none": "未选", "cat.whole": "全组仅选 1",
      "d.research": "研究素材（来自深数据集）", "skill.by": "来自技能",
      "card.replaceable": "可替换", "card.replaceTip": "选择将替换「$c」",
      "tag.datatype": "简化预览", "d.genPreview": "预览说明 Preview note",
      "tag.datatypeTip": "预览由数据集 tokens 与质感规则生成，非该风格完整实现；完整规格见详情与导出。",
      "hidden.note": "所选「$n」来自已隐藏的内容包",
      "combo.title": "你的项目会长这样", "combo.nSel": "$n 项已选", "combo.live": "实时合成", "combo.motionN": "动效 $n 条",
      "combo.emptyTitle": "组合预览：还没开始",
      "combo.emptyBody": "先选一个视觉风格（带 live 标签的可真实渲染），再配图标 / 字体 / 配色 —— 这个区域会实时合成一个可交互的界面样张；配色方案是可选覆写，不选则跟随风格自带配色；hover 类动效选中后会应用到样张卡片上。",
      "combo.loadPreset": "载入示例组合",
      "combo.colorFollow": "配色 跟随风格 $s", "combo.colorOverride": "配色 覆写为 $c（风格色被替换）",
      "combo.foot": "；点导出拿 DESIGN.md / tokens.css 交给 AI 编码智能体。",
      "combo.noteNoCss": "注：该风格为描述型数据（无内联 CSS），样张按中性基座呈现，导出内容不受影响。",
      "combo.noteGenerated": "注：样张预览由数据集 tokens 与质感规则生成（简化预览），完整规格以导出为准。",
      "combo.noteNoIcon": "注：未选图标系列，导航暂用文字链接。",
      "combo.noteNoHover": "注：hover 类动效选中后会应用到下方样张卡片。",
      "combo.noteRM": "系统偏好 reduced-motion：hover 动效已停用。",
      "foot.title": "已挂载 packs · $a / $b", "foot.noAttr": "attribution 未标注",
      "foot.loadFail": "部分 pack 加载失败——详见浏览器控制台（console）。",
      "foot.hint": "插拔内容 = 编辑 packs/registry.js 一行；新增内容 = 复制 packs/example.starter/ 后在 registry 注册（见 docs/adding-a-pack.md）。本面板零依赖、零构建，双击 index.html 即可离线使用。",
      "mv.hover": "悬停体验", "mv.mousemove": "移动鼠标体验", "mv.scrub": "拖动下方滑条体验",
      "mv.play": "播放", "mv.pause": "暂停", "mv.playPause": "播放 / 暂停", "mv.replay": "重播",
      "mv.rmPaused": "reduced-motion：已暂停", "mv.rmPlayTitle": "播放（系统偏好已暂停自动播放）",
      "lab.hintHover": "把鼠标移入舞台体验；移出即回弹", "lab.hintMousemove": "在舞台内移动鼠标体验倾斜跟随",
      "lab.hintScrub": "自动循环模拟滚动进场（数据语义仍为 scroll scrub）", "lab.hintReplay": "点「重播」完整体验一次入场",
      "lab.hintAuto": "自动循环播放，可用下方控制条", "lab.reset": "重置", "lab.esc": "Esc 关闭",
      "toast.preset": "已载入示例组合，可逐个替换", "toast.content": "内容", "toast.copied": "$l已复制",
      "toast.copyFail": "复制失败：请在详情中手动选择复制", "toast.downloaded": "已下载 $f"
    },
    en: {
      "page.title": "designpick · Design Plan Picker",
      "brand.tag": "Pick a design decision set → export DESIGN.md for AI agents · zero build, zero deps",
      "nav.combo": "Preview", "nav.clear": "Clear", "nav.export": "Export",
      "loading": "Loading content packs…",
      "noPacks": "No packs loaded — make sure packs/registry.js and packs/* sit next to index.html (this panel avoids fetch and injects scripts; failed packs are listed in the console).",
      "sel.single": "single", "sel.perCat": "one per category", "sel.multi": "multi-select", "sel.override": "optional override",
      "sec.count": "$n items · $p packs",
      "desc.style": "Styles across mounted packs: live ones render for real from scoped CSS; deep entries carry prompt keywords, CSS recipes and checklists",
      "desc.motion": "17 GSAP motion presets in 6 categories × Subtle / Standard / Complex tiers; one pick per category. Click the preview area of a card to open the full experience window",
      "desc.icon": "12 open-source icon sets with 14 real inline-SVG samples each — offline-safe previews",
      "desc.typography": "74 heading × body font pairings with Google Fonts links and Tailwind configs; rendered with system approximations offline",
      "desc.color": "Optional override: by default the plan follows the selected style's own colors. Picking a system here overrides (replaces) the style colors",
      "search.ph": "Search $l (name / keywords)",
      "empty.filter": "No matches — try another keyword, or un-toggle a source chip.",
      "k.complexity": "complexity ", "meta.doPre": "Do: ", "meta.dontPre": " ｜ Don't: ",
      "d.tagline": "Tagline", "d.desc": "Description", "d.attrs": "Attributes", "d.era": "Era / origin", "d.type": "Type",
      "d.complexity": "Complexity", "d.category": "Category", "d.tier": "Tier", "d.trigger": "Trigger", "d.duration": "Duration", "d.easing": "Easing",
      "d.keywords": "Keywords", "d.style": "Style", "d.count": "Count", "d.license": "License", "d.install": "Install", "d.gallery": "Gallery",
      "d.heading": "Heading font", "d.body": "Body font", "d.mood": "Mood", "d.bestFor": "Best for", "d.usage": "Positioning", "d.notes": "Notes",
      "d.modes": "Light / Dark / Mobile / A11y", "d.use": "Use for", "d.avoid": "Avoid", "d.do": "Do", "d.dont": "Don't",
      "d.perf": "Performance", "d.framework": "Framework notes", "d.features": "Style features", "d.palette": "Palette", "d.tokens": "Design tokens",
      "d.tokensColor": "Palette tokens", "d.rules": "Usage rules", "d.samples": "Sample icons", "d.specimen": "Type specimen",
      "d.gfonts": "Google Fonts link (self-host the woff2 files in production)", "d.cssimport": "CSS @import", "d.tailwind": "Tailwind config",
      "d.prompt": "AI prompt keywords", "d.csskw": "CSS & tech notes", "d.checklist": "Implementation checklist", "d.designvars": "Design variable notes",
      "d.effects": "Effects", "d.recipe": "Key CSS recipe", "d.gsap": "GSAP snippet", "d.alias": "Aliases", "d.from": "from",
      "btn.copy": "Copy", "btn.close": "Close", "btn.choose": "Select this", "btn.unchoose": "Deselect", "btn.chooseCat": "Select this ($c)",
      "aria.viewDetail": "View details for $n", "aria.pick": "Select $n", "aria.langGroup": "UI language", "aria.tabs": "Content groups",
      "exp.title": "Export design plan",
      "exp.designmd": "google-labs-code/design.md format: front-matter tokens + written spec, ready for AI coding agents",
      "exp.plan": "Full design plan (style notes / GSAP snippets / icon map / engineering baseline)",
      "exp.tokens": "Machine-readable tokens: ids, sources and values of every selection",
      "exp.css": ":root CSS variables + key recipes, link it straight into a project",
      "exp.download": "Download", "exp.copymd": "Copy DESIGN.md", "exp.copied": "Copied ✓",
      "exp.primary": "Download DESIGN.md (single-file instructions)", "exp.advanced": "Advanced: download the full bundle (design-plan.md / tokens.json / tokens.css)",
      "exp.hint": "DESIGN.md is a single instruction file: every decision carries its skill source pointer — AI agents follow the pointers instead of copying assets.",
      "exp.lint": 'Lint the result with <code>npx @google/design.md lint DESIGN.md</code> (downloads via npm registry, needs network).',
      "exp.lang": "Export language follows the current UI language; the CLI accepts <code>--lang zh|en|auto</code>.",
      "exp.empty": "Nothing selected yet — pick style / motion / icons / typography / colors in the tabs above. Selections auto-save (localStorage), come back anytime.",
      "exp.colorSrcStyle": "Color source now: the style \"$s\" carries its own palette", "exp.colorSrcOverride": "Color source now: color system \"$c\" overrides the style \"$s\" palette", "exp.colorSrcNone": "Color source now: neither style nor color selected — DESIGN.md will only cover motion / icon / typography decisions",
      "sum.hint": "Nothing selected — on motion cards click the preview to open the experience window, the text area for details; other cards open details, the top-right circle selects. Use Export (top right) to get DESIGN.md.",
      "sum.tryPreset": "Try an example combo", "sum.notSelected": "$l: none", "sum.nItems": "$n items", "sum.clearAll": "× Clear all",
      "sum.colorFollow": "Colors: follow $c", "sum.colorNone": "Colors: none", "sum.colorOverride": "Colors: override $c", "sum.clearOverride": "× Clear override",
      "badge.override": "optional override",
      "card.hide": "Hide card \"$n\"", "card.unhide": "Unhide",
      "sum.hidden": "$n items hidden · Manage",
      "hid.title": "Hidden items", "hid.hint": "Hiding only affects the panel; selected items stay selected and keep exporting.",
      "hid.restore": "Restore", "hid.all": "Restore all",
      "sec.allHidden": "Everything in this group is hidden — restore it from Manage in the top bar.", "sec.hiddenCount": "$h hidden",
      "cat.exclusive": "1 per category · exclusive", "cat.none": "none", "cat.whole": "1 pick across the whole group",
      "d.research": "Research material (deep dataset)", "skill.by": "via skill",
      "card.replaceable": "replaceable", "card.replaceTip": "Selecting replaces \"$c\"",
      "tag.datatype": "Generated preview", "d.genPreview": "Preview note",
      "tag.datatypeTip": "Preview generated from dataset tokens and texture rules — not the style's full implementation; see details and export for the complete spec.",
      "hidden.note": "\"$n\" comes from a hidden pack",
      "combo.title": "Your product, previewed", "combo.nSel": "$n selected", "combo.live": "live", "combo.motionN": "$n motion presets",
      "combo.emptyTitle": "Combo preview: nothing yet",
      "combo.emptyBody": "Start with a visual style (the ones tagged live render for real), then add icons / typography / colors — this panel composes an interactive specimen from your picks. Colors are an optional override: leave the color tab empty and the style palette is kept; a hover motion gets applied to the specimen cards.",
      "combo.loadPreset": "Load example combo",
      "combo.colorFollow": "Colors follow style $s", "combo.colorOverride": "Colors overridden by $c (style palette replaced)",
      "combo.foot": " — hit Export to hand DESIGN.md / tokens.css to your AI coding agent.",
      "combo.noteNoCss": "Note: descriptive style (no inline CSS) — specimen shows the neutral base; exports are unaffected.",
      "combo.noteGenerated": "Note: the specimen preview is generated from dataset tokens and texture rules (simplified); the export carries the full spec.",
      "combo.noteNoIcon": "Note: no icon set selected — nav keeps text links.",
      "combo.noteNoHover": "Note: pick a hover motion to see it applied on the specimen cards.",
      "combo.noteRM": "System prefers reduced motion: hover effects disabled.",
      "foot.title": "Mounted packs · $a / $b", "foot.noAttr": "no attribution noted",
      "foot.loadFail": "Some packs failed to load — see the browser console.",
      "foot.hint": "Plug content in/out by editing one line in packs/registry.js; add your own by copying packs/example.starter/ (see docs/adding-a-pack.md). Zero deps, zero build — double-click index.html to run offline.",
      "mv.hover": "Hover to feel it", "mv.mousemove": "Move the cursor", "mv.scrub": "Drag the slider",
      "mv.play": "Play", "mv.pause": "Pause", "mv.playPause": "Play / pause", "mv.replay": "Replay",
      "mv.rmPaused": "reduced-motion: paused", "mv.rmPlayTitle": "Play (autoplay paused per system preference)",
      "lab.hintHover": "Hover the stage to feel it; leave to spring back", "lab.hintMousemove": "Move the cursor across the stage",
      "lab.hintScrub": "Auto-loops the scroll-in (data semantics stay scroll scrub)", "lab.hintReplay": "Hit Replay to run the entrance once",
      "lab.hintAuto": "Loops automatically; use the controls below", "lab.reset": "Reset", "lab.esc": "Esc to close",
      "toast.preset": "Example combo loaded — swap any part", "toast.content": "Content", "toast.copied": "$l copied",
      "toast.copyFail": "Copy failed — select and copy manually in the detail panel", "toast.downloaded": "Downloaded $f"
    }
  };
  const ui = k => { const l = DP.getLang(); const v = UI[l] && UI[l][k]; return v != null ? v : UI.en[k]; };
  const fmt = (k, map) => String(ui(k)).replace(/\$(\w+)/g, (_, n) => map[n] != null ? map[n] : "");

  /* z() is language-aware via the engine: zh prefers item.zh, en reads the source fields. */
  const z = (it, f) => (DP.getLang() === "zh" && it.zh && it.zh[f] != null && it.zh[f] !== "") ? it.zh[f] : it[f];
  const zArr = (it, f) => { const v = z(it, f); return Array.isArray(v) ? v : v && typeof v === "object" ? Object.values(v) : v; };
  const svg = (d, extra) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"' + (extra || "") + ">" + d + "</svg>";
  const IC = {
    check: svg('<path d="M20 6 9 17l-5-5"/>'),
    play: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg>',
    pause: svg('<path d="M9 5v14M15 5v14"/>'),
    replay: svg('<path d="M3 12a9 9 0 1 0 3-6.7M3 4v5h5"/>'),
    x: svg('<path d="m6 6 12 12M18 6 6 18"/>', ' stroke-width="1.8"'),
    eye: svg('<path d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12Z"/><circle cx="12" cy="12" r="2.6"/>'),
    eyeoff: svg('<path d="m4 4 16 16M10.6 5.1A10.9 10.9 0 0 1 12 5c6.5 0 10 7 10 7a17.6 17.6 0 0 1-3.1 4M6.6 6.6A16.6 16.6 0 0 0 2 12s3.5 7 10 7a9.7 9.7 0 0 0 4-.9"/>')
  };

  const groups = [];
  const filters = {};
  const HID_KEY = "designpick.hiddenCards";
  let hiddenCards = new Set();
  try { hiddenCards = new Set(JSON.parse(localStorage.getItem(HID_KEY)) || []); } catch (e) { hiddenCards = new Set(); }
  try { localStorage.removeItem("designpick.hidden"); } catch (e) {}
  function persistHidden() { try { localStorage.setItem(HID_KEY, JSON.stringify([...hiddenCards])); } catch (e) {} }
  function toggleHiddenCard(id) {
    hiddenCards.has(id) ? hiddenCards.delete(id) : hiddenCards.add(id);
    persistHidden();
    refreshHiddenUI();
  }
  function refreshHiddenUI() {
    for (const grp of groups) {
      for (const c of grp.cards) {
        const hid = hiddenCards.has(c.it.id);
        const eye = c.el.querySelector(".dp-eye-card");
        if (eye) eye.innerHTML = hid ? IC.eyeoff : IC.eye;
      }
      applyFilter(grp.def.name);
    }
    renderSummary();
    renderCombo();
  }
  function findHidden(id) {
    for (const d of DP.groups()) { const it = DP.item(d.name, id); if (it) return { gname: d.name, def: d, it }; }
    return null;
  }
  function cardMark(it) {
    if (it.samples && it.samples[0]) return '<span class="dp-hid-mark">' + it.samples[0].svg + "</span>";
    const hx = (it.palette || []).map(x => x.hex)[0] || hexes(Object.values(it.tokens || {}).join(" "))[0] || String((it.tokens || {})["--accent"] || "").split(" ")[0];
    return '<span class="dp-hid-mark" style="background:' + esc(hx || "var(--dp-surface2)") + '"></span>';
  }
  function hiddenSelNote() {
    const names = [];
    const st = DP.getSelected("style"); if (st && hiddenCards.has(st.id)) names.push(z(st, "name"));
    const ic = DP.getSelected("icon"); if (ic && hiddenCards.has(ic.id)) names.push(z(ic, "name"));
    const ty = DP.getSelected("typography"); if (ty && hiddenCards.has(ty.id)) names.push(z(ty, "name"));
    const co = DP.getSelected("color"); if (co && hiddenCards.has(co.id)) names.push(z(co, "name"));
    Object.values(DP.getSelected("motion")).forEach(m => { if (m && hiddenCards.has(m.id)) names.push(z(m, "name")); });
    return names.length ? fmt("hidden.note", { n: names.join(" / ") }) : "";
  }
  let current = null;
  let modal = null;
  let drawerCtx = null;
  let dragged = false;
  let planCache = null;
  let lastLang = null;

  /* ---------- demo skeleton (mirrors ui-styles template/demo.html) ---------- */
  const DEMO_INNER = '<div class="stage"><div class="deco" aria-hidden="true"></div><div class="ui">' +
    '<nav class="nav"><span class="brand">Orbit</span><span class="links"><a href="#" data-nolink>Overview</a><a href="#" class="active" data-nolink>Reports</a><a href="#" data-nolink>Settings</a></span></nav>' +
    '<div class="grid"><article class="card"><div class="card-head"><h2 class="card-title">Monthly revenue</h2><span class="badge ok">Live</span></div>' +
    '<div class="stat"><span class="stat-value">$48,210</span><span class="stat-delta">+12.4%</span></div>' +
    '<svg class="chart" viewBox="0 0 240 70" preserveAspectRatio="none" aria-hidden="true"><path class="chart-area" d="M0,34 L21.8,29.2 L43.6,32.4 L65.5,26 L87.3,28.4 L109.1,22 L130.9,24.4 L152.7,18 L174.5,19.6 L196.4,13.2 L218.2,15.6 L240,10 L240,70 L0,70 Z"/><path class="chart-line" d="M0,34 L21.8,29.2 L43.6,32.4 L65.5,26 L87.3,28.4 L109.1,22 L130.9,24.4 L152.7,18 L174.5,19.6 L196.4,13.2 L218.2,15.6 L240,10"/></svg>' +
    '<div class="actions"><button class="btn btn-primary" type="button">Upgrade plan</button><button class="btn btn-secondary" type="button">View details</button></div></article>' +
    '<aside class="panel"><label class="field"><span class="label">Email</span><input class="input" value="ada@orbit.dev"></label>' +
    '<label class="switch"><input type="checkbox" checked><span class="track"><span class="thumb"></span></span><span>Notifications</span></label>' +
    '<div class="progress"><div class="progress-head"><span class="label">Storage</span><span class="progress-val">72%</span></div><div class="bar"><span style="width:72%"></span></div></div>' +
    '<div class="badges"><span class="badge ok">Active</span><span class="badge warn">Pending</span><span class="badge err">Failed</span></div></aside></div></div></div>';

  function demoEl(styleId) {
    const el = document.createElement("div");
    el.className = "dpdemo";
    el.dataset.style = styleId;
    el.setAttribute("data-nodetail", "");
    el.innerHTML = DEMO_INNER;
    return el;
  }

  /* ---------- scaling (mini demos) ---------- */
  const scaleHosts = [];
  function fitScale(host, el, designW) {
    const w = host.clientWidth || designW;
    const k = w >= designW ? 0 : Math.max(.14, w / designW);
    if (host._k === k) return;
    host._k = k;
    if (!k) { el.style.width = ""; el.style.zoom = ""; el.style.transform = ""; host.style.height = ""; return; }
    el.style.width = designW + "px";
    if (ZOOM_OK) { el.style.zoom = k; el.style.transform = ""; host.style.height = ""; }
    else {
      el.style.transform = "scale(" + k + ")"; el.style.zoom = "";
      if (host.hasAttribute("data-autoh")) host.style.height = (el.offsetHeight * k) + "px";
    }
  }
  function registerScale(host, el, designW) {
    scaleHosts.push([host, el, designW]);
    fitScale(host, el, designW);
  }
  function fitAll() {
    for (let i = scaleHosts.length - 1; i >= 0; i--) if (!scaleHosts[i][0].isConnected) scaleHosts.splice(i, 1);
    for (const h of scaleHosts) fitScale(h[0], h[1], h[2]);
  }
  window.addEventListener("resize", () => { for (const h of scaleHosts) h[0]._k = -1; fitAll(); });

  /* ---------- helpers ---------- */
  const packShort = pid => String(pid).replace(/^[a-z]+\./, "");
  const cubic = it => it.cubic || "cubic-bezier(.25,.46,.45,.94)";
  const dur = it => it.durationMs || 250;
  const hexes = s => (String(s).match(/#[0-9a-fA-F]{3,8}/g) || []);
  function fontKind(name, side, cat) {
    const n = String(name || "").toLowerCase();
    if (/mono|code|jetbrains|roboto mono|ibm plex|space mono/i.test(n)) return "mono";
    if (/serif|playfair|cormorant|garamond|baskerville|libre|merri|lora|fraunces|georgia|source serif|newsreader|crimson|spectral|noto serif|cinzel|domine|cardo/i.test(n)) return "serif";
    if (side === "heading" && /poppins|sora|outfit|space grotesk|archivo|anton|oswald|raleway|montserrat|jost|syne|rubik|lexend|krona|barlow|bebas|manrope|spline|epilogue|dalton|darker|grif/i.test(n)) return "disp";
    const c = String(cat || "").toLowerCase();
    if (side === "heading" && c.startsWith("serif")) return "serif";
    return "sans";
  }
  const FCLS = { mono: "fp-mono", serif: "fp-serif", disp: "fp-disp", sans: "fp-sans" };
  const STACK = { mono: "ui-monospace, Consolas, monospace", serif: "Georgia, 'Times New Roman', serif", disp: "'Segoe UI', system-ui, sans-serif", sans: "system-ui, sans-serif" };
  const tabLabel = def => def.label || ui("tab." + def.name) || def.name;
  const secDesc = def => DP.getLang() === "zh" ? def.description : (UI.en["desc." + def.name] || def.description);

  let toastTimer = null;
  function toast(msg, ok) {
    let t = $("#dp-toast");
    if (!t) { t = document.createElement("div"); t.id = "dp-toast"; t.className = "dp-toast"; document.body.appendChild(t); }
    t.textContent = msg;
    t.style.background = ok === false ? "var(--dp-err)" : "var(--dp-ink)";
    requestAnimationFrame(() => t.classList.add("on"));
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("on"), 2400);
  }
  async function copyText(txt, label) {
    try {
      await navigator.clipboard.writeText(txt);
      toast(fmt("toast.copied", { l: label || ui("toast.content") }));
      return true;
    } catch (e) {
      const ta = document.createElement("textarea");
      ta.value = txt; ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      let ok = false;
      try { ok = document.execCommand("copy"); } catch (e2) { ok = false; }
      ta.remove();
      toast(ok ? fmt("toast.copied", { l: label || ui("toast.content") }) : ui("toast.copyFail"), ok);
      return ok;
    }
  }

  /* ---------- search haystack (matches localized + source text in any UI language) ---------- */
  function hay(it) {
    return [it.name, (it.zh ? Object.values(it.zh).map(v => (v && typeof v === "object" ? Object.values(v).join(" ") : v)).join(" ") : ""),
      (it.aka || []).join(" "), it.keywords || "", it.category || "", it.tagline || "", it.mood || "", it.bestFor || "",
      it.style || "", it.blurb || "", it.notes || "", it.era || "", it.tier || "", Object.keys(it.tokens || {}).join(" ")].join(" ").toLowerCase();
  }

  /* ---------- preview renderers ---------- */
  function pvSwatch(g, it) {
    const pv = document.createElement("div"); pv.className = "dp-pv";
    const pal = (it.palette || []).map(p => p.hex);
    const hx = pal.length ? pal : hexes((it.primaryColors || "") + " " + (it.secondaryColors || "")).slice(0, 6);
    if (hx.length) {
      const bar = document.createElement("div"); bar.className = "dp-swatch-pv";
      bar.innerHTML = hx.map(h => '<i style="background:' + esc(h) + ';box-shadow:inset 0 0 0 1px rgba(120,115,107,.18)" title="' + esc(h) + '"></i>').join("");
      pv.appendChild(bar);
    }
    return pv;
  }
  function pvTokenRow(it) {
    const pv = document.createElement("div"); pv.className = "dp-pv";
    const row = document.createElement("div"); row.className = "dp-tokenrow";
    const ent = Object.entries(it.tokens);
    row.innerHTML = ent.slice(0, 7).map(([k, v]) => '<i style="background:' + esc(v) + ';box-shadow:inset 0 0 0 1px rgba(120,115,107,.18)" title="' + esc(k) + " · " + esc(v) + '"></i>').join("") +
      (ent.length > 7 ? "<i></i>" : "");
    pv.appendChild(row);
    if (ent.length > 7) { const m = document.createElement("span"); m.className = "dp-token-more"; m.textContent = "+" + (ent.length - 7); pv.appendChild(m); }
    return pv;
  }
  function pvIcons(it) {
    const pv = document.createElement("div"); pv.className = "dp-pv";
    const grid = document.createElement("div"); grid.className = "dp-iconpv";
    grid.innerHTML = it.samples.slice(0, 14).map(s => '<span class="dp-ic" title="' + esc(s.label) + " · " + esc(s.icon) + '">' + s.svg + "</span>").join("");
    pv.appendChild(grid);
    return pv;
  }
  function pvFont(it) {
    const pv = document.createElement("div"); pv.className = "dp-pv";
    const hk = fontKind(it.headingFont, "heading", it.category), bk = fontKind(it.bodyFont, "body", it.category);
    pv.innerHTML = '<div class="dp-fontpv"><div class="fp-head ' + FCLS[hk] + '">Aa 设计，让界面自己说话</div>' +
      '<div class="fp-body ' + FCLS[bk] + '">The quick brown fox jumps over 0123456789 · 中英混排正文样张。</div>' +
      '<div class="dp-tagrow"><span class="dp-tagx">H ' + esc(it.headingFont) + '</span><span class="dp-tagx">B ' + esc(it.bodyFont) + "</span></div></div>";
    return pv;
  }
  function pvLive(it) {
    const pv = document.createElement("div"); pv.className = "dp-pv dp-mini";
    pv.setAttribute("data-nodetail", "");
    const el = demoEl(it.id);
    pv.appendChild(el);
    registerScale(pv, el, 640);
    return pv;
  }

  /* ---------- motion previews (WAAPI) ---------- */
  const MVB = {
    lift: '<div class="mv-stage"><div class="mv-card" data-t="target"><div class="l" style="width:78%"></div><div class="l s"></div><div class="w"></div></div></div>',
    tilt: '<div class="mv-stage"><div class="mv-card mv-tiltcard" data-t="target"><div class="l" style="width:70%"></div><div class="l s" style="width:48%"></div><div class="w"></div></div></div>',
    blocks: n => '<div class="mv-stage"><div class="mv-reveal-wrap mv-blocks">' + Array.from({ length: n }, (_, i) => '<div class="b" data-t="seq">' + (i + 1) + "</div>").join("") + "</div></div>",
    pop: '<div class="mv-stage"><div class="mv-pop">' + "<i data-t='seq'></i>".repeat(9) + "</div></div>",
    scrub: '<div class="mv-stage"><div class="mv-blocks"><div class="b b-scrub" data-t="target"></div></div></div>',
    split: t => '<div class="mv-stage"><div class="mv-split" data-t="root">' + Array.from(t).map(c => '<span class="mk"><i data-t="seq">' + esc(c) + "</i></span>").join("") + "</div></div>",
    route: '<div class="mv-stage"><div class="mv-screens"><div class="mv-screen a"><div class="h"></div><div class="l"></div><div class="l s"></div></div><div class="mv-screen b" data-t="b"><div class="h"></div><div class="l"></div><div class="l s"></div></div></div></div>',
    flip: '<div class="mv-stage"><div class="mv-flip"><div class="g" style="right:0;top:0;width:44px;height:44px"></div><div class="g" style="right:0;bottom:0;width:44px;height:40px"></div><div class="f" data-t="target" style="left:0;top:0;width:88px;height:92px"></div></div></div>',
    para: n => '<div class="mv-stage"><div class="mv-para">' +
      '<i data-t="pl" style="left:14%;top:12%;width:74px;height:44px;background:var(--dp-accent-soft);border:1px solid var(--dp-line)"></i>' +
      (n > 1 ? '<i data-t="pl" style="right:18%;top:26%;width:58px;height:52px;background:var(--dp-surface);border:1px solid var(--dp-line)"></i><i data-t="pl" style="left:38%;top:44%;width:84px;height:38px;background:var(--dp-accent);opacity:.75"></i>' : "") +
      "</div></div>",
    shimmer: '<div class="mv-stage"><div class="mv-sk"><i data-t="sk"></i><i data-t="sk"></i><i data-t="sk"></i></div></div>',
    dots: n => '<div class="mv-stage"><div class="mv-dots">' + "<i data-t='seq'></i>".repeat(n) + "</div></div>",
    flipList: n => '<div class="mv-stage"><div class="mv-flip-list">' + Array.from({ length: n }, (_, i) => '<i class="fl" data-t="fl">' + (i + 1) + "</i>").join("") + "</div></div>",
    progress: '<div class="mv-stage"><div class="mv-prog"><div class="mv-prog-bar"><i data-t="fill"></i></div><span class="mv-prog-pct" data-t="pct">0%</span></div></div>',
    carouFade: '<div class="mv-stage"><div class="mv-fade"><i class="fs" data-t="fs"></i><i class="fs" data-t="fs"></i><i class="fs" data-t="fs"></i><span class="fd" data-t="fd"><b class="on"></b><b></b><b></b></span></div></div>',
    carouCover: '<div class="mv-stage"><div class="mv-cover"><i class="cc" data-t="cc"></i><i class="cc" data-t="cc"></i><i class="cc" data-t="cc"></i></div></div>',
    carousel: '<div class="mv-stage"><div class="mv-carou"><div class="strip" data-t="strip">' +
      '<div class="slide"><i></i><i></i><i></i></div><div class="slide"><i style="background:var(--dp-surface2)"></i><i></i><i></i></div><div class="slide"><i style="background:var(--dp-accent-soft)"></i><i></i><i></i></div></div></div></div>'
  };

  function buildMotionPV(g, it, opts) {
    const big = !!(opts && opts.big);
    const pv = document.createElement("div");
    pv.className = big ? "dp-mv mv-big" : "dp-pv dp-mv";
    if (!big) pv.setAttribute("data-nodetail", "");
    const k = it.preview.kind, sp = it.preview.spec || {};
    const html = {
      "card-lift": MVB.lift, "card-tilt": MVB.tilt, "pop-grid": MVB.pop, "scrub-reveal": MVB.scrub,
      "route-change": MVB.route, "flip-morph": MVB.flip, shimmer: MVB.shimmer, progress: MVB.progress, "flip-list": MVB.flipList(sp.n || 5),
      carousel: sp.mode === "fade" ? MVB.carouFade : sp.mode === "coverflow" ? MVB.carouCover : MVB.carousel
    }[k] || ({
      reveal: () => MVB.blocks(sp.n || 3), "split-text": () => MVB.split(sp.text || "MOTION"),
      parallax: () => MVB.para(sp.layers || 1), dots: () => MVB.dots(sp.n || 3)
    }[k] || (() => MVB.blocks(3)))();
    pv.innerHTML = html;
    const q = s => pv.querySelector(s);
    const anims = [];
    const scrubKind = k === "scrub-reveal" || k === "parallax";
    const extraStop = [];
    const auto = it.triggerKind === "auto" || scrubKind || k === "progress";
    let stopped = false, timer = 0;
    const A = (el, kf, opt) => { const a = el.animate(kf, Object.assign({ fill: "forwards", easing: cubic(it), duration: dur(it) }, opt)); anims.push(a); return a; };

    function staggerSeq(sel, kfFn, dStep) {
      pv.querySelectorAll(sel).forEach((el, i) => A(el, kfFn(el, i), { delay: i * (dStep != null ? dStep : (sp.stagger || 0)) }));
    }
    function playOnce() {
      anims.length = 0;
      const seqEls = pv.querySelectorAll('[data-t="seq"]');
      if (RM.matches) { seqEls.forEach(el => { el.style.opacity = "1"; el.style.transform = "none"; }); if (k === "flip-list") flipRun(); return; }
      if (k === "reveal") staggerSeq('[data-t="seq"]', () => [{ opacity: 0, transform: "translateY(" + (sp.ty || 20) + "px)" }, { opacity: 1, transform: "none" }]);
      if (k === "pop-grid") staggerSeq('[data-t="seq"]', () => [{ opacity: 0, transform: "scale(" + (sp.scale || .9) + ") translateY(" + (sp.ty || 12) + "px)" }, { opacity: 1, transform: "none" }]);
      if (k === "split-text") staggerSeq('[data-t="seq"]', () => [{ transform: "translateY(105%)" }, { transform: "none" }], sp.stagger || 25);
      if (k === "dots") staggerSeq('[data-t="seq"]', () => [{ transform: "translateY(0)" }, { transform: "translateY(-8px)" }, { transform: "translateY(0)" }], 150);
      if (k === "flip-list") flipRun();
    }
    function flipRun() {
      const host = pv.querySelector(".mv-flip-list");
      const els = [...host.children];
      const first = new Map(els.map(el => [el, el.getBoundingClientRect()]));
      const shuffled = els.slice();
      for (let i = shuffled.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]; }
      shuffled.forEach(el => host.appendChild(el));
      if (RM.matches) return;
      els.forEach(el => {
        const f = first.get(el), l = el.getBoundingClientRect();
        const dx = f.left - l.left, dy = f.top - l.top;
        if (dx || dy) A(el, [{ transform: "translate(" + dx + "px," + dy + "px)" }, { transform: "none" }], { duration: dur(it), easing: cubic(it) });
      });
    }
    function autoLoop() {
      if (timer) { clearTimeout(timer); clearInterval(timer); timer = 0; }
      if (scrubKind) {
        const CY = 3600, RAMP = 2200, FADE = 500;
        let t0 = 0, raf = 0;
        const tick = t => {
          if (stopped) return;
          if (!t0) t0 = t;
          const el = (t - t0) % CY;
          setScrub(el < RAMP ? el / RAMP : el < CY - FADE ? 1 : (CY - el) / FADE);
          raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
        extraStop.push(() => cancelAnimationFrame(raf));
        return;
      }
      if (k === "progress") {
        const fill = q('[data-t="fill"]'), pct = q('[data-t="pct"]');
        const stages = sp.stages || [30, 70, 100];
        const seg = Math.max(260, dur(it) * .8), hold = 900, CY = stages.length * seg + hold;
        let t0 = 0, raf = 0;
        const setP = v => { fill.style.transform = "scaleX(" + (v / 100) + ")"; pct.textContent = Math.round(v) + "%"; };
        const tick = t => {
          if (stopped) return;
          if (!t0) t0 = t;
          const el = (t - t0) % CY;
          let v;
          if (el >= stages.length * seg) v = 100;
          else {
            const i = Math.floor(el / seg), frac = Math.min(1, (el % seg) / (seg * .7));
            const from = i ? stages[i - 1] : 0;
            v = from + (stages[i] - from) * frac;
          }
          setP(v);
          raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
        extraStop.push(() => cancelAnimationFrame(raf));
        return;
      }
      if (k === "carousel" && sp.mode === "fade") {
        const slides = pv.querySelectorAll('[data-t="fs"]'), dots = pv.querySelectorAll('[data-t="fd"] b');
        let idx = 0;
        timer = setInterval(() => {
          if (stopped) return;
          idx = (idx + 1) % slides.length;
          slides.forEach((el, i) => el.animate([{ opacity: i === idx ? 0 : 1 }, { opacity: i === idx ? 1 : 0 }], { duration: dur(it), easing: "ease-in-out", fill: "forwards" }));
          dots.forEach((d, i) => d.classList.toggle("on", i === idx));
        }, sp.ms || 2600);
        slides[0].style.opacity = "1";
        return;
      }
      if (k === "carousel" && sp.mode === "coverflow") {
        const cards = [...pv.querySelectorAll('[data-t="cc"]')];
        const shift = Math.round((pv.querySelector(".mv-cover").clientWidth || 176) * .32);
        const pose = (el, pos) => {
          const t = pos === 0 ? "translateX(0) rotateY(0deg) scale(1)" : pos === 1 ? "translateX(" + shift + "px) rotateY(-18deg) scale(.88)" : "translateX(-" + shift + "px) rotateY(18deg) scale(.88)";
          el.style.zIndex = pos === 0 ? "2" : "1";
          el.animate([{ transform: t }], { duration: dur(it), easing: cubic(it), fill: "forwards" });
        };
        let step = 0;
        cards.forEach((el, i) => pose(el, i));
        timer = setInterval(() => {
          if (stopped) return;
          step = (step + 1) % 3;
          cards.forEach((el, i) => pose(el, (i - step + 3) % 3));
        }, sp.ms || 3000);
        return;
      }
      if (k === "shimmer") pv.querySelectorAll('[data-t="sk"]').forEach((el, i) => { const a = el.animate([{ backgroundPosition: "200% 0" }, { backgroundPosition: "-200% 0" }], { duration: 1600, delay: i * 120, iterations: Infinity, easing: "linear", fill: "both" }); anims.push(a); });
      if (k === "dots") pv.querySelectorAll('[data-t="seq"]').forEach((el, i) => { const a = el.animate([{ transform: "translateY(0)" }, { transform: "translateY(" + (big ? -18 : -8) + "px)" }, { transform: "translateY(0)" }], { duration: 720, delay: i * 160, iterations: Infinity, easing: cubic(it), fill: "both" }); anims.push(a); });
      if (k === "route-change") {
        const b = q('[data-t="b"]');
        const step = () => {
          if (stopped) return;
          b.style.clipPath = sp.mode === "wipe" ? "inset(0 100% 0 0)" : "none";
          const a = sp.mode === "wipe"
            ? b.animate([{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0 0 0)" }], { duration: Math.max(320, dur(it) * 2), easing: cubic(it), fill: "both" })
            : b.animate([{ opacity: 0 }, { opacity: 1 }], { duration: Math.max(320, dur(it) * 2), easing: cubic(it), fill: "both" });
          anims.length = 0; anims.push(a);
          const a2 = b.animate(sp.mode === "wipe" ? [{ clipPath: "inset(0 0 0 0)" }, { clipPath: "inset(0 100% 0 0)" }] : [{ opacity: 1 }, { opacity: 0 }], { duration: 420, delay: 1500, easing: "ease-in", fill: "both" });
          anims.push(a2);
          a2.finished.then(() => { timer = setTimeout(step, 500); }).catch(() => {});
        };
        step();
      }
      if (k === "flip-morph") {
        const f = q('[data-t="target"]');
        A(f, [{ transform: "translate(0,0) scale(1)", borderRadius: "6px" },
              { transform: "translate(52px,0) scale(.5,1)", borderRadius: "99px" },
              { transform: "translate(52px,-48px) scale(.5,.47)", borderRadius: "6px" },
              { transform: "translate(0,-48px) scale(1,.47)", borderRadius: "6px" },
              { transform: "translate(0,0) scale(1)", borderRadius: "6px" }], { duration: 2600, iterations: Infinity, easing: "cubic-bezier(.4,0,.2,1)", delay: 300 });
      }
      if (k === "carousel") {
        const strip = q('[data-t="strip"]'); const carou = q(".mv-carou"); let idx = 0;
        timer = setInterval(() => {
          if (stopped) return;
          idx = (idx + 1) % 3;
          const sw = (carou && carou.clientWidth) || 150;
          strip.animate([{ transform: "translateX(" + (-idx * sw) + "px)" }], { duration: 420, easing: cubic(it), fill: "both" });
        }, sp.ms || 2400);
      }
    }
    function setScrub(p) {
      pv._p = p;
      const rail = pv.querySelector(".fill"), knob = pv.querySelector(".knob");
      if (rail) rail.style.width = (p * 100) + "%";
      if (knob) knob.style.left = (p * 100) + "%";
      if (k === "scrub-reveal") {
        const t = q('[data-t="target"]');
        t.style.opacity = String(Math.min(1, p * 1.4));
        t.style.transform = "translateY(" + ((1 - p) * 24) + "px)";
      }
      if (k === "parallax") pv.querySelectorAll('[data-t="pl"]').forEach((el, i) => { el.style.transform = "translateY(" + ((p - .5) * (40 + i * 26)) + "px)"; });
    }
    if (scrubKind) setScrub(RM.matches ? 1 : 0);
    if (k === "card-lift") {
      const t = q('[data-t="target"]');
      let cur = null;
      pv.addEventListener("mouseenter", () => { if (RM.matches) return; if (cur) cur.cancel(); cur = A(t, [{ transform: "none", boxShadow: "0 0 0 rgba(0,0,0,0)" }, { transform: "translateY(" + (sp.ty || -4) + "px) scale(" + (sp.scale || 1) + ")", boxShadow: sp.shadow ? "0 12px 24px rgba(0,0,0,.14)" : "0 0 0 rgba(0,0,0,0)", opacity: sp.op || 1 }], { fill: "forwards" }); });
      pv.addEventListener("mouseleave", () => { if (!cur) return; cur.cancel(); cur = A(t, { transform: "none", opacity: 1, boxShadow: "0 0 0 rgba(0,0,0,0)" }, { fill: "forwards" }); });
    }
    if (k === "card-tilt") {
      const t = q('[data-t="target"]');
      pv.addEventListener("mousemove", e => {
        if (RM.matches) return;
        const r = pv.getBoundingClientRect();
        const dx = (e.clientX - r.left) / r.width - .5, dy = (e.clientY - r.top) / r.height - .5;
        t.style.transform = "perspective(320px) rotateX(" + (-dy * (sp.maxDeg || 6) * 2) + "deg) rotateY(" + (dx * (sp.maxDeg || 6) * 2) + "deg) translateZ(16px)";
        t.style.boxShadow = "0 14px 28px rgba(20,19,18,.18)";
      });
      pv.addEventListener("mouseleave", () => { t.style.transform = ""; t.style.boxShadow = ""; });
    }

    /* control model shared by the card hover-bar and the lab modal */
    let playing = false, playBtn = null;
    const ctl = {
      kind: auto ? "auto" : it.triggerKind === "replay" ? "replay" : "passive",
      toggle() {
        if (playing) { anims.forEach(a => a.pause()); stopped = true; playing = false; }
        else {
          if (k === "carousel" && timer) { clearInterval(timer); timer = 0; }
          anims.forEach(a => { try { a.cancel(); } catch (e) {} });
          anims.length = 0;
          stopped = false; autoLoop(); playing = true;
        }
        if (playBtn) playBtn.innerHTML = playing ? IC.pause : IC.play;
      },
      reset() {
        anims.forEach(a => { try { a.cancel(); } catch (e) {} });
        anims.length = 0;
        stopped = false;
        if (auto) autoLoop(); else playOnce();
        playing = auto && !RM.matches;
        if (playBtn) playBtn.innerHTML = playing ? IC.pause : IC.play;
      },
      replay() { playOnce(); },
      playing() { return playing; }
    };
    pv._ctl = ctl;
    if (auto && k === "progress" && RM.matches) {
      const f = pv.querySelector('[data-t="fill"]');
      if (f) { f.style.transform = "scaleX(1)"; pv.querySelector('[data-t="pct"]').textContent = "100%"; }
    }
    if (auto && !RM.matches) { autoLoop(); playing = true; }
    if (it.triggerKind === "replay" && (k === "reveal" || k === "pop-grid" || k === "split-text" || k === "flip-list")) playOnce();
    if (!big) {
      const bar = document.createElement("div"); bar.className = "dp-mv-bar";
      const mkBtn = (title, inner, fn) => { const b = document.createElement("button"); b.type = "button"; b.className = "dp-mv-btn"; b.title = title; b.setAttribute("aria-label", title); b.innerHTML = inner; b.addEventListener("click", e => { e.stopPropagation(); fn(); }); return b; };
      if (auto) {
        playBtn = mkBtn(ui("mv.playPause"), playing ? IC.pause : IC.play, () => ctl.toggle());
        if (RM.matches) playBtn.title = ui("mv.rmPlayTitle");
        bar.appendChild(playBtn);
        bar.appendChild(mkBtn(ui("lab.reset"), IC.replay, () => ctl.reset()));
      }
      if (ctl.kind === "replay") bar.appendChild(mkBtn(ui("mv.replay"), IC.replay, () => ctl.replay()));
      if (bar.children.length) pv.appendChild(bar);
      if (auto && RM.matches) {
        const n = document.createElement("span"); n.className = "mv-note";
        n.style.cssText = "position:absolute;top:8px;left:8px;font-size:10.5px;color:var(--dp-ink3);background:var(--dp-surface);border:1px solid var(--dp-line);border-radius:4px;padding:1px 6px";
        n.textContent = ui("mv.rmPaused");
        pv.appendChild(n);
      }
      const note = { hover: ui("mv.hover"), mousemove: ui("mv.mousemove") }[it.triggerKind];
      if (note) { const n = document.createElement("span"); n.className = "mv-note"; n.textContent = note; pv.appendChild(n); }
    }
    pv._stop = function () {
      stopped = true;
      if (timer) { clearInterval(timer); clearTimeout(timer); timer = 0; }
      extraStop.forEach(f => f());
      anims.forEach(a => { try { a.cancel(); } catch (e) {} });
      anims.length = 0;
    };
    return pv;
  }

  /* ---------- cards ---------- */
  function makeCard(g, it) {
    const card = document.createElement("article");
    card.className = "dp-card";
    card.tabIndex = 0;
    card.setAttribute("role", "button");
    card.setAttribute("aria-label", fmt("aria.viewDetail", { n: z(it, "name") }));
    const pv = it._pv();
    if (pv) {
      if (it.preview && it.preview.generated) {
        const t = document.createElement("span");
        t.className = "dp-pv-tag"; t.textContent = ui("tag.datatype"); t.title = ui("tag.datatypeTip");
        pv.appendChild(t);
      }
      card.appendChild(pv);
    }
    const eye = document.createElement("button");
    eye.type = "button"; eye.className = "dp-eye-card";
    eye.innerHTML = hiddenCards.has(it.id) ? IC.eyeoff : IC.eye;
    const et = fmt("card.hide", { n: z(it, "name") });
    eye.title = et; eye.setAttribute("aria-label", et);
    eye.addEventListener("click", e => { e.stopPropagation(); toggleHiddenCard(it.id); });
    card.appendChild(eye);
    const chk = document.createElement("button");
    chk.type = "button"; chk.className = "dp-check"; chk.title = ui("btn.choose") + " / " + ui("btn.unchoose");
    chk.setAttribute("aria-label", fmt("aria.pick", { n: z(it, "name") }));
    chk.innerHTML = IC.check;
    chk.addEventListener("click", e => { e.stopPropagation(); DP.choose(g, it.id); });
    card.appendChild(chk);
    const meta = document.createElement("div"); meta.className = "dp-meta";
    meta.innerHTML = it._meta();
    card.appendChild(meta);
    card.addEventListener("click", e => {
      if (e.target.closest("button, input, a, label, [data-nodetail]")) return;
      if (dragged) { dragged = false; return; }
      if (g === "motion" && e.target.closest(".dp-mv")) { openMotionLab(g, it); return; }
      openDrawer(g, it);
    });
    card.addEventListener("keydown", e => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        if (g === "motion") openMotionLab(g, it); else openDrawer(g, it);
      }
    });
    it._el = card;
    const entry = { g, it, el: card, hay: hay(it) };
    const mv = card.querySelector(".dp-mv");
    if (mv) entry._stop = () => mv._stop && mv._stop();
    return entry;
  }

  function metaStyle(it) {
    const extra = it._pack === "styles.ui-styles" ? "live" : it._pack === "styles.gallery" ? (it.slug || "") : it._pack === "styles.deep" ? z(it, "type") : "";
    const tags = [];
    if (it.era) tags.push(z(it, "era"));
    if (it.complexity) tags.push(ui("k.complexity") + z(it, "complexity"));
    if (it.type && it._pack === "styles.deep") tags.push(z(it, "type"));
    return '<div class="dp-name">' + esc(z(it, "name")) + (extra ? '<span class="dp-name-extra">' + esc(extra) + "</span>" : "") + "</div>" +
      '<div class="dp-line2">' + esc(z(it, "tagline") || z(it, "description")) + "</div>" +
      (tags.length ? '<div class="dp-tagrow">' + tags.map(t => '<span class="dp-tagx">' + esc(t) + "</span>").join("") + "</div>" : "");
  }
  function metaMotion(it) {
    return '<div class="dp-name">' + esc(z(it, "name")) + '<span class="dp-name-extra">' + esc(z(it, "tier")) + "</span></div>" +
      '<div class="dp-line2">' + esc(ui("meta.doPre") + z(it, "do") + ui("meta.dontPre") + z(it, "dont")) + "</div>" +
      '<div class="dp-tagrow"><span class="dp-tagx">' + esc(it.trigger) + '</span><span class="dp-tagx dp-tagx-mono">' + esc(it.duration) + '</span><span class="dp-tagx dp-tagx-mono">' + esc(it.easing) + "</span></div>";
  }
  function metaIcon(it) {
    return '<div class="dp-name">' + esc(z(it, "name")) + '<span class="dp-name-extra">' + esc(it.count) + "</span></div>" +
      '<div class="dp-line2">' + esc(z(it, "blurb")) + "</div>" +
      '<div class="dp-tagrow"><span class="dp-tagx">' + esc(z(it, "style")) + '</span><span class="dp-tagx">' + esc(it.license) + "</span></div>";
  }
  function metaFont(it) {
    return '<div class="dp-name">' + esc(z(it, "name")) + '<span class="dp-name-extra">' + esc(z(it, "category")) + "</span></div>" +
      '<div class="dp-line2">' + esc(z(it, "mood")) + " ｜ " + esc(z(it, "bestFor")) + "</div>";
  }
  function metaColor(it) {
    return '<div class="dp-name">' + esc(z(it, "name")) + '<span class="dp-name-extra">' + Object.keys(it.tokens).length + " tokens</span></div>" +
      '<div class="dp-line2">' + esc(z(it, "notes")) + "</div>";
  }

  function cardPreset(g, it) {
    switch (it.preview ? it.preview.type : "icons") {
      case "live-css": return pvLive(it);
      case "motion": return buildMotionPV(g, it);
      case "font-sample": return pvFont(it);
      case "swatch-row": return pvTokenRow(it);
      case "swatch": return pvSwatch(g, it);
      default: return pvIcons(it);
    }
  }
  function cardMetaPreset(g, it) {
    if (g === "motion") return metaMotion(it);
    if (g === "icon") return metaIcon(it);
    if (g === "typography") return metaFont(it);
    if (g === "color") return metaColor(it);
    return metaStyle(it);
  }

  /* ---------- tabs & sections ---------- */
  const orderedGroups = () => {
    const ord = new Map((DP.dims ? DP.dims() : []).map(([k, v]) => [k, v.order]));
    return DP.groups().map(d => d.name).sort((x, y) => (ord.has(x) ? ord.get(x) : 999) - (ord.has(y) ? ord.get(y) : 999));
  };

  function buildSection(gname) {
    const def = DP.groups().find(d => d.name === gname);
    const items = DP.items(gname);
    filters[gname] = filters[gname] || { q: "", packs: null };
    const sec = document.createElement("section");
    sec.className = "dp-sec"; sec.id = "grp-" + gname;
    sec.setAttribute("role", "tabpanel"); sec.setAttribute("aria-label", tabLabel(def));
    const byPack = {};
    items.forEach(it => { byPack[it._pack] = (byPack[it._pack] || 0) + 1; });
    sec.innerHTML =
      '<div class="dp-sec-head"><h2 class="dp-sec-title">' + esc(tabLabel(def)) + "</h2>" +
      '<span class="dp-badge dp-badge-accent">' + esc(ui(SELECT_LABEL[def.select] || "sel.single")) + "</span>" +
      '<span class="dp-badge">' + esc(fmt("sec.count", { n: items.length, p: def.packs.length })) + "</span>" +
      '<span class="dp-sec-desc">' + esc(def.note || secDesc(def)) + "</span></div>" +
      '<div class="dp-sec-tools"><input class="dp-search" type="search" placeholder="' + esc(fmt("search.ph", { l: tabLabel(def) })) + '" aria-label="' + esc(fmt("search.ph", { l: tabLabel(def) })) + '">' +
      Object.keys(byPack).map(pid => '<button type="button" class="dp-packchip" data-pack="' + esc(pid) + '" aria-pressed="false"><b>' + esc(packShort(pid)) + "</b> · " + byPack[pid] + "</button>").join("") +
      '<span class="dp-count" data-count></span></div>';
    const inp = sec.querySelector(".dp-search");
    let deb = 0;
    inp.addEventListener("input", () => { clearTimeout(deb); deb = setTimeout(() => { filters[gname].q = inp.value.trim().toLowerCase(); applyFilter(gname); }, 150); });
    sec.querySelectorAll(".dp-packchip").forEach(ch => ch.addEventListener("click", () => {
      const f = filters[gname];
      const set = f.packs ? new Set(f.packs) : new Set(Object.keys(byPack));
      const pid = ch.dataset.pack;
      set.has(pid) ? set.delete(pid) : set.add(pid);
      if (set.size === Object.keys(byPack).length) set.clear();
      f.packs = set.size ? set : null;
      ch.setAttribute("aria-pressed", String(set.has(pid)));
      applyFilter(gname);
    }));
    const grid = document.createElement("div");
    grid.className = "dp-grid";
    const empty = document.createElement("div");
    empty.className = "dp-empty dp-hidden";
    empty.textContent = ui("empty.filter");
    grid.appendChild(empty);
    sec.appendChild(grid);
    $("#dp-main").appendChild(sec);
    const grp = { def, cards: [], grid, empty, sec };
    groups.push(grp);
    return grp;
  }

  function mkEntry(grp, it) {
    it._pv = () => cardPreset(grp.def.name, it);
    it._meta = () => cardMetaPreset(grp.def.name, it);
    return makeCard(grp.def.name, it);
  }
  function rebuildGrid(grp) {
    grp.cards.forEach(c => c._stop && c._stop());
    grp.grid.innerHTML = "";
    grp.cards = [];
    const items = DP.items(grp.def.name);
    const catReg = grp.def.categories || null;
    const spc = grp.def.select === "single-per-category";
    const packMeta = {};
    grp.def.packs.forEach(m => { packMeta[m.id] = m; });
    const catLabel = (cid, sample) => (sample && sample.categoryLabel && (sample.categoryLabel[DP.getLang()] || sample.categoryLabel.en)) ||
      (catReg && catReg[cid] && (catReg[cid][DP.getLang()] || catReg[cid].en)) || cid;
    function skillHead(pid, n) {
      const m = packMeta[pid] || {};
      const src = m.source || {};
      return '<div class="dp-skillhead"><span class="dp-skillname">' + esc(src.skill || pid) + '</span>' +
        '<span class="dp-skillmeta">' + n + (src.repo ? ' · <a href="' + esc(src.repo) + '" target="_blank" rel="noopener">upstream</a>' : "") + "</span>" +
        (src.agentNote ? '<span class="dp-skillnote">' + esc(src.agentNote) + "</span>" : "") + "</div>";
    }
    function packBlocks(list, host) {
      const pids = [];
      list.forEach(it => { if (!pids.includes(it._pack)) pids.push(it._pack); });
      if (pids.length === 1) {
        host.insertAdjacentHTML("beforeend", skillHead(pids[0], list.length));
        const g2 = document.createElement("div");
        g2.className = "dp-grid";
        for (const it of list) { const e = mkEntry(grp, it); grp.cards.push(e); g2.appendChild(e.el); }
        host.appendChild(g2);
        return;
      }
      for (const pid of pids) {
        const sub = list.filter(it => it._pack === pid);
        const wrap = document.createElement("div");
        wrap.className = "dp-skillgroup";
        wrap.innerHTML = skillHead(pid, sub.length);
        const g2 = document.createElement("div");
        g2.className = "dp-grid";
        for (const it of sub) { const e = mkEntry(grp, it); grp.cards.push(e); g2.appendChild(e.el); }
        wrap.appendChild(g2);
        host.appendChild(wrap);
      }
    }
    grp.grid.className = spc ? "dp-segs" : "dp-dimgroup";
    if (spc) {
      const cats = [], bycat = {};
      for (const it of items) {
        const key = it.category || "—";
        if (!bycat[key]) { bycat[key] = []; cats.push(key); }
        bycat[key].push(it);
      }
      const ordered = catReg ? Object.keys(catReg).filter(c => bycat[c]).concat(cats.filter(c => !catReg[c])) : cats;
      for (const cat of ordered) {
        const block = document.createElement("div");
        block.className = "dp-catgroup"; block.dataset.cat = cat;
        const pids = [...new Set(bycat[cat].map(it => it._pack))];
        block.innerHTML = '<div class="dp-cathead"><span class="dp-catname">' + esc(catLabel(cat, bycat[cat][0])) + '</span>' +
          '<span class="dp-badge">' + bycat[cat].length + '</span>' +
          '<span class="dp-badge dp-badge-accent">' + esc(ui("cat.exclusive")) + '</span>' +
          (pids.length === 1 ? '<span class="dp-cat-skill">' + esc((packMeta[pids[0]] || {}).skill || (packMeta[pids[0]] || {}).id || pids[0]) + "</span>" : "") +
          '<span class="dp-cat-sel" data-catsel></span></div>';
        if (pids.length === 1) {
          const g2 = document.createElement("div");
          g2.className = "dp-grid";
          for (const it of bycat[cat]) { const e = mkEntry(grp, it); grp.cards.push(e); g2.appendChild(e.el); }
          block.appendChild(g2);
        } else {
          packBlocks(bycat[cat], block);
        }
        grp.grid.appendChild(block);
      }
    } else {
      packBlocks(items, grp.grid);
    }
    grp.grid.appendChild(grp.empty);
    applyFilter(grp.def.name);
    fitAll();
  }

  function showTab(gname) {
    if (!groups.some(x => x.def.name === gname)) gname = groups[0].def.name;
    current = gname;
    for (const grp of groups) {
      const on = grp.def.name === gname;
      grp.sec.classList.toggle("on", on);
      if (!on) grp.cards.forEach(c => c._stop && c._stop());
    }
    rebuildGrid(groups.find(x => x.def.name === gname));
    updateSelectionUI();
    document.querySelectorAll(".dp-tab").forEach(t => t.setAttribute("aria-selected", String(t.dataset.g === gname)));
    window.scrollTo(0, 0);
  }

  function buildTabsBar() {
    const bar = $("#dp-tabs");
    bar.innerHTML = "";
    bar.setAttribute("aria-label", ui("aria.tabs"));
    for (const grp of groups) {
      const b = document.createElement("button");
      b.type = "button"; b.className = "dp-tab"; b.dataset.g = grp.def.name;
      b.setAttribute("role", "tab"); b.setAttribute("aria-selected", "false");
      b.innerHTML = esc(tabLabel(grp.def)) + '<span class="dp-tab-n"></span>';
      b.addEventListener("click", () => {
        if (location.hash !== "#/" + grp.def.name) location.hash = "#/" + grp.def.name;
        showTab(grp.def.name);
      });
      bar.appendChild(b);
    }
  }

  function applyFilter(gname) {
    const grp = groups.find(x => x.def.name === gname);
    const f = filters[gname];
    let n = 0;
    let hiddenN = 0;
    for (const c of grp.cards) {
      const isHid = hiddenCards.has(c.it.id);
      if (isHid) hiddenN++;
      const okPack = (!f.packs || f.packs.has(c.it._pack)) && !isHid;
      const okQ = !f.q || c.hay.includes(f.q);
      const show = okPack && okQ;
      c.el.classList.toggle("dp-hidden", !show);
      if (show) n++;
    }
    grp.sec.querySelector(".dp-count").textContent = (f.q || f.packs || hiddenN) ? n + " / " + grp.cards.length + (hiddenN ? " · " + fmt("sec.hiddenCount", { h: hiddenN }) : "") : "";
    grp.empty.textContent = hiddenN && hiddenN === grp.cards.length ? ui("sec.allHidden") : ui("empty.filter");
    grp.empty.classList.toggle("dp-hidden", n > 0);
  }

  /* ---------- selection sync ---------- */
  function selectedIds(g) {
    const def = DP.groups().find(d => d.name === g);
    const s = DP.getSelected(g);
    if (def && def.select === "single-per-category") return new Set(Object.values(s).map(i => i && i.id).filter(Boolean));
    return s ? new Set([s.id]) : new Set();
  }
  function updateSelectionUI() {
    for (const grp of groups) {
      const sel = selectedIds(grp.def.name);
      for (const c of grp.cards) c.el.dataset.sel = sel.has(c.it.id) ? "1" : "0";
      if (grp.def.select === "single-per-category") {
        const selMap = DP.getSelected(grp.def.name);
        const catSel = {};
        for (const c of grp.cards) {
          const cur = selMap[c.it.category];
          if (cur && cur.id !== c.it.id) {
            c.el.dataset.replace = "1";
            c.el.dataset.relabel = ui("card.replaceable");
            c.el.title = fmt("card.replaceTip", { c: z(cur, "tier") });
          } else {
            delete c.el.dataset.replace; delete c.el.dataset.relabel; c.el.removeAttribute("title");
          }
          if (cur) catSel[cur.category] = z(cur, "tier");
        }
        grp.grid.querySelectorAll(".dp-catgroup").forEach(h => {
          const v = catSel[h.dataset.cat];
          h.querySelector("[data-catsel]").textContent = v ? "✓ " + v : "";
        });
      }
    }
    document.querySelectorAll(".dp-tab").forEach(t => {
      const n = selectedIds(t.dataset.g).size;
      t.querySelector(".dp-tab-n").textContent = n ? n : "";
    });
    renderSummary();
    renderCombo();
    const ex = $("#dp-export-modal");
    if (ex) syncExportModal(ex);
  }

  function addHiddenEntry(bar) {
    if (!hiddenCards.size) return;
    const mb = document.createElement("button");
    mb.type = "button"; mb.className = "dp-chip";
    mb.innerHTML = IC.eyeoff + esc(fmt("sum.hidden", { n: hiddenCards.size }));
    mb.addEventListener("click", openHiddenModal);
    bar.appendChild(mb);
  }
  function openHiddenModal() {
    closeDrawer();
    const prev = document.activeElement;
    const rows = [...hiddenCards];
    const wrap = document.createElement("div");
    wrap.innerHTML = '<div class="dp-veil" data-close></div>' +
      '<div class="dp-modal dp-hidmodal" role="dialog" aria-modal="true" aria-labelledby="dp-hid-title">' +
      '<div class="dp-modal-head"><h3 class="dp-modal-title" id="dp-hid-title">' + esc(ui("hid.title")) + " · " + rows.length + '</h3><div style="margin-left:auto"><button type="button" class="dp-x" data-close aria-label="' + esc(ui("btn.close")) + '">' + IC.x + "</button></div></div>" +
      '<div class="dp-modal-body"><p class="dp-modal-note">' + esc(ui("hid.hint")) + "</p>" +
      rows.map(id => {
        const f = findHidden(id);
        if (!f) return "";
        return '<div class="dp-exp-row">' + cardMark(f.it) + '<div><div class="dp-exp-name">' + esc(z(f.it, "name")) + '</div><div class="dp-exp-desc">' +
          esc(tabLabel(f.def) + " · " + f.it._pack) + '</div></div><button type="button" class="dp-btn dp-btn-sm" data-restore="' + esc(id) + '">' + esc(ui("card.unhide")) + "</button></div>";
      }).join("") +
      '<div><button type="button" class="dp-btn dp-btn-sm" data-restore-all>' + esc(ui("hid.all")) + "</button></div></div></div>";
    document.body.appendChild(wrap);
    const box = wrap.querySelector(".dp-hidmodal");
    modal = { root: wrap, kind: "hidden", close: () => { wrap.querySelector(".dp-veil").classList.remove("on"); box.classList.remove("on"); setTimeout(() => wrap.remove(), 220); document.body.style.overflow = ""; if (prev && prev.focus) prev.focus(); modal = null; }, focusEl: box };
    wrap.querySelectorAll("[data-restore]").forEach(b => b.addEventListener("click", () => {
      const was = hiddenCards.size;
      toggleHiddenCard(b.dataset.restore);
      modal.close();
      if (hiddenCards.size && hiddenCards.size < was) openHiddenModal();
    }));
    wrap.querySelector("[data-restore-all]").addEventListener("click", () => { hiddenCards.clear(); persistHidden(); refreshHiddenUI(); modal.close(); });
    wrap.querySelectorAll("[data-close]").forEach(b => b.addEventListener("click", () => modal && modal.close()));
    requestAnimationFrame(() => { if (modal && modal.root === wrap) { wrap.querySelector(".dp-veil").classList.add("on"); box.classList.add("on"); } });
    document.body.style.overflow = "hidden";
    box.querySelector("[data-close]").focus();
  }

  /* ---------- summary bar ---------- */
  function renderSummary() {
    const bar = $("#dp-summary");
    bar.innerHTML = "";
    if (!DP.hasSelection()) {
      const s = document.createElement("span");
      s.className = "dp-hint";
      s.textContent = ui("sum.hint");
      bar.appendChild(s);
      const b = document.createElement("button");
      b.type = "button"; b.className = "dp-chip"; b.textContent = ui("sum.tryPreset");
      b.addEventListener("click", applyPreset);
      bar.appendChild(b);
      addHiddenEntry(bar);
      return;
    }
    for (const grp of groups) {
      const gname = grp.def.name;
      const s = DP.getSelected(gname);
      const label = tabLabel(grp.def);
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "dp-chip";
      if (gname === "color" && !s) {
        chip.classList.add("dp-chip-empty");
        const st = DP.getSelected("style");
        chip.textContent = st ? fmt("sum.colorFollow", { c: z(st, "name") }) : ui("sum.colorNone");
      } else if (!s || (s && !Object.keys(s).length)) {
        chip.classList.add("dp-chip-empty");
        chip.textContent = fmt("sum.notSelected", { l: label });
      } else if (grp.def.select === "single-per-category") {
        chip.innerHTML = '<span class="dp-chip-g">' + esc(label) + "</span>" + esc(fmt("sum.nItems", { n: Object.keys(s).length }));
      } else {
        chip.innerHTML = IC.check + '<span class="dp-chip-g">' + esc(label) + "</span>" +
          esc(gname === "color" ? fmt("sum.colorOverride", { c: z(s, "name") }) : z(s, "name"));
      }
      chip.addEventListener("click", () => {
        if (current !== gname) { location.hash = "#/" + gname; showTab(gname); }
        const sel = selectedIds(gname);
        const c = grp.cards.find(x => sel.has(x.it.id));
        if (c) requestAnimationFrame(() => {
          c.el.scrollIntoView({ block: "center", behavior: RM.matches ? "auto" : "smooth" });
          c.el.classList.remove("dp-flash"); void c.el.offsetWidth; c.el.classList.add("dp-flash");
        });
      });
      bar.appendChild(chip);
      if (gname === "color" && s) {
        const x = document.createElement("button");
        x.type = "button"; x.className = "dp-chip dp-chip-empty"; x.textContent = "×";
        x.title = ui("sum.clearOverride"); x.setAttribute("aria-label", ui("sum.clearOverride"));
        x.addEventListener("click", () => DP.choose("color", s.id));
        bar.appendChild(x);
      }
    }
    addHiddenEntry(bar);
    const clr = document.createElement("button");
    clr.type = "button"; clr.className = "dp-chip dp-chip-empty"; clr.textContent = ui("sum.clearAll");
    clr.addEventListener("click", () => DP.clear());
    bar.appendChild(clr);
  }

  const PRESET = { style: "aurora", motion: ["m-hover-lift", "m-reveal-stagger", "m-skeleton-shimmer", "m-route-fade"], icon: "lucide", typography: "t-3", color: "c-1" };
  function applyPreset() {
    if (DP.items("style").some(i => i.id === PRESET.style)) DP.choose("style", PRESET.style);
    PRESET.motion.forEach(id => { if (DP.items("motion").some(i => i.id === id)) DP.choose("motion", id); });
    if (DP.items("icon").some(i => i.id === PRESET.icon)) DP.choose("icon", PRESET.icon);
    if (DP.items("typography").some(i => i.id === PRESET.typography)) DP.choose("typography", PRESET.typography);
    if (DP.items("color").some(i => i.id === PRESET.color)) DP.choose("color", PRESET.color);
    toast(ui("toast.preset"));
  }

  /* ---------- detail drawer ---------- */
  function sec(h, inner) { return '<div class="dp-dsec"><h4>' + esc(h) + "</h4>" + inner + "</div>"; }
  function kvTable(rows) {
    return '<table class="dp-kv"><tbody>' + rows.map(([k, v, raw]) => "<tr><td>" + esc(k) + "</td><td>" + (raw ? v : esc(v)) + "</td></tr>").join("") + "</tbody></table>";
  }
  function codeBlock(code) {
    return '<div class="dp-code"><pre><code>' + esc(code) + '</code></pre><button type="button" class="dp-btn dp-btn-sm dp-copy-btn" data-copy>' + esc(ui("btn.copy")) + "</button></div>";
  }
  function listSec(h, arr, cls) {
    return sec(h, "<ul>" + arr.map(x => '<li class="' + (cls || "") + '">' + esc(x) + "</li>").join("") + "</ul>");
  }
  function detailSections(g, it) {
    const out = [];
    if (it.tagline) out.push(sec(ui("d.tagline"), '<p style="color:var(--dp-ink)">' + esc(z(it, "tagline")) + "</p>"));
    if (it.preview && it.preview.generated) out.push(sec(ui("d.genPreview"), '<p class="dp-gen-note">' + esc(ui("tag.datatypeTip")) + "</p>"));
    if (it.description) out.push(sec(ui("d.desc"), "<p>" + esc(z(it, "description")) + "</p>"));
    const kv = [];
    if (it.era) kv.push([ui("d.era"), z(it, "era")]);
    if (it.type) kv.push([ui("d.type"), z(it, "type")]);
    if (it.complexity) kv.push([ui("d.complexity"), z(it, "complexity")]);
    if (it.category) kv.push([ui("d.category"), z(it, "category")]);
    if (it.tier) kv.push([ui("d.tier"), z(it, "tier")]);
    if (it.trigger) kv.push([ui("d.trigger"), it.trigger]);
    if (it.duration) kv.push([ui("d.duration"), it.duration]);
    if (it.easing) kv.push([ui("d.easing"), it.easing + (it.cubic ? "（" + it.cubic + "）" : "")]);
    if (it.keywords) kv.push([ui("d.keywords"), z(it, "keywords")]);
    if (it.style) kv.push([ui("d.style"), z(it, "style")]);
    if (it.count) kv.push([ui("d.count"), it.count]);
    if (it.license) kv.push([ui("d.license"), it.license]);
    if (it.install) kv.push([ui("d.install"), it.install]);
    if (it.gallery) kv.push([ui("d.gallery"), '<a href="' + esc(it.gallery) + '" target="_blank" rel="noopener">' + esc(it.gallery) + "</a>", true]);
    if (it.headingFont) kv.push([ui("d.heading"), it.headingFont]);
    if (it.bodyFont) kv.push([ui("d.body"), it.bodyFont]);
    if (it.mood) kv.push([ui("d.mood"), z(it, "mood")]);
    if (it.bestFor) kv.push([ui("d.bestFor"), z(it, "bestFor")]);
    if (it.usage) kv.push([ui("d.usage"), z(it, "usage")]);
    if (it.notes) kv.push([ui("d.notes"), z(it, "notes")]);
    if (it.lightMode) kv.push([ui("d.modes"), [it.lightMode, it.darkMode, it.mobile, it.accessibility].filter(Boolean).join(" / ")]);
    if (kv.length) out.push(sec(ui("d.attrs"), kvTable(kv)));
    const use = zArr(it, "use");
    if ((use || []).length) out.push(listSec(ui("d.use"), use, "dp-li-good"));
    const av = zArr(it, "avoid");
    if (Array.isArray(av) && av.length) out.push(listSec(ui("d.avoid"), av, "dp-li-bad"));
    else if (av && typeof av === "string") out.push(sec(ui("d.avoid"), "<p>" + esc(av) + "</p>"));
    if (it.do) out.push(listSec(ui("d.do"), [z(it, "do")], "dp-li-good"));
    if (it.dont) out.push(listSec(ui("d.dont"), [z(it, "dont")], "dp-li-bad"));
    if (it.perf) out.push(sec(ui("d.perf"), "<p>" + esc(z(it, "perf")) + "</p>"));
    if (it.framework) out.push(sec(ui("d.framework"), "<p>" + esc(z(it, "framework")) + "</p>"));
    const feats = zArr(it, "features");
    if ((feats || []).length) out.push(sec(ui("d.features"), "<ul>" + feats.map(f => "<li><b>" + esc(f.t) + "</b>：" + esc(f.d) + "</li>").join("") + "</ul>"));
    if ((it.palette || []).length) out.push(sec(ui("d.palette"), '<div class="dp-swatch-line">' + it.palette.map(p => '<i style="background:' + esc(p.hex) + '" title="' + esc(p.hex + (p.label ? " · " + p.label : "")) + '"></i>').join("") + "</div><p style='margin-top:6px'>" + it.palette.map(p => "<code>" + esc(p.hex) + "</code>").join(" ") + "</p>"));
    const sw = v => '<code>' + esc(v) + '</code> <span style="display:inline-block;width:26px;height:13px;border-radius:3px;border:1px solid var(--dp-line);vertical-align:-2px;background:' + esc(String(v).split(" ")[0]) + '"></span>';
    if (it.tokens && g !== "color") out.push(sec(ui("d.tokens"), kvTable(Object.entries(it.tokens).map(([k, v]) => [k, sw(v), true]))));
    if (it.tokens && g === "color") out.push(sec(ui("d.tokensColor"), kvTable(Object.entries(it.tokens).map(([k, v]) => [k, sw(v), true]))));
    const rules = zArr(it, "rules");
    if (rules) out.push(listSec(ui("d.rules"), rules));
    if (it.samples) out.push(sec(ui("d.samples"), '<div class="dp-iconpv" style="border:1px solid var(--dp-line);border-radius:var(--dp-r2);grid-template-columns:repeat(7,1fr)">' + it.samples.map(s => '<span class="dp-ic" title="' + esc(s.label) + " · " + esc(s.icon) + '">' + s.svg + "</span>").join("") + "</div><p style='margin-top:6px;font-size:12px'>" + it.samples.map(s => "<code>" + esc(s.icon) + "</code>").join(" ") + "</p>"));
    if (it.headingFont) out.push(sec(ui("d.specimen"), '<div class="dp-fontpv" style="border:1px solid var(--dp-line);border-radius:var(--dp-r2)"><div class="fp-head ' + FCLS[fontKind(it.headingFont, "heading", it.category)] + '">大道至简 Less, but better</div><div class="fp-body ' + FCLS[fontKind(it.bodyFont, "body", it.category)] + '">The quick brown fox jumps over the lazy dog · 0123456789 中英混排。</div></div>'));
    if (it.gfonts) out.push(sec(ui("d.gfonts"), codeBlock(it.gfonts)));
    if (it.cssImport) out.push(sec(ui("d.cssimport"), codeBlock(it.cssImport)));
    if (it.tailwind) out.push(sec(ui("d.tailwind"), codeBlock(it.tailwind)));
    if (it.deep) {
      const rs = [];
      if (it.deep.promptKeywords) rs.push(codeBlock(it.deep.promptKeywords));
      if (it.deep.cssKeywords) rs.push('<p class="dp-rs-label">' + esc(ui("d.csskw")) + "</p>" + codeBlock(it.deep.cssKeywords));
      if (it.deep.checklist) rs.push('<p class="dp-rs-label">' + esc(ui("d.checklist")) + "</p>" + codeBlock(it.deep.checklist));
      if (it.deep.designVars) rs.push(codeBlock(it.deep.designVars));
      if (rs.length) out.push(sec(ui("d.research"), rs.join("")));
    }
    if (it.promptKeywords) out.push(sec(ui("d.prompt"), codeBlock(z(it, "promptKeywords"))));
    if (it.cssKeywords) out.push(sec(ui("d.csskw"), codeBlock(z(it, "cssKeywords"))));
    if (it.checklist) out.push(sec(ui("d.checklist"), "<p>" + esc(z(it, "checklist")) + "</p>"));
    if (it.designVars) out.push(sec(ui("d.designvars"), codeBlock(z(it, "designVars"))));
    if (it.effects) out.push(sec(ui("d.effects"), "<p>" + esc(z(it, "effects")) + "</p>"));
    if (it.recipe) out.push(sec(ui("d.recipe"), codeBlock(it.recipe)));
    if (it.gsap) out.push(sec(ui("d.gsap"), codeBlock(it.gsap)));
    if (it.blurb) out.push(sec(ui("d.usage"), "<p>" + esc(z(it, "blurb")) + "</p>"));
    const aka = zArr(it, "aka");
    if ((aka || []).length) out.push(sec(ui("d.alias"), "<p>" + esc(aka.join(" · ")) + "</p>"));
    return out;
  }

  function openDrawer(g, it) {
    closeDrawer();
    drawerCtx = { g, it };
    const def = DP.groups().find(d => d.name === g);
    const prev = document.activeElement;
    const wrap = document.createElement("div");
    wrap.innerHTML = '<div class="dp-veil" id="dp-drawer-veil"></div>' +
      '<div class="dp-drawer" role="dialog" aria-modal="true" aria-labelledby="dp-drawer-title" id="dp-drawer">' +
      '<div class="dp-drawer-head"><div style="min-width:0"><h3 class="dp-drawer-title" id="dp-drawer-title">' + esc(z(it, "name")) + '</h3><div class="dp-drawer-sub">' + esc(tabLabel(def) + " · " + ui("d.from") + " " + it._pack) + "</div></div>" +
      '<button type="button" class="dp-x" data-close aria-label="' + esc(ui("btn.close")) + '">' + IC.x + "</button></div>" +
      '<div class="dp-drawer-body">' + detailSections(g, it).join("") + "</div>" +
      '<div class="dp-drawer-foot"><button type="button" class="dp-btn dp-btn-primary" data-choose></button><button type="button" class="dp-btn" data-close>' + esc(ui("btn.close")) + "</button></div></div>";
    document.body.appendChild(wrap);
    const root = wrap;
    const veil = wrap.querySelector(".dp-veil"), drawer = wrap.querySelector(".dp-drawer");
    modal = { root, kind: "drawer", close: () => { drawerCtx = null; veil.classList.remove("on"); drawer.classList.remove("on"); setTimeout(() => root.remove(), 220); document.body.style.overflow = ""; if (prev && prev.focus) prev.focus(); modal = null; }, focusEl: drawer };
    const syncBtn = () => {
      const sel = selectedIds(g).has(it.id);
      root.querySelector("[data-choose]").textContent = sel ? ui("btn.unchoose")
        : (def.select === "single-per-category" ? fmt("btn.chooseCat", { c: z(it, "category") }) : ui("btn.choose"));
    };
    syncBtn();
    root.querySelectorAll("[data-close]").forEach(b => b.addEventListener("click", () => modal && modal.close()));
    veil.addEventListener("click", () => modal && modal.close());
    root.querySelector("[data-choose]").addEventListener("click", () => { DP.choose(g, it.id); syncBtn(); });
    root.querySelectorAll("[data-copy]").forEach(b => b.addEventListener("click", () => copyText(b.parentElement.querySelector("code").textContent, ui("toast.content"))));
    requestAnimationFrame(() => { if (modal && modal.root === root) { veil.classList.add("on"); drawer.classList.add("on"); } });
    document.body.style.overflow = "hidden";
    drawer.querySelector("[data-close]").focus();
  }
  function closeDrawer() { if (modal && modal.kind === "drawer") modal.close(); }

  /* ---------- motion experience window (lab) ---------- */
  function openMotionLab(g, it) {
    closeDrawer();
    const prev = document.activeElement;
    const wrap = document.createElement("div");
    wrap.innerHTML = '<div class="dp-veil" data-close></div>' +
      '<div class="dp-modal dp-lab" role="dialog" aria-modal="true" aria-labelledby="dp-lab-title">' +
      '<div class="dp-modal-head"><div style="min-width:0"><h3 class="dp-modal-title" id="dp-lab-title">' + esc(z(it, "name")) + '</h3><div class="dp-drawer-sub">' + esc(it.trigger + " · " + it.duration + " · " + it.easing + (it.cubic ? "（" + it.cubic + "）" : "")) + "</div></div>" +
      '<button type="button" class="dp-btn dp-btn-sm" data-pick style="margin-left:auto;flex:none"></button>' +
      '<button type="button" class="dp-x" data-close aria-label="' + esc(ui("btn.close")) + '">' + IC.x + "</button></div>" +
      '<div class="dp-lab-body"><div class="dp-lab-stage" id="dp-lab-stage"><div class="dp-lab-ctl" id="dp-lab-ctl"></div></div></div>' +
      '<div class="dp-lab-foot"><span class="dp-lab-hint" id="dp-lab-hint"></span></div></div>';
    document.body.appendChild(wrap);
    const lab = wrap.querySelector(".dp-lab");
    const stage = wrap.querySelector("#dp-lab-stage");
    const pv = buildMotionPV(g, it, { big: true });
    stage.appendChild(pv);
    modal = { root: wrap, kind: "lab", close: () => { pv._stop(); wrap.querySelector(".dp-veil").classList.remove("on"); lab.classList.remove("on"); setTimeout(() => wrap.remove(), 220); document.body.style.overflow = ""; if (prev && prev.focus) prev.focus(); modal = null; }, focusEl: lab };
    const hintKey = { hover: "lab.hintHover", mousemove: "lab.hintMousemove", scrub: "lab.hintScrub", replay: "lab.hintReplay", auto: "lab.hintAuto" }[it.triggerKind];
    wrap.querySelector("#dp-lab-hint").textContent = (hintKey ? ui(hintKey) : "") + " · " + ui("lab.esc");
    const ctlBox = wrap.querySelector("#dp-lab-ctl");
    const mk = (title, inner, fn) => { const b = document.createElement("button"); b.type = "button"; b.className = "dp-mv-btn"; b.title = title; b.setAttribute("aria-label", title); b.innerHTML = inner; b.addEventListener("click", fn); return b; };
    if (pv._ctl.kind === "auto") {
      const pb = mk(ui("mv.playPause"), IC.pause, () => { pv._ctl.toggle(); pb.innerHTML = pv._ctl.playing() ? IC.pause : IC.play; });
      pb.innerHTML = pv._ctl.playing() ? IC.pause : IC.play;
      ctlBox.appendChild(pb);
      ctlBox.appendChild(mk(ui("lab.reset"), IC.replay, () => pv._ctl.reset()));
    }
    if (pv._ctl.kind === "replay") ctlBox.appendChild(mk(ui("mv.replay"), IC.replay, () => pv._ctl.replay()));
    const pick = wrap.querySelector("[data-pick]");
    const syncPick = () => { pick.textContent = selectedIds(g).has(it.id) ? ui("btn.unchoose") : fmt("btn.chooseCat", { c: z(it, "category") }); };
    syncPick();
    pick.addEventListener("click", () => { DP.choose(g, it.id); syncPick(); });
    wrap.querySelectorAll("[data-close]").forEach(b => b.addEventListener("click", () => modal && modal.close()));
    requestAnimationFrame(() => { if (modal && modal.root === wrap) { wrap.querySelector(".dp-veil").classList.add("on"); lab.classList.add("on"); } });
    document.body.style.overflow = "hidden";
    lab.querySelector("[data-close]").focus();
  }

  /* ---------- export dialog ---------- */
  function colorSrcLine() {
    const st = DP.getSelected("style"), co = DP.getSelected("color");
    return co ? fmt("exp.colorSrcOverride", { s: st ? z(st, "name") : "-", c: z(co, "name") })
      : st ? fmt("exp.colorSrcStyle", { s: z(st, "name") }) : ui("exp.colorSrcNone");
  }
  function openExport() {
    closeDrawer();
    const prev = document.activeElement;
    const wrap = document.createElement("div");
    wrap.innerHTML = '<div class="dp-veil" data-close></div>' +
      '<div class="dp-modal" role="dialog" aria-modal="true" aria-labelledby="dp-exp-title" id="dp-export-modal">' +
      '<div class="dp-modal-head"><h3 class="dp-modal-title" id="dp-exp-title">' + esc(ui("exp.title")) + '</h3><div style="margin-left:auto"><button type="button" class="dp-x" data-close aria-label="' + esc(ui("btn.close")) + '">' + IC.x + "</button></div></div>" +
      '<div class="dp-modal-body" id="dp-exp-body"></div></div>';
    document.body.appendChild(wrap);
    modal = { root: wrap, kind: "export", close: () => { wrap.querySelector(".dp-veil").classList.remove("on"); wrap.querySelector(".dp-modal").classList.remove("on"); setTimeout(() => wrap.remove(), 220); document.body.style.overflow = ""; if (prev && prev.focus) prev.focus(); modal = null; }, focusEl: wrap.querySelector(".dp-modal") };
    wrap.querySelectorAll("[data-close]").forEach(b => b.addEventListener("click", () => modal && modal.close()));
    syncExportModal(wrap);
    const veil = wrap.querySelector(".dp-veil");
    requestAnimationFrame(() => { if (modal && modal.root === wrap) { veil.classList.add("on"); wrap.querySelector(".dp-modal").classList.add("on"); } });
    document.body.style.overflow = "hidden";
    wrap.querySelector(".dp-modal [data-close]").focus();
  }
  function syncExportModal(root) {
    const body = root.querySelector("#dp-exp-body");
    const has = DP.hasSelection();
    planCache = has ? DP.exportPlan() : null;
    const h1 = has ? (/^# .*/m.exec(planCache.designmd) || [""])[0] : "";
    body.innerHTML = has
      ? ['<div class="dp-exp-row dp-exp-primary"><div style="min-width:0"><div class="dp-exp-name">DESIGN.md</div>' +
         (h1 ? '<div class="dp-exp-h1">' + esc(h1) + "</div>" : "") +
         '<div class="dp-exp-desc">' + esc(ui("exp.hint")) + "</div></div>" +
         '<button type="button" class="dp-btn dp-btn-sm dp-btn-primary" data-dl="designmd">' + esc(ui("exp.primary")) + '</button></div>',
         '<div style="display:flex;gap:8px"><button type="button" class="dp-btn dp-btn-sm" data-copymd>' + esc(ui("exp.copymd")) + "</button></div>",
         '<div class="dp-modal-note">' + esc(colorSrcLine()) + "</div>",
         hiddenSelNote() ? '<div class="dp-modal-note dp-warn-note">' + esc(hiddenSelNote()) + "</div>" : "",
         '<details class="dp-exp-adv"><summary>' + esc(ui("exp.advanced")) + "</summary>" +
         ['md', "tokens", "css"].map(k => {
           const nm = { md: "design-plan.md", tokens: "tokens.json", css: "tokens.css" }[k];
           return '<div class="dp-exp-row"><div><div class="dp-exp-name">' + nm + '</div><div class="dp-exp-desc">' + esc(ui({ md: "exp.plan", tokens: "exp.tokens", css: "exp.css" }[k])) + '</div></div><button type="button" class="dp-btn dp-btn-sm" data-dl="' + k + '">' + esc(ui("exp.download")) + "</button></div>";
         }).join("") + "</details>",
         '<div class="dp-modal-note">' + ui("exp.lint") + "</div>",
         '<div class="dp-modal-note">' + ui("exp.lang") + "</div>"]
        .join("")
      : '<div class="dp-empty">' + esc(ui("exp.empty")) + "</div>";
    if (!has) return;
    body.querySelectorAll("[data-dl]").forEach(b => b.addEventListener("click", () => {
      const key = b.dataset.dl;
      const map = { md: ["design-plan.md", "text/markdown"], designmd: ["DESIGN.md", "text/markdown"], tokens: ["tokens.json", "application/json"], css: ["tokens.css", "text/css"] };
      const [fn, mime] = map[key];
      DP.download(fn, planCache[key], mime);
      toast(fmt("toast.downloaded", { f: fn }));
    }));
    body.querySelector("[data-copymd]").addEventListener("click", e => copyText(planCache.designmd, "DESIGN.md").then(ok => { if (ok) e.target.textContent = ui("exp.copied"); setTimeout(() => { if (modal) e.target.textContent = ui("exp.copymd"); }, 2000); }));
  }

  /* ---------- 组合预览（右列 sticky，任何 tab 可达） ---------- */
  const COLOR_MAP = { "background": "--bg", "foreground": "--fg", "card": "--surface", "border": "--border", "muted": "--muted", "primary": "--accent", "on primary": "--accent-fg", "destructive": "--err", "ring": "--ok" };
  function comboIcons(ic) {
    const want = ["home", "navigation", "search", "notifications", "user"];
    const picked = [];
    for (const w of want) { const s = ic.samples.find(x => x.label === w); if (s) picked.push(s); }
    for (const s of ic.samples) { if (picked.length >= 5) break; if (!picked.includes(s)) picked.push(s); }
    return picked.slice(0, 5).map(s => s.svg).join("");
  }
  function renderCombo() {
    const side = $("#dp-side");
    const st = DP.getSelected("style");
    const mo = Object.values(DP.getSelected("motion"));
    const ic = DP.getSelected("icon");
    const ty = DP.getSelected("typography");
    const co = DP.getSelected("color");
    const parts = [];
    const dlabel = n => { const d = DP.groups().find(x => x.name === n); return (d && d.label) || n; };
    if (st) parts.push(dlabel("style") + " " + z(st, "name"));
    if (mo.length) parts.push(fmt("combo.motionN", { n: mo.length }));
    if (ic) parts.push(dlabel("icon") + " " + z(ic, "name"));
    if (ty) parts.push(dlabel("typography") + " " + ty.headingFont + " + " + ty.bodyFont);
    if (co) parts.push(fmt("combo.colorOverride", { c: z(co, "name") }));
    else if (st) parts.push(fmt("combo.colorFollow", { s: z(st, "name") }));
    const nSel = (st ? 1 : 0) + mo.length + (ic ? 1 : 0) + (ty ? 1 : 0) + (co ? 1 : 0);
    const head = '<div class="dp-side-head"><span class="dp-side-title">' + esc(ui("combo.title")) + '</span><span class="dp-badge" style="margin-left:auto">' + esc(nSel ? fmt("combo.nSel", { n: nSel }) : ui("combo.live")) + "</span></div>";
    if (!parts.length) {
      side.innerHTML = '<div class="dp-side-card">' + head + '<div class="dp-side-body"><div class="dp-combo-empty"><b style="color:var(--dp-ink)">' + esc(ui("combo.emptyTitle")) + "</b><span>" + esc(ui("combo.emptyBody")) + '</span><button type="button" class="dp-btn dp-btn-sm" id="dp-combo-preset" style="justify-self:start">' + esc(ui("combo.loadPreset")) + "</button></div></div></div>";
      const b = $("#dp-combo-preset");
      if (b) b.addEventListener("click", applyPreset);
      return;
    }
    const body = document.createElement("div");
    body.className = "dp-side-card";
    const live = st && st.preview && st.preview.type === "live-css";
    let html = head + '<div class="dp-side-body"><div class="dp-mini" id="dp-combo-demo" data-autoh style="height:auto"></div>';
    if (ic) html += '<div class="dp-combo-icons">' + comboIcons(ic) + "<span>" + esc(z(ic, "name")) + "</span></div>";
    html += '<div class="dp-combo-note">' + parts.map(esc).join(" ＋ ") + esc(ui("combo.foot"));
    const hnote = hiddenSelNote();
    if (hnote) html += "<br><span class=\"dp-warn-note\">" + esc(hnote) + "</span>";
    if (co) html += ' <button type="button" class="dp-btn dp-btn-ghost dp-btn-sm" id="dp-combo-clearx" style="padding:0 6px">' + esc("× " + ui("sum.clearOverride")) + "</button>";
    if (!live && st) html += "<br>" + esc(ui("combo.noteNoCss"));
    else if (live && st.preview.generated) html += "<br>" + esc(ui("combo.noteGenerated"));
    if (!ic) html += "<br>" + esc(ui("combo.noteNoIcon"));
    if (!mo.some(m => m.preview && (m.preview.kind === "card-lift" || m.preview.kind === "card-tilt"))) html += "<br>" + esc(ui("combo.noteNoHover"));
    html += "</div></div>";
    body.innerHTML = html;
    side.innerHTML = "";
    side.appendChild(body);
    const host = body.querySelector("#dp-combo-demo");
    const el = demoEl(live ? st.id : "");
    host.appendChild(el);
    if (co) Object.entries(co.tokens).forEach(([k, v]) => { const tk = COLOR_MAP[k.toLowerCase()]; if (tk) el.style.setProperty(tk, String(v).split(" ")[0]); });
    if (ty) {
      el.style.setProperty("--font-display", STACK[fontKind(ty.headingFont, "heading", ty.category)]);
      el.style.setProperty("--font-body", STACK[fontKind(ty.bodyFont, "body", ty.category)]);
      const hd = el.querySelector(".card-title"), sv = el.querySelector(".stat-value");
      if (hd) hd.style.fontWeight = "800";
      if (sv) sv.style.fontWeight = "800";
      if (fontKind(ty.headingFont, "heading", ty.category) === "disp") { if (hd) hd.style.letterSpacing = "-.03em"; if (sv) sv.style.letterSpacing = "-.03em"; }
    }
    registerScale(host, el, 900);
    const cx = body.querySelector("#dp-combo-clearx");
    if (cx) cx.addEventListener("click", () => DP.choose("color", co.id));
    const hov = mo.find(m => m.preview && (m.preview.kind === "card-lift" || m.preview.kind === "card-tilt"));
    if (hov) applyComboHover(el, hov);
    if (RM.matches) {
      const n = document.createElement("div");
      n.className = "dp-combo-note";
      n.textContent = ui("combo.noteRM");
      body.appendChild(n);
    }
  }
  function applyComboHover(el, it) {
    const sp = it.preview.spec || {};
    el.querySelectorAll(".card, .panel").forEach(t => {
      let cur = null;
      if (sp.ty !== undefined || sp.scale !== undefined) {
        t.addEventListener("mouseenter", () => { if (cur) cur.cancel(); cur = t.animate([{ transform: "none" }, { transform: "translateY(" + (sp.ty || -4) + "px) scale(" + (sp.scale || 1) + ")" }], { duration: dur(it), easing: cubic(it), fill: "forwards" }); });
        t.addEventListener("mouseleave", () => { if (cur) cur.cancel(); cur = t.animate({ transform: "none" }, { duration: dur(it), easing: cubic(it), fill: "forwards" }); });
      } else if (sp.maxDeg) {
        t.addEventListener("mousemove", e => {
          const r = t.getBoundingClientRect();
          const dx = (e.clientX - r.left) / r.width - .5, dy = (e.clientY - r.top) / r.height - .5;
          t.style.transform = "rotateX(" + (-dy * sp.maxDeg * 2) + "deg) rotateY(" + (dx * sp.maxDeg * 2) + "deg)";
        });
        t.addEventListener("mouseleave", () => { t.style.transform = ""; });
      }
    });
  }

  /* ---------- footer / packs bar ---------- */
  function renderFooter() {
    const foot = $("#dp-foot");
    foot.innerHTML = "";
    const metas = [];
    for (const d of DP.groups()) for (const m of d.packs) if (!metas.some(x => x.id === m.id)) metas.push(m);
    const loaded = metas.length;
    const expected = (window.DP_SOURCES || []).length;
    const inner = document.createElement("div");
    inner.className = "dp-foot-inner";
    inner.innerHTML = '<div class="dp-foot-title">' + esc(fmt("foot.title", { a: loaded, b: expected })) + "</div>" +
      '<div class="dp-packbar">' + metas.map(m => {
        const n = DP.items(m.group).filter(i => i._pack === m.id).length;
        return '<div class="dp-packitem"><b>' + esc(m.id) + "</b><span>" + n + " · " + esc(m.attribution || ui("foot.noAttr")) + "</span></div>";
      }).join("") + "</div>" +
      (loaded < expected ? '<div class="dp-foot-hint" style="color:var(--dp-err)">' + esc(ui("foot.loadFail")) + "</div>" : "") +
      '<div class="dp-foot-hint">' + esc(ui("foot.hint")).replace("packs/registry.js", "<code>packs/registry.js</code>").replace("packs/example.starter/", "<code>packs/example.starter/</code>").replace("docs/adding-a-pack.md", "<code>docs/adding-a-pack.md</code>").replace("index.html", "<code>index.html</code>") + "</div>";
    foot.appendChild(inner);
  }

  /* ---------- language toggle & chrome ---------- */
  function syncLangToggle() {
    const l = DP.getLang();
    document.querySelectorAll(".dp-lang-btn").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.lang === l)));
  }
  function initLangToggle() {
    const box = $("#dp-lang");
    box.setAttribute("aria-label", ui("aria.langGroup"));
    box.querySelectorAll(".dp-lang-btn").forEach(b => {
      b.addEventListener("click", () => DP.setLang(b.dataset.lang));
    });
  }
  function syncChrome() {
    const l = DP.getLang();
    document.documentElement.lang = l === "zh" ? "zh-CN" : "en";
    document.title = ui("page.title");
    $("#dp-tagline").textContent = ui("brand.tag");
    $("#dp-combo-jump").textContent = ui("nav.combo");
    $("#dp-clear").textContent = ui("nav.clear");
    $("#dp-export").textContent = ui("nav.export");
    syncLangToggle();
  }
  function fullRender() {
    const keep = current;
    for (const grp of groups) grp.cards.forEach(c => c._stop && c._stop());
    groups.length = 0;
    $("#dp-main").innerHTML = "";
    $("#dp-foot").innerHTML = "";
    for (const gname of orderedGroups()) buildSection(gname);
    buildTabsBar();
    showTab(keep && groups.some(x => x.def.name === keep) ? keep : groups[0].def.name);
    renderFooter();
    syncChrome();
    updateSelectionUI();
    if (drawerCtx) openDrawer(drawerCtx.g, drawerCtx.it);
    else if (modal && modal.kind === "export") { modal.root.querySelector(".dp-modal-title").textContent = ui("exp.title"); syncExportModal(modal.root); }
    else if (modal && modal.kind === "lab") modal.close();
  }

  /* ---------- global keys / links ---------- */
  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && modal) { modal.close(); return; }
    if (e.key === "Tab" && modal && modal.focusEl) {
      const els = Array.from(modal.focusEl.querySelectorAll('a[href],button:not([disabled]),input,select,textarea,[tabindex]:not([tabindex="-1"])')).filter(x => x.offsetParent !== null || x === document.activeElement);
      if (!els.length) return;
      const first = els[0], last = els[els.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
  document.addEventListener("click", e => { if (e.target.closest("[data-nolink]")) e.preventDefault(); });
  window.addEventListener("pagehide", () => { for (const grp of groups) grp.cards.forEach(c => c._stop && c._stop()); });

  /* ---------- hash routing ---------- */
  function hashGroup() { const m = /^#\/([a-z-]+)/.exec(location.hash); return m ? m[1] : null; }
  window.addEventListener("hashchange", () => {
    const g = hashGroup();
    if (g && g !== current && groups.some(x => x.def.name === g)) showTab(g);
  });

  /* ---------- boot ---------- */
  $("#dp-clear").addEventListener("click", () => DP.clear());
  $("#dp-export").addEventListener("click", openExport);
  $("#dp-combo-jump").addEventListener("click", () => {
    const el = $("#dp-side");
    el.scrollIntoView({ behavior: RM.matches ? "auto" : "smooth", block: "start" });
    el.classList.remove("dp-flash"); void el.offsetWidth; el.classList.add("dp-flash");
  });
  DP.subscribe(() => {
    if (DP.getLang() !== lastLang) { lastLang = DP.getLang(); fullRender(); }
    else updateSelectionUI();
  });
  lastLang = DP.getLang();
  syncChrome();
  const lt = $("#dp-loading-text");
  if (lt) lt.textContent = ui("loading");
  initLangToggle();
  DP.load(window.DP_SOURCES, () => {
    $("#dp-main").innerHTML = "";
    const css = DP.items("style").filter(i => i.preview && i.preview.type === "live-css").map(i => i.preview.css).join("\n");
    const st = document.createElement("style");
    st.textContent = css;
    document.head.appendChild(st);
    if (!DP.groups().length) {
      $("#dp-main").innerHTML = '<div class="dp-empty" style="margin:40px 0">' + esc(ui("noPacks")) + "</div>";
      return;
    }
    for (const gname of orderedGroups()) buildSection(gname);
    buildTabsBar();
    const g0 = hashGroup();
    const target = g0 && groups.some(x => x.def.name === g0) ? g0 : groups[0].def.name;
    if (location.hash !== "#/" + target) history.replaceState(null, "", "#/" + target);
    showTab(target);
    renderFooter();
    syncChrome();
    updateSelectionUI();
    if (new URLSearchParams(location.search).get("preset") === "1" && !DP.hasSelection()) applyPreset();
  });
})();
