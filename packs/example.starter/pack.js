// Example starter pack — the minimal template for adding your own content.
// Uncomment the line in packs/registry.js to load it, then open index.html.
// The panel renders whatever you register; nothing else needs to change.
DP.registerPack({
  id: "example.starter",
  group: "style",              // join an existing group (exclusive across packs) or invent your own, e.g. "illustration"
  groupLabel: "示例：插画风格", // only used when the group is new
  select: "single",            // single | single-per-category (needs item.category) | multi
  description: "演示 pack 接线的最小示例（默认不启用，改 registry.js 一行即可挂载）",
  attribution: "example only",
  version: "1",
}, [
  {
    id: "ex-line",
    name: "Line Illustration 线描",
    tagline: "单色细线、留白为主、零填充。",
    description: "A one-item example so you can see how fields map to cards.",
    keywords: "line, minimal, monochrome",
    bestFor: "Editorial, brand pages",
    // preview types the panel understands:
    //   {type:"live-css", css:"…"}   scoped CSS over the shared demo component
    //   {type:"motion", kind, spec}   live animation (see packs/motion.gsap17)
    //   {type:"swatch"}               palette row (use with item.palette)
    //   {type:"swatch-row"}           token table swatches (use with item.tokens)
    //   {type:"font-sample"}           type specimen (headingFont/bodyFont)
    palette: [
      { hex: "#111111", label: "ink" },
      { hex: "#FAFAF9", label: "paper" },
      { hex: "#B45309", label: "accent" },
    ],
    preview: { type: "swatch" },
  },
]);
