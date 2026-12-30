/* Pack registry — THE pluggable interface.
 * Add/remove a line to plug a content pack in or out of the panel.
 * Each pack declares: group (dimension from dimensions.js), items, and a
 * source pointer {skill, repo, path} — the panel groups by dimension,
 * then category (single-per-category only), then skill source.
 * To create your own pack: copy packs/example.starter/ and follow docs/adding-a-pack.md
 */
window.DP_SOURCES = [
  "packs/styles.ui-styles/pack.js",   // 18 live-CSS styles w/ merged research material (buracules/ui-styles, MIT)
  "packs/motion.gsap17/pack.js",      // 17 motion presets in the 11-category taxonomy
  "packs/icons.sets/pack.js",         // 12 icon sets × 14 real SVG samples (Iconify data)
  "packs/typography.pairings/pack.js",// 74 font pairings
  "packs/colors.palettes/pack.js",    // 192 product-type color systems
  // "packs/example.starter/pack.js", // uncomment to see the minimal pack template
];
