// What the land's worker settles a landmass with besides its edits, read once from the pages' `world/` folder: the
// forged props' tables, the nodes' briefs and the islands' regions for its layouts, joined as the open request's
// members so the worker parses them once. The town's plans are made in the worker itself.

/** The layouts' builders as JSON members (`"forged":{...},"briefs": {...},"regions":[...]`), or null where the pages
 *  do not serve them. */
export interface LandTexts {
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

/** Reads the land's texts; where the pages do not serve them, the land is settled without them. */
export async function loadLandTexts(base: string): Promise<LandTexts> {
  const read = (path: string) => worldText(base, path);
  try {
    const [props, parts, briefs, regions] = await Promise.all([
      read('forged/props.json'),
      read('forged/parts.json'),
      read('briefs.json'),
      read('regions.json'),
    ]);
    return { buildersText: `"forged":{"props":${props},"parts":${parts}},"briefs":${briefs},"regions":${regions}` };
  } catch (error) {
    console.error('the layouts cannot be built:', error);
    return { buildersText: null };
  }
}
