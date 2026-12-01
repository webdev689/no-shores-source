// The land's worker's inputs for a test, from the repository's files: what lays continent 1's zones out.
import { readFile } from 'node:fs/promises';

const content = (path: string) => readFile(new URL(`../content/world/${path}`, import.meta.url), 'utf8');

/** The RMB index and the layouts' builders as the land's worker is given them (terrain/landTexts.ts), from the
 *  repository's files: continent 1's zones are laid out with them, the rainforest's here without. */
export async function builders(): Promise<{ rmbText: string; buildersText: string }> {
  const rmbText = await content('rmb/index.json');
  const index = JSON.parse(rmbText) as { blocks: readonly (readonly [string, string, ...unknown[]])[] };
  const files = [...new Set(index.blocks.map((row) => row[1]))].sort();
  const forged = (name: string) => readFile(new URL(`../content/forged/${name}`, import.meta.url), 'utf8');
  const [blockFiles, buildings, props, parts, briefs, regions] = await Promise.all([
    Promise.all(files.map((file) => content(`rmb/${file}`))),
    forged('buildings.json'),
    forged('props.json'),
    forged('parts.json'),
    content('briefs.json'),
    content('regions.json'),
  ]);
  const tables = `{"buildings":${buildings},"props":${props},"parts":${parts}}`;
  const buildersText = `"rmbBlocks":[${blockFiles.join(',')}],"forged":${tables},"briefs":${briefs},"regions":${regions}`;
  return { rmbText, buildersText };
}
