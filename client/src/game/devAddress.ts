// The address's development-only parameters: under `npm run dev`, or in a build made with `NODE_ENV=development`, each
// stands something in for a picture or a test; a player's page ignores them. A production page asked for one says so
// on the console, once each, and the picture driver prints it, so a picture taken on the wrong build is not trusted.

/** The address parameters only a development page reads (`footNode.ts`, `runAsked.ts`, `prologue/host.ts`,
 *  `game.ts`). */
export const DEV_ONLY = ['minute', 'hour', 'public', 'speed', 'bots', 'heroic', 'run', 'prologue', 'arrival', 'foes'];

/** Says on the console which of `search`'s development-only parameters a production page (`dev` false) ignores, one
 *  error each, and answers them. */
export function devOnlyIgnored(search: string, dev: boolean = import.meta.env?.DEV ?? false): string[] {
  if (dev) return [];
  const asked = new URLSearchParams(search);
  const ignored = DEV_ONLY.filter((name) => asked.has(name));
  for (const name of ignored)
    console.error(`&${name}= needs a development build (npm run dev, or NODE_ENV=development): this page ignores it`);
  return ignored;
}
