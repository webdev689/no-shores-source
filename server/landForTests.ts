// The land's worker's inputs for a test, from the repository's files: what lays continent 1's zones out.
import { readFile } from 'node:fs/promises';

const content = (path: string) => readFile(new URL(`../content/${path}`, import.meta.url), 'utf8');

/** The layouts' builders as the land's worker is given them (terrain/landTexts.ts), from the repository's files:
 *  continent 1's zones are laid out with them, the rainforest's here without. */
export async function builders(): Promise<{ buildersText: string }> {
  const [props, parts, briefs, regions] = await Promise.all([
    content('forged/props.json'),
    content('forged/parts.json'),
    content('world/briefs.json'),
    content('world/regions.json'),
  ]);
  return { buildersText: `"forged":{"props":${props},"parts":${parts}},"briefs":${briefs},"regions":${regions}` };
}
