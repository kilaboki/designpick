/* designpick UI — tab-routed groups (#/style…), live previews, detail drawer, export dialog, combo preview.
 * Talks to window.DP only. Zero deps, file:// safe. Pack data is repo-trusted; user input escaped via esc().
 * z(it,f) resolves localized text: pack may ship item.zh = {field: 中文}; falls back to the source field. */
(function () {
  const $ = s => document.querySelector(s);
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const RM = window.matchMedia("(prefers-reduced-motion: reduce)");
  const ZOOM_OK = window.CSS && CSS.supports && CSS.supports("zoom", "0.5");
  const GROUP_ORDER = ["style", "motion", "icon", "typography", "color"];
  const SELECT_LABEL = { single: "单选", "single-per-category": "每类单选", multi: "可多选" };
  const z = (it, f) => (it.zh && it.zh[f] != null ? it.zh[f] : it[f]);
  const zArr = (it, f) => { const v = z(it, f); return Array.isArray(v) ? v : v && typeof v === "object" ? Object.values(v) : v; };
  const svg = (d, extra) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"' + (extra || "") + ">" + d + "</svg>";
  const IC = {
    check: svg('<path d="M20 6 9 17l-5-5"/>'),
    play: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg>',
    pause: svg('<path d="M9 5v14M15 5v14"/>'),
    replay: svg('<path d="M3 12a9 9 0 1 0 3-6.7M3 4v5h5"/>'),
    x: svg('<path d="m6 6 12 12M18 6 6 18"/>', ' stroke-width="1.8"')
  };

  const groups = [];           // [{def, cards:[{g,it,el,hay,_stop}], grid, empty, sec}]
  const filters = {};          // group -> { q, packs:Set|null }
  let current = null;          // active tab group name
  let modal = null;            // { root, close, focusEl }
  let dragged = false;         // drag-then-click suppression
  let planCache = null;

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
      toast((label || "内容") + "已复制");
      return true;
    } catch (e) {
      const ta = document.createElement("textarea");
      ta.value = txt; ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      let ok = false;
      try { ok = document.execCommand("copy"); } catch (e2) { ok = false; }
      ta.remove();
      toast(ok ? (label || "内容") + "已复制" : "复制失败：请在详情中手动选择复制", ok);
      return ok;
    }
  }

  /* ---------- search haystack (matches localized + source text) ---------- */
  function hay(it) {
    return [it.name, z(it, "name"), (it.aka || []).join(" "), it.keywords, z(it, "keywords"),
      it.category, z(it, "category"), it.tagline, z(it, "tagline"), it.mood, it.bestFor, z(it, "bestFor"),
      it.style, it.blurb, it.notes, z(it, "notes"), it.era, z(it, "era"), it.tier, z(it, "tier"),
      Object.keys(it.tokens || {}).join(" "),
      it.zh ? Object.values(it.zh).map(v => (v && typeof v === "object" ? Object.values(v).join(" ") : v)).join(" ") : ""].join(" ").toLowerCase();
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
    tilt: '<div class="mv-stage"><div class="mv-card" data-t="target" style="width:126px"><div class="l" style="width:70%"></div><div class="l s" style="width:48%"></div><div class="w"></div></div></div>',
    blocks: n => '<div class="mv-stage"><div class="mv-reveal-wrap mv-blocks">' + Array.from({ length: n }, (_, i) => '<div class="b" data-t="seq">' + (i + 1) + "</div>").join("") + "</div></div>",
    pop: '<div class="mv-stage"><div class="mv-pop">' + "<i data-t='seq'></i>".repeat(9) + "</div></div>",
    scrub: '<div class="mv-stage"><div class="mv-blocks"><div class="b" data-t="target" style="width:96px"></div></div></div>',
    split: t => '<div class="mv-stage"><div class="mv-split" data-t="root">' + Array.from(t).map(c => '<span class="mk"><i data-t="seq">' + esc(c) + "</i></span>").join("") + "</div></div>",
    route: '<div class="mv-stage"><div class="mv-screens"><div class="mv-screen a"><div class="h"></div><div class="l"></div><div class="l s"></div></div><div class="mv-screen b" data-t="b"><div class="h"></div><div class="l"></div><div class="l s"></div></div></div></div>',
    flip: '<div class="mv-stage"><div class="mv-flip"><div class="g" style="right:0;top:0;width:44px;height:44px"></div><div class="g" style="right:0;bottom:0;width:44px;height:40px"></div><div class="f" data-t="target" style="left:0;top:0;width:88px;height:92px"></div></div></div>',
    para: n => '<div class="mv-stage"><div class="mv-para">' +
      '<i data-t="pl" style="left:14%;top:12%;width:74px;height:44px;background:var(--dp-accent-soft);border:1px solid var(--dp-line)"></i>' +
      (n > 1 ? '<i data-t="pl" style="right:18%;top:26%;width:58px;height:52px;background:var(--dp-surface);border:1px solid var(--dp-line)"></i><i data-t="pl" style="left:38%;top:44%;width:84px;height:38px;background:var(--dp-accent);opacity:.75"></i>' : "") +
      "</div></div>",
    shimmer: '<div class="mv-stage"><div class="mv-sk"><i data-t="sk"></i><i data-t="sk"></i><i data-t="sk"></i></div></div>',
    dots: n => '<div class="mv-stage"><div class="mv-dots">' + "<i data-t='seq'></i>".repeat(n) + "</div></div>",
    carousel: '<div class="mv-stage"><div class="mv-carou"><div class="strip" data-t="strip">' +
      '<div class="slide"><i></i><i></i><i></i></div><div class="slide"><i style="background:var(--dp-surface2)"></i><i></i><i></i></div><div class="slide"><i style="background:var(--dp-accent-soft)"></i><i></i><i></i></div></div></div></div>'
  };

  function buildMotionPV(g, it) {
    const pv = document.createElement("div");
    pv.className = "dp-pv dp-mv";
    pv.setAttribute("data-nodetail", "");
    const k = it.preview.kind, sp = it.preview.spec || {};
    const html = {
      "card-lift": MVB.lift, "card-tilt": MVB.tilt, "pop-grid": MVB.pop, "scrub-reveal": MVB.scrub,
      "route-change": MVB.route, "flip-morph": MVB.flip, shimmer: MVB.shimmer, carousel: MVB.carousel
    }[k] || ({
      reveal: () => MVB.blocks(sp.n || 3), "split-text": () => MVB.split(sp.text || "MOTION"),
      parallax: () => MVB.para(sp.layers || 1), dots: () => MVB.dots(sp.n || 3)
    }[k] || (() => MVB.blocks(3)))();
    pv.innerHTML = html;
    const q = s => pv.querySelector(s);
    const anims = [];
    const auto = it.triggerKind === "auto";
    let stopped = false, timer = 0;
    const A = (el, kf, opt) => { const a = el.animate(kf, Object.assign({ fill: "forwards", easing: cubic(it), duration: dur(it) }, opt)); anims.push(a); return a; };

    function staggerSeq(sel, kfFn, dStep) {
      pv.querySelectorAll(sel).forEach((el, i) => A(el, kfFn(el, i), { delay: i * (dStep != null ? dStep : (sp.stagger || 0)) }));
    }
    function playOnce() {
      anims.length = 0;
      const seqEls = pv.querySelectorAll('[data-t="seq"]');
      if (RM.matches) { seqEls.forEach(el => { el.style.opacity = "1"; el.style.transform = "none"; }); return; }
      if (k === "reveal") staggerSeq('[data-t="seq"]', () => [{ opacity: 0, transform: "translateY(" + (sp.ty || 20) + "px)" }, { opacity: 1, transform: "none" }]);
      if (k === "pop-grid") staggerSeq('[data-t="seq"]', () => [{ opacity: 0, transform: "scale(" + (sp.scale || .9) + ") translateY(" + (sp.ty || 12) + "px)" }, { opacity: 1, transform: "none" }]);
      if (k === "split-text") staggerSeq('[data-t="seq"]', () => [{ transform: "translateY(105%)" }, { transform: "none" }], sp.stagger || 25);
      if (k === "dots") staggerSeq('[data-t="seq"]', () => [{ transform: "translateY(0)" }, { transform: "translateY(-8px)" }, { transform: "translateY(0)" }], 150);
      if (k === "scrub-reveal" || k === "parallax") setScrub(pv._p == null ? .35 : pv._p);
    }
    function autoLoop() {
      if (timer) { clearTimeout(timer); clearInterval(timer); timer = 0; }
      if (k === "shimmer") pv.querySelectorAll('[data-t="sk"]').forEach((el, i) => { const a = el.animate([{ backgroundPosition: "200% 0" }, { backgroundPosition: "-200% 0" }], { duration: 1600, delay: i * 120, iterations: Infinity, easing: "linear", fill: "both" }); anims.push(a); });
      if (k === "dots") pv.querySelectorAll('[data-t="seq"]').forEach((el, i) => { const a = el.animate([{ transform: "translateY(0)" }, { transform: "translateY(-8px)" }, { transform: "translateY(0)" }], { duration: 720, delay: i * 160, iterations: Infinity, easing: cubic(it), fill: "both" }); anims.push(a); });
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
        const strip = q('[data-t="strip"]'); let idx = 0;
        timer = setInterval(() => {
          if (stopped) return;
          idx = (idx + 1) % 3;
          strip.animate([{ transform: "translateX(" + (-idx * 150) + "px)" }], { duration: 420, easing: cubic(it), fill: "both" });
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
    if (k === "scrub-reveal" || k === "parallax") {
      const bar = document.createElement("div");
      bar.className = "mv-scrub";
      bar.setAttribute("data-nodetail", "");
      bar.innerHTML = '<span class="rail"><span class="fill"></span><span class="knob"></span></span>';
      pv.appendChild(bar);
      const rail = bar.querySelector(".rail");
      let sx = 0;
      const move = e => {
        if (Math.abs(e.clientX - sx) > 4) dragged = true;
        const r = rail.getBoundingClientRect();
        setScrub(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)));
      };
      bar.addEventListener("pointerdown", e => { dragged = false; sx = e.clientX; bar.setPointerCapture(e.pointerId); move(e); });
      bar.addEventListener("pointermove", e => { if (e.buttons) move(e); });
      setScrub(.35);
    }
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
        t.style.transition = "transform " + dur(it) + "ms " + cubic(it);
        t.style.transform = "rotateX(" + (-dy * (sp.maxDeg || 6) * 2) + "deg) rotateY(" + (dx * (sp.maxDeg || 6) * 2) + "deg)";
      });
      pv.addEventListener("mouseleave", () => { t.style.transform = ""; });
    }

    /* controls */
    const ctl = document.createElement("div"); ctl.className = "dp-mv-ctl";
    const btn = (title, inner, fn) => { const b = document.createElement("button"); b.type = "button"; b.className = "dp-mv-btn"; b.title = title; b.setAttribute("aria-label", title); b.innerHTML = inner; b.addEventListener("click", e => { e.stopPropagation(); fn(); }); return b; };
    let playing = false;
    if (auto) {
      const b = btn("播放 / 暂停", IC.pause, () => {
        if (playing) { anims.forEach(a => a.pause()); stopped = true; playing = false; b.innerHTML = IC.play; }
        else {
          if (k === "carousel" && timer) { clearInterval(timer); timer = 0; }
          anims.forEach(a => { try { a.cancel(); } catch (e) {} });
          anims.length = 0;
          stopped = false; autoLoop();
          playing = true; b.innerHTML = IC.pause;
        }
      });
      ctl.appendChild(b);
    }
    if (it.triggerKind === "replay") {
      ctl.appendChild(btn("重播", IC.replay, () => playOnce()));
      if (k === "reveal" || k === "pop-grid" || k === "split-text") playOnce();
    }
    if (ctl.children.length) pv.appendChild(ctl);
    if (auto) {
      if (RM.matches) {
        const n = document.createElement("span"); n.className = "mv-note";
        n.style.cssText = "position:absolute;top:8px;left:8px;font-size:10.5px;color:var(--dp-ink3);background:var(--dp-surface);border:1px solid var(--dp-line);border-radius:4px;padding:1px 6px";
        n.textContent = "reduced-motion：已暂停";
        pv.appendChild(n);
        const pb = pv.querySelector(".dp-mv-btn");
        if (pb) { pb.innerHTML = IC.play; pb.title = "播放（系统偏好已暂停自动播放）"; }
      } else { autoLoop(); playing = true; }
    }
    const note = { hover: "悬停体验", mousemove: "移动鼠标体验", scrub: "拖动下方滑条体验" }[it.triggerKind];
    if (note) { const n = document.createElement("span"); n.className = "mv-note"; n.textContent = note; pv.appendChild(n); }
    pv._stop = function () {
      stopped = true;
      if (timer) { clearInterval(timer); clearTimeout(timer); timer = 0; }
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
    card.setAttribute("aria-label", "查看 " + z(it, "name") + " 详情");
    const pv = it._pv();
    if (pv) card.appendChild(pv);
    const chk = document.createElement("button");
    chk.type = "button"; chk.className = "dp-check"; chk.title = "选择 / 取消选择";
    chk.setAttribute("aria-label", "选择 " + z(it, "name"));
    chk.innerHTML = IC.check;
    chk.addEventListener("click", e => { e.stopPropagation(); DP.choose(g, it.id); });
    card.appendChild(chk);
    const meta = document.createElement("div"); meta.className = "dp-meta";
    meta.innerHTML = it._meta();
    card.appendChild(meta);
    card.addEventListener("click", e => {
      if (e.target.closest("button, input, a, label, [data-nodetail]")) return;
      if (dragged) { dragged = false; return; }
      openDrawer(g, it);
    });
    card.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openDrawer(g, it); } });
    const entry = { g, it, el: card, hay: hay(it) };
    const mv = card.querySelector(".dp-mv");
    if (mv) entry._stop = () => mv._stop && mv._stop();
    return entry;
  }

  function metaStyle(it) {
    const extra = it._pack === "styles.ui-styles" ? "live" : it._pack === "styles.gallery" ? (it.slug || "") : it._pack === "styles.deep" ? z(it, "type") : "";
    const tags = [];
    if (it.era) tags.push(z(it, "era"));
    if (it.complexity) tags.push("复杂度 " + z(it, "complexity"));
    if (it.type && it._pack === "styles.deep") tags.push(z(it, "type"));
    return '<div class="dp-name">' + esc(z(it, "name")) + (extra ? '<span class="dp-name-extra">' + esc(extra) + "</span>" : "") + "</div>" +
      '<div class="dp-line2">' + esc(z(it, "tagline") || z(it, "description")) + "</div>" +
      (tags.length ? '<div class="dp-tagrow">' + tags.map(t => '<span class="dp-tagx">' + esc(t) + "</span>").join("") + "</div>" : "");
  }
  function metaMotion(it) {
    return '<div class="dp-name">' + esc(z(it, "name")) + '<span class="dp-name-extra">' + esc(z(it, "tier")) + "</span></div>" +
      '<div class="dp-line2">Do：' + esc(z(it, "do")) + " ｜ Don't：" + esc(z(it, "dont")) + "</div>" +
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
  function orderedGroups() {
    const defs = DP.groups();
    const head = GROUP_ORDER.filter(n => defs.some(d => d.name === n));
    return head.concat(defs.map(d => d.name).filter(n => !GROUP_ORDER.includes(n)));
  }

  function buildSection(gname) {
    const def = DP.groups().find(d => d.name === gname);
    const items = DP.items(gname);
    filters[gname] = filters[gname] || { q: "", packs: null };
    const sec = document.createElement("section");
    sec.className = "dp-sec"; sec.id = "grp-" + gname;
    sec.setAttribute("role", "tabpanel"); sec.setAttribute("aria-label", def.label);
    const byPack = {};
    items.forEach(it => { byPack[it._pack] = (byPack[it._pack] || 0) + 1; });
    sec.innerHTML =
      '<div class="dp-sec-head"><h2 class="dp-sec-title">' + esc(def.label) + "</h2>" +
      '<span class="dp-badge dp-badge-accent">' + (SELECT_LABEL[def.select] || def.select) + "</span>" +
      '<span class="dp-badge">' + items.length + " 项 · " + def.packs.length + ' 个 pack</span>' +
      '<span class="dp-sec-desc">' + esc(def.description) + "</span></div>" +
      '<div class="dp-sec-tools"><input class="dp-search" type="search" placeholder="搜索' + esc(def.label) + '（名称 / 关键词）" aria-label="搜索' + esc(def.label) + '">' +
      Object.keys(byPack).map(pid => '<button type="button" class="dp-packchip" data-pack="' + esc(pid) + '" aria-pressed="false"><b>' + esc(packShort(pid)) + "</b> · " + byPack[pid] + "</button>").join("") +
      '<span class="dp-count" data-count></span></div>';
    const grid = document.createElement("div");
    grid.className = "dp-grid";
    const empty = document.createElement("div");
    empty.className = "dp-empty dp-hidden";
    empty.textContent = "没有匹配的条目——换个关键词，或点来源 chip 取消筛选。";
    grid.appendChild(empty);
    sec.appendChild(grid);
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
    $("#dp-main").appendChild(sec);
    const grp = { def, cards: [], grid, empty, sec };
    groups.push(grp);
    return grp;
  }

  function rebuildGrid(grp) {
    grp.cards.forEach(c => c._stop && c._stop());
    grp.grid.innerHTML = "";
    grp.cards = [];
    for (const it of DP.items(grp.def.name)) {
      it._pv = () => cardPreset(grp.def.name, it);
      it._meta = () => cardMetaPreset(grp.def.name, it);
      const entry = makeCard(grp.def.name, it);
      grp.cards.push(entry);
      grp.grid.appendChild(entry.el);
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
    document.querySelectorAll(".dp-tab").forEach(t => t.setAttribute("aria-selected", String(t.dataset.g === gname)));
    window.scrollTo(0, 0);
  }

  function buildTabsBar() {
    const bar = $("#dp-tabs");
    bar.innerHTML = "";
    for (const grp of groups) {
      const b = document.createElement("button");
      b.type = "button"; b.className = "dp-tab"; b.dataset.g = grp.def.name;
      b.setAttribute("role", "tab"); b.setAttribute("aria-selected", "false");
      b.innerHTML = esc(grp.def.label) + '<span class="dp-tab-n"></span>';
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
    for (const c of grp.cards) {
      const okPack = !f.packs || f.packs.has(c.it._pack);
      const okQ = !f.q || c.hay.includes(f.q);
      const show = okPack && okQ;
      c.el.classList.toggle("dp-hidden", !show);
      if (show) n++;
    }
    grp.sec.querySelector(".dp-count").textContent = (f.q || f.packs) ? n + " / " + grp.cards.length + " 项" : "";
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

  /* ---------- summary bar ---------- */
  function renderSummary() {
    const bar = $("#dp-summary");
    bar.innerHTML = "";
    if (!DP.hasSelection()) {
      const s = document.createElement("span");
      s.className = "dp-hint";
      s.textContent = "尚未选择 —— 点卡片看详情，点卡片右上角圆圈选中；组内自动互斥。挑完点右上「导出」拿 DESIGN.md。";
      bar.appendChild(s);
      const b = document.createElement("button");
      b.type = "button"; b.className = "dp-chip"; b.textContent = "试试示例组合";
      b.addEventListener("click", applyPreset);
      bar.appendChild(b);
      return;
    }
    for (const grp of groups) {
      const gname = grp.def.name;
      const def = grp.def;
      const s = DP.getSelected(gname);
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "dp-chip";
      if (!s || (s && !Object.keys(s).length)) {
        chip.classList.add("dp-chip-empty");
        chip.textContent = def.label + " 未选";
      } else if (def.select === "single-per-category") {
        chip.innerHTML = '<span class="dp-chip-g">' + esc(def.label) + "</span>" + Object.keys(s).length + " 项";
      } else {
        chip.innerHTML = IC.check + '<span class="dp-chip-g">' + esc(def.label) + "</span>" + esc(z(s, "name"));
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
    }
    const clr = document.createElement("button");
    clr.type = "button"; clr.className = "dp-chip dp-chip-empty"; clr.textContent = "× 清除全部";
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
    toast("已载入示例组合，可逐个替换");
  }

  /* ---------- detail drawer ---------- */
  function sec(h, inner) { return '<div class="dp-dsec"><h4>' + esc(h) + "</h4>" + inner + "</div>"; }
  function kvTable(rows) {
    return '<table class="dp-kv"><tbody>' + rows.map(([k, v, raw]) => "<tr><td>" + esc(k) + "</td><td>" + (raw ? v : esc(v)) + "</td></tr>").join("") + "</tbody></table>";
  }
  function codeBlock(code) {
    return '<div class="dp-code"><pre><code>' + esc(code) + '</code></pre><button type="button" class="dp-btn dp-btn-sm dp-copy-btn" data-copy>' + "复制</button></div>";
  }
  function listSec(h, arr, cls) {
    return sec(h, "<ul>" + arr.map(x => '<li class="' + (cls || "") + '">' + esc(x) + "</li>").join("") + "</ul>");
  }
  function detailSections(g, it) {
    const out = [];
    if (it.tagline) out.push(sec("定调 Tagline", '<p style="color:var(--dp-ink)">' + esc(z(it, "tagline")) + "</p>"));
    if (it.description) out.push(sec("说明 Description", "<p>" + esc(z(it, "description")) + "</p>"));
    const kv = [];
    if (it.era) kv.push(["年代/源流", z(it, "era")]);
    if (it.type) kv.push(["类别", z(it, "type")]);
    if (it.complexity) kv.push(["复杂度", z(it, "complexity")]);
    if (it.category) kv.push(["分类", z(it, "category")]);
    if (it.tier) kv.push(["档位", z(it, "tier")]);
    if (it.trigger) kv.push(["触发", it.trigger]);
    if (it.duration) kv.push(["时长", it.duration]);
    if (it.easing) kv.push(["缓动", it.easing + (it.cubic ? "（" + it.cubic + "）" : "")]);
    if (it.keywords) kv.push(["关键词", z(it, "keywords")]);
    if (it.style) kv.push(["形态", z(it, "style")]);
    if (it.count) kv.push(["数量", it.count]);
    if (it.license) kv.push(["许可", it.license]);
    if (it.install) kv.push(["安装", it.install]);
    if (it.gallery) kv.push(["画廊", '<a href="' + esc(it.gallery) + '" target="_blank" rel="noopener">' + esc(it.gallery) + "</a>", true]);
    if (it.headingFont) kv.push(["标题字体", it.headingFont]);
    if (it.bodyFont) kv.push(["正文字体", it.bodyFont]);
    if (it.mood) kv.push(["气质", z(it, "mood")]);
    if (it.bestFor) kv.push(["适用", z(it, "bestFor")]);
    if (it.usage) kv.push(["定位", z(it, "usage")]);
    if (it.notes) kv.push(["注记", z(it, "notes")]);
    if (it.lightMode) kv.push(["明/暗/移动/无障碍", [it.lightMode, it.darkMode, it.mobile, it.accessibility].filter(Boolean).join(" / ")]);
    if (kv.length) out.push(sec("属性", kvTable(kv)));
    const use = zArr(it, "use");
    if ((use || []).length) out.push(listSec("适用 Use", use, "dp-li-good"));
    const av = zArr(it, "avoid");
    if (Array.isArray(av) && av.length) out.push(listSec("回避 Avoid", av, "dp-li-bad"));
    else if (av && typeof av === "string") out.push(sec("回避 Avoid", "<p>" + esc(av) + "</p>"));
    if (it.do) out.push(listSec("要点 Do", [z(it, "do")], "dp-li-good"));
    if (it.dont) out.push(listSec("禁忌 Don't", [z(it, "dont")], "dp-li-bad"));
    if (it.perf) out.push(sec("性能", "<p>" + esc(z(it, "perf")) + "</p>"));
    if (it.framework) out.push(sec("框架注意", "<p>" + esc(z(it, "framework")) + "</p>"));
    const feats = zArr(it, "features");
    if ((feats || []).length) out.push(sec("风格特征", "<ul>" + feats.map(f => "<li><b>" + esc(f.t) + "</b>：" + esc(f.d) + "</li>").join("") + "</ul>"));
    if ((it.palette || []).length) out.push(sec("色板", '<div class="dp-swatch-line">' + it.palette.map(p => '<i style="background:' + esc(p.hex) + '" title="' + esc(p.hex + (p.label ? " · " + p.label : "")) + '"></i>').join("") + "</div><p style='margin-top:6px'>" + it.palette.map(p => "<code>" + esc(p.hex) + "</code>").join(" ") + "</p>"));
    const sw = v => '<code>' + esc(v) + '</code> <span style="display:inline-block;width:26px;height:13px;border-radius:3px;border:1px solid var(--dp-line);vertical-align:-2px;background:' + esc(String(v).split(" ")[0]) + '"></span>';
    if (it.tokens && g !== "color") out.push(sec("设计变量", kvTable(Object.entries(it.tokens).map(([k, v]) => [k, sw(v), true]))));
    if (it.tokens && g === "color") out.push(sec("色板 Tokens", kvTable(Object.entries(it.tokens).map(([k, v]) => [k, sw(v), true]))));
    const rules = zArr(it, "rules");
    if (rules) out.push(listSec("使用规则", rules));
    if (it.samples) out.push(sec("代表图标", '<div class="dp-iconpv" style="border:1px solid var(--dp-line);border-radius:var(--dp-r2);grid-template-columns:repeat(7,1fr)">' + it.samples.map(s => '<span class="dp-ic" title="' + esc(s.label) + " · " + esc(s.icon) + '">' + s.svg + "</span>").join("") + "</div><p style='margin-top:6px;font-size:12px'>" + it.samples.map(s => "<code>" + esc(s.icon) + "</code>").join(" ") + "</p>"));
    if (it.headingFont) out.push(sec("样字", '<div class="dp-fontpv" style="border:1px solid var(--dp-line);border-radius:var(--dp-r2)"><div class="fp-head ' + FCLS[fontKind(it.headingFont, "heading", it.category)] + '">大道至简 Less, but better</div><div class="fp-body ' + FCLS[fontKind(it.bodyFont, "body", it.category)] + '">The quick brown fox jumps over the lazy dog · 0123456789 中英混排。</div></div>'));
    if (it.gfonts) out.push(sec("Google Fonts 链接（生产环境建议本地托管 woff2）", codeBlock(it.gfonts)));
    if (it.cssImport) out.push(sec("CSS @import", codeBlock(it.cssImport)));
    if (it.tailwind) out.push(sec("Tailwind 配置", codeBlock(it.tailwind)));
    if (it.promptKeywords) out.push(sec("AI prompt 关键词", codeBlock(z(it, "promptKeywords"))));
    if (it.cssKeywords) out.push(sec("CSS/技术要点", codeBlock(z(it, "cssKeywords"))));
    if (it.checklist) out.push(sec("实现清单", "<p>" + esc(z(it, "checklist")) + "</p>"));
    if (it.designVars) out.push(sec("设计变量说明", codeBlock(z(it, "designVars"))));
    if (it.effects) out.push(sec("效果基调", "<p>" + esc(z(it, "effects")) + "</p>"));
    if (it.recipe) out.push(sec("关键 CSS 配方", codeBlock(it.recipe)));
    if (it.gsap) out.push(sec("GSAP 实现片段", codeBlock(it.gsap)));
    if (it.blurb) out.push(sec("定位", "<p>" + esc(z(it, "blurb")) + "</p>"));
    const aka = zArr(it, "aka");
    if ((aka || []).length) out.push(sec("别名", "<p>" + esc(aka.join(" · ")) + "</p>"));
    return out;
  }

  function openDrawer(g, it) {
    closeDrawer();
    const def = DP.groups().find(d => d.name === g);
    const prev = document.activeElement;
    const wrap = document.createElement("div");
    wrap.innerHTML = '<div class="dp-veil" id="dp-drawer-veil"></div>' +
      '<div class="dp-drawer" role="dialog" aria-modal="true" aria-labelledby="dp-drawer-title" id="dp-drawer">' +
      '<div class="dp-drawer-head"><div style="min-width:0"><h3 class="dp-drawer-title" id="dp-drawer-title">' + esc(z(it, "name")) + '</h3><div class="dp-drawer-sub">' + esc(def.label) + " · 来自 " + esc(it._pack) + "</div></div>" +
      '<button type="button" class="dp-x" data-close aria-label="关闭">' + IC.x + "</button></div>" +
      '<div class="dp-drawer-body">' + detailSections(g, it).join("") + "</div>" +
      '<div class="dp-drawer-foot"><button type="button" class="dp-btn dp-btn-primary" data-choose></button><button type="button" class="dp-btn" data-close>关闭</button></div></div>';
    document.body.appendChild(wrap);
    const root = wrap;
    const veil = wrap.querySelector(".dp-veil"), drawer = wrap.querySelector(".dp-drawer");
    modal = { root, close: () => { veil.classList.remove("on"); drawer.classList.remove("on"); setTimeout(() => root.remove(), 220); document.body.style.overflow = ""; if (prev && prev.focus) prev.focus(); modal = null; }, focusEl: drawer };
    const syncBtn = () => {
      const sel = selectedIds(g).has(it.id);
      root.querySelector("[data-choose]").textContent = sel ? "取消选择" : (def.select === "single-per-category" ? "选择此项（" + z(it, "category") + "）" : "选择此项");
    };
    syncBtn();
    root.querySelectorAll("[data-close]").forEach(b => b.addEventListener("click", () => modal && modal.close()));
    veil.addEventListener("click", () => modal && modal.close());
    root.querySelector("[data-choose]").addEventListener("click", () => { DP.choose(g, it.id); syncBtn(); });
    root.querySelectorAll("[data-copy]").forEach(b => b.addEventListener("click", () => copyText(b.parentElement.querySelector("code").textContent, "内容")));
    requestAnimationFrame(() => { veil.classList.add("on"); drawer.classList.add("on"); });
    document.body.style.overflow = "hidden";
    drawer.querySelector("[data-close]").focus();
  }
  function closeDrawer() { if (modal && modal.root.querySelector(".dp-drawer")) modal.close(); }

  /* ---------- export dialog ---------- */
  function openExport() {
    closeDrawer();
    const prev = document.activeElement;
    const wrap = document.createElement("div");
    wrap.innerHTML = '<div class="dp-veil" data-close></div>' +
      '<div class="dp-modal" role="dialog" aria-modal="true" aria-labelledby="dp-exp-title" id="dp-export-modal">' +
      '<div class="dp-modal-head"><h3 class="dp-modal-title" id="dp-exp-title">导出设计方案</h3><div style="margin-left:auto"><button type="button" class="dp-x" data-close aria-label="关闭">' + IC.x + "</button></div></div>" +
      '<div class="dp-modal-body" id="dp-exp-body"></div></div>';
    document.body.appendChild(wrap);
    modal = { root: wrap, close: () => { wrap.querySelector(".dp-veil").classList.remove("on"); wrap.querySelector(".dp-modal").classList.remove("on"); setTimeout(() => wrap.remove(), 220); document.body.style.overflow = ""; if (prev && prev.focus) prev.focus(); modal = null; }, focusEl: wrap.querySelector(".dp-modal") };
    wrap.querySelectorAll("[data-close]").forEach(b => b.addEventListener("click", () => modal && modal.close()));
    syncExportModal(wrap);
    const veil = wrap.querySelector(".dp-veil");
    requestAnimationFrame(() => { veil.classList.add("on"); wrap.querySelector(".dp-modal").classList.add("on"); });
    document.body.style.overflow = "hidden";
    wrap.querySelector(".dp-modal [data-close]").focus();
  }
  function syncExportModal(root) {
    const body = root.querySelector("#dp-exp-body");
    const has = DP.hasSelection();
    planCache = has ? DP.exportPlan() : null;
    body.innerHTML = has
      ? ['<div class="dp-exp-row"><div><div class="dp-exp-name">DESIGN.md</div><div class="dp-exp-desc">google-labs-code/design.md 规范格式：front-matter 令牌 + 设计规范正文，AI 智能体直接消费</div></div><button type="button" class="dp-btn dp-btn-sm dp-btn-primary" data-dl="designmd">下载</button></div>',
         '<div class="dp-exp-row"><div><div class="dp-exp-name">design-plan.md</div><div class="dp-exp-desc">增强版中文设计方案（风格说明 / GSAP 片段 / 图标映射表 / 工程验收底线）</div></div><button type="button" class="dp-btn dp-btn-sm" data-dl="md">下载</button></div>',
         '<div class="dp-exp-row"><div><div class="dp-exp-name">tokens.json</div><div class="dp-exp-desc">机读令牌：选择项的 id / 来源 / 变量全量</div></div><button type="button" class="dp-btn dp-btn-sm" data-dl="tokens">下载</button></div>',
         '<div class="dp-exp-row"><div><div class="dp-exp-name">tokens.css</div><div class="dp-exp-desc">:root CSS 变量 + 关键配方，可直接 link 进项目</div></div><button type="button" class="dp-btn dp-btn-sm" data-dl="css">下载</button></div>',
         '<div style="display:flex;gap:8px;margin-top:2px"><button type="button" class="dp-btn dp-btn-sm" data-copymd>复制 DESIGN.md 全文</button></div>',
         '<div class="dp-modal-note">DESIGN.md 导出后可用 <code>npx @google/design.md lint DESIGN.md</code> 自检（该命令走 npm registry 下载，需联网）。</div>']
        .join("")
      : '<div class="dp-empty">尚未选择任何内容 —— 先在上方各分组 tab 里挑：风格 / 动效 / 图标 / 字体 / 配色，选择会自动保存（localStorage），回来接着挑。</div>';
    if (!has) return;
    body.querySelectorAll("[data-dl]").forEach(b => b.addEventListener("click", () => {
      const key = b.dataset.dl;
      const map = { md: ["design-plan.md", "text/markdown"], designmd: ["DESIGN.md", "text/markdown"], tokens: ["tokens.json", "application/json"], css: ["tokens.css", "text/css"] };
      const [fn, mime] = map[key];
      DP.download(fn, planCache[key], mime);
      toast("已下载 " + fn);
    }));
    body.querySelector("[data-copymd]").addEventListener("click", e => copyText(planCache.designmd, "DESIGN.md").then(ok => { if (ok) e.target.textContent = "已复制 ✓"; setTimeout(() => { if (modal) e.target.textContent = "复制 DESIGN.md 全文"; }, 2000); }));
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
    if (st) parts.push("风格 " + z(st, "name"));
    if (mo.length) parts.push("动效 " + mo.length + " 条");
    if (ic) parts.push("图标 " + z(ic, "name"));
    if (ty) parts.push("字体 " + ty.headingFont + " + " + ty.bodyFont);
    if (co) parts.push("配色 " + z(co, "name"));
    const head = '<div class="dp-side-head"><span class="dp-side-title">你的项目会长这样</span><span class="dp-badge" style="margin-left:auto">' + (parts.length ? parts.length + " 项已选" : "实时合成") + "</span></div>";
    if (!parts.length) {
      side.innerHTML = '<div class="dp-side-card">' + head + '<div class="dp-side-body"><div class="dp-combo-empty"><b style="color:var(--dp-ink)">组合预览：还没开始</b><span>先选一个<b>视觉风格</b>（推荐 live 标签的 18 种，可真实渲染），再配图标 / 字体 / 配色 —— 这个区域会实时合成一个可交互的界面样张；动效类选中 hover 后会应用到样张卡片上。</span><button type="button" class="dp-btn dp-btn-sm" id="dp-combo-preset" style="justify-self:start">载入示例组合</button></div></div></div>';
      const b = $("#dp-combo-preset");
      if (b) b.addEventListener("click", applyPreset);
      return;
    }
    const body = document.createElement("div");
    body.className = "dp-side-card";
    const live = st && st.preview && st.preview.type === "live-css";
    let html = head + '<div class="dp-side-body"><div class="dp-mini" id="dp-combo-demo" data-autoh style="height:auto"></div>';
    if (ic) html += '<div class="dp-combo-icons">' + comboIcons(ic) + "<span>" + esc(z(ic, "name")) + "</span></div>";
    html += '<div class="dp-combo-note">' + (parts.map(esc).join(" ＋ ")) + "；点导出拿 DESIGN.md / tokens.css 交给 AI 编码智能体。";
    if (!live && st) html += "<br>注：该风格为描述型数据（无内联 CSS），样张按中性基座呈现，导出内容不受影响。";
    if (!ic) html += "<br>注：未选图标系列，导航暂用文字链接。";
    if (!mo.some(m => m.preview && (m.preview.kind === "card-lift" || m.preview.kind === "card-tilt"))) html += "<br>注：hover 类动效选中后会应用到下方样张卡片。";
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
    const hov = mo.find(m => m.preview && (m.preview.kind === "card-lift" || m.preview.kind === "card-tilt"));
    if (hov) applyComboHover(el, hov);
    if (RM.matches) {
      const n = document.createElement("div");
      n.className = "dp-combo-note";
      n.textContent = "系统偏好 reduced-motion：hover 动效已停用。";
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
    const metas = [];
    for (const d of DP.groups()) for (const m of d.packs) if (!metas.some(x => x.id === m.id)) metas.push(m);
    const loaded = metas.length;
    const expected = (window.DP_SOURCES || []).length;
    const inner = document.createElement("div");
    inner.className = "dp-foot-inner";
    inner.innerHTML = '<div class="dp-foot-title">已挂载 packs · ' + loaded + " / " + expected + "</div>" +
      '<div class="dp-packbar">' + metas.map(m => {
        const n = DP.items(m.group).filter(i => i._pack === m.id).length;
        return '<div class="dp-packitem"><b>' + esc(m.id) + "</b><span>" + n + " 条 · " + esc(m.attribution || "attribution 未标注") + "</span></div>";
      }).join("") + "</div>" +
      (loaded < expected ? '<div class="dp-foot-hint" style="color:var(--dp-err)">部分 pack 加载失败——详见浏览器控制台（console）。</div>' : "") +
      '<div class="dp-foot-hint">插拔内容 = 编辑 <code>packs/registry.js</code> 一行；新增内容 = 复制 <code>packs/example.starter/</code> 后在 registry 注册（见 docs/adding-a-pack.md）。本面板零依赖、零构建，双击 index.html 即可离线使用。</div>';
    foot.appendChild(inner);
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
  DP.subscribe(updateSelectionUI);
  DP.load(window.DP_SOURCES, () => {
    $("#dp-main").innerHTML = "";
    const css = DP.items("style").filter(i => i.preview && i.preview.type === "live-css").map(i => i.preview.css).join("\n");
    const st = document.createElement("style");
    st.textContent = css;
    document.head.appendChild(st);
    if (!DP.groups().length) {
      $("#dp-main").innerHTML = '<div class="dp-empty" style="margin:40px 0">未加载到任何 pack —— 请确认 packs/registry.js 与 packs/* 目录同 index.html 同级存在（本面板禁用 fetch，用 script 注入，控制台会列出失败的 pack）。</div>';
      $("#dp-loading-text") && $("#dp-loading-text").remove();
      return;
    }
    for (const gname of orderedGroups()) buildSection(gname);
    buildTabsBar();
    const g0 = hashGroup();
    const target = g0 && groups.some(x => x.def.name === g0) ? g0 : groups[0].def.name;
    if (location.hash !== "#/" + target) history.replaceState(null, "", "#/" + target);
    showTab(target);
    renderFooter();
    updateSelectionUI();
    if (new URLSearchParams(location.search).get("preset") === "1" && !DP.hasSelection()) applyPreset();
  });
})();
