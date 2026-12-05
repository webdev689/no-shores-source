// The resource nodes as the forge draws them (tools/forge/tools/sprite-forge/items/nodes.py): how wide each island
// resource's picture stands, which a node's shape is measured by (`skills/nodeShapes.ts`).

/** How wide each resource's picture stands, metres: every resource at one scale, 1.2 m to each unit of the span its
 *  picture holds (tools/forge/tools/sprite-forge/specs/pictures/nodes.json), so a node stands about knee high beside a
 *  body. Keyed by the resources' ids (content/gear/resources.json). */
export const NODE_WIDTH_M: Readonly<Record<string, number>> = {
  brineglass: 1.27,
  cairn_iron: 1.16,
  heartwood_resin: 1.22,
  sunstone: 1.28,
  goldgrass_seed: 1.48,
  mistbloom: 1.33,
  windthistle: 1.27,
  bog_pearl: 1.31,
  rimecrystal: 1.22,
};
