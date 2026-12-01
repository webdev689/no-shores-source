// The land's worker's inputs for a test, from the repository's files: what lays continent 1's zones out.
import { readFile } from 'node:fs/promises';

const content = (path: string) => readFile(new URL(`../content/world/${path}`, import.meta.url), 'utf8');

/** Two JSON objects' texts as one object's, as the page joins the forged buildings and the town's (landTexts.ts). */
const joinedTables = (first: string, second: string): string =>
  `${first.slice(0, first.lastIndexOf('}'))},${second.slice(second.indexOf('{') + 1)}`;

/** The town library's index and the layouts' builders as the land's worker is given them (terrain/landTexts.ts), from
 *  the repository's files: continent 1's zones are laid out with them, the rainforest's here without. */
export async function builders(): Promise<{ townText: string; buildersText: string }> {
  const townText = await content('town/index.json');
  const index = JSON.parse(townText) as { blocks: readonly (readonly [string, string, ...unknown[]])[] };
  const files = [...new Set(index.blocks.map((row) => row[1]))].sort();
  const forged = (name: string) => readFile(new URL(`../content/forged/${name}`, import.meta.url), 'utf8');
  const [blockFiles, buildings, townBuildings, props, parts, briefs, regions] = await Promise.all([
    Promise.all(files.map((file) => content(`town/${file}`))),
    forged('buildings.json'),
    content('town/buildings.json'),
    forged('props.json'),
    forged('parts.json'),
    content('briefs.json'),
    content('regions.json'),
  ]);
  const tables = `{"buildings":${joinedTables(buildings, townBuildings)},"props":${props},"parts":${parts}}`;
  const buildersText = `"townBlocks":[${blockFiles.join(',')}],"forged":${tables},"briefs":${briefs},"regions":${regions}`;
  return { townText, buildersText };
}
