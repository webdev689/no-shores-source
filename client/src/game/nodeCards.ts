// The resource nodes as the forge draws them (tools/forge/tools/sprite-forge/items/nodes.py): how wide each island
// resource's picture stands, which a node's shape is measured by (`skills/nodeShapes.ts`), and each node the room
// pictures (a dungeon's vein or pool) stood as a card of its picture where the room stands it.
import resources from '../../../content/gear/resources.json' with { type: 'json' };
import type { Texels } from '../combat/forgedBirds.ts';
import type { GearNode } from '../network/gearMessages.ts';
import type { Card, CardAt } from '../player/cards.ts';
import { PX_PER_M } from '../player/figures.ts';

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

/** Where the forge publishes a resource's picture. */
export const nodePicturePath = (resource: string) => `forge/nodes/${resource}.png`;

const cards = new Map<string, Card>();

/** Reads every resource's picture through `strip`, and makes each a card with `make` as it comes. */
export function loadNodeCards(
  strip: (path: string) => Promise<Texels | null>,
  make: (pixels: Uint8Array, width: number, height: number, root: readonly [number, number]) => Card,
): void {
  for (const path of Object.keys(NODE_WIDTH_M).map(nodePicturePath))
    strip(path)
      .then((texels) => {
        if (!texels || cards.has(path)) return;
        const { width, height } = texels;
        cards.set(path, make(Uint8Array.from(texels.data), width, height, [width / 2, height]));
      })
      .catch(() => undefined);
}

/** The cards of the nodes standing for the player that the room pictures (a dungeon's veins and pools): each its
 *  resource's picture at the node's place, its feet at the node's height; none for an island's own piece, nor for one
 *  whose picture has not come. */
export function nodeCardsOf(nodes: readonly GearNode[]): CardAt[] {
  return nodes.flatMap((node): CardAt[] => {
    const resource = resources.resources[node.picture ?? -1]?.id ?? '';
    const [width, card] = [NODE_WIDTH_M[resource], cards.get(nodePicturePath(resource))];
    if (!card || !width) return [];
    return [{ card, x: node.x, y: node.y, z: node.z, flip: false, scale: (width * PX_PER_M) / card.width }];
  });
}
