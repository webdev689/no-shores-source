// The game page's address that stands the player alone in a block of a hub town's forest, as if they had ridden
// there: the page plays alone (`?offline`), arrives in the hub town (`?at=`) and goes on into the block at `?forest=`'s
// depth (`ForestGame`). Online the depth is not read: a server's room judges an arrival by the trip kept on the
// character (`server/arrival.ts`). It imports nothing, so another page's bundle (the Test Ground) links with it.

/** The hub towns past whose ride's end a forest lies, by node id: each one `content/explore` lays a forest for. */
export const FOREST_HUBS: readonly string[] = ['underbough'];

/** The game page's query that stands the player alone in block `depth` of `hub`'s forest of this week. */
export const exploreHref = (hub: string, depth: number): string =>
  `?offline&at=${encodeURIComponent(hub)}&forest=${depth}`;

/** The depth of the block of the forest a page's query (`search`) asks to stand in, 1 the first; none online, or for
 *  no whole depth from 1. */
export function forestAsked(search: string): number | null {
  const asking = new URLSearchParams(search);
  const asked = asking.get('forest') ?? '';
  const depth = Number(asked);
  return asking.has('offline') && /^[1-9]\d*$/.test(asked) && Number.isSafeInteger(depth) ? depth : null;
}
