// What the land's worker settles a landmass with besides its edits, read once from the pages' `world/` folder: the
// town library's index for its city, and every town block file, the forged models' tables, the nodes' briefs and the
// islands' regions for its layouts, joined as the open request's members so the worker parses them once.

/** The town library's index text, and the layouts' builders as JSON members
 *  (`"townBlocks":[...],"forged":{...},"briefs": {...},"regions":[...]`); either null where the pages do not serve
 *  it. */
export interface LandTexts {
  readonly townText: string | null;
  readonly buildersText: string | null;
}

const texts = new Map<string, Promise<string>>();

/** A file of the pages' `world/` folder, fetched once however many ask: the land's texts and the city's assets read
 *  the same tables and blocks. One that fails is fetched afresh the next time. */
export function worldText(base: string, path: string): Promise<string> {
  const url = `${base}world/${path}`;
  const kept = texts.get(url);
  if (kept) return kept;
  const reading = fetch(url).then((answer) => {
    if (!answer.ok) throw new Error(`world/${path}: ${answer.status}`);
    return answer.text();
  });
  texts.set(url, reading);
  reading.catch(() => texts.get(url) === reading && texts.delete(url));
  return reading;
}

/** Two JSON objects' texts as one object's: the forged buildings' table joined by the town's buildings' plans, without
 *  reading either. Both must be objects with at least one member. */
export const joinedTables = (first: string, second: string): string =>
  `${first.slice(0, first.lastIndexOf('}'))},${second.slice(second.indexOf('{') + 1)}`;

/** Reads the land's texts; a part the pages do not serve is null, and the land is settled without it. */
export async function loadLandTexts(base: string): Promise<LandTexts> {
  const read = (path: string) => worldText(base, path);
  const townText = await read('town/index.json').catch(() => null);
  if (townText === null) return { townText, buildersText: null };
  try {
    const index = JSON.parse(townText) as { blocks: readonly (readonly [string, string, ...unknown[]])[] };
    const files = [...new Set(index.blocks.map((row) => row[1]))].sort();
    const [blockFiles, buildings, townBuildings, props, parts, briefs, regions] = await Promise.all([
      Promise.all(files.map((file) => read(`town/${file}`))),
      read('forged/buildings.json'),
      read('town/buildings.json'),
      read('forged/props.json'),
      read('forged/parts.json'),
      read('briefs.json'),
      read('regions.json'),
    ]);
    const forged = `{"buildings":${joinedTables(buildings, townBuildings)},"props":${props},"parts":${parts}}`;
    const buildersText = `"townBlocks":[${blockFiles.join(',')}],"forged":${forged},"briefs":${briefs},"regions":${regions}`;
    return { townText, buildersText };
  } catch (error) {
    console.error('the layouts cannot be built:', error);
    return { townText, buildersText: null };
  }
}
