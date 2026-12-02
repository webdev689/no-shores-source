import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';

const WORLD_DIR = fileURLToPath(new URL('./content/world/', import.meta.url));
const FORGED_DIR = fileURLToPath(new URL('./content/forged/', import.meta.url));
/** The authored world files the editors read and save: the layout, and one edits file a landmass. */
const WORLD_FILE = /^\/(layout|land\/[a-z0-9-]+)\.json$/;
/** The world's tables the game only reads, served by the dev server and copied into a build from this one list: the
 *  nodes' briefs, the list of nodes open to players and the islands' regions. */
const READ_ONLY_TABLES = ['briefs', 'open', 'regions'];
/** What the dev server only reads: the town library and its plans, the forged models' measures and the tables above. */
const READ_ONLY_FILE = new RegExp(`^/(town/(?:plans/)?[a-z]+|forged/[a-z]+|${READ_ONLY_TABLES.join('|')})\\.json$`);

async function bodyOf(request: IncomingMessage): Promise<string> {
  const parts: Buffer[] = [];
  for await (const part of request) parts.push(part as Buffer);
  return Buffer.concat(parts).toString('utf8');
}

/**
 * The World Editor and the game read content/world/ under `world/`: the layout and each landmass's edits file, which
 * the dev server also saves on PUT, and the town library and the forged models' tables, which are only read. A build
 * copies them all in, so the published pages open what is on `main`.
 */
function worldFiles(): Plugin {
  return {
    name: 'world-files',
    configureServer(server) {
      server.middlewares.use('/world', (request: IncomingMessage, response: ServerResponse, next: () => void) => {
        const read = READ_ONLY_FILE.exec(request.url ?? '')?.[1];
        if (read && request.method === 'GET') {
          const from = read.startsWith('forged/')
            ? `${FORGED_DIR}${read.slice('forged/'.length)}`
            : `${WORLD_DIR}${read}`;
          readFile(`${from}.json`)
            .then((text) => {
              response.setHeader('content-type', 'application/json');
              response.end(text);
            })
            .catch(() => {
              response.statusCode = 404;
              response.end();
            });
          return;
        }
        const name = WORLD_FILE.exec(request.url ?? '')?.[1];
        if (!name) {
          next();
          return;
        }
        const file = `${WORLD_DIR}${name}.json`;
        const answer = async () => {
          if (request.method === 'GET') {
            response.setHeader('content-type', 'application/json');
            response.end(await readFile(file));
            return;
          }
          if (request.method === 'PUT') {
            const text = await bodyOf(request);
            JSON.parse(text);
            await mkdir(dirname(file), { recursive: true });
            await writeFile(file, text);
            response.statusCode = 204;
            response.end();
            return;
          }
          response.statusCode = 405;
          response.end();
        };
        answer().catch((error: unknown) => {
          response.statusCode = (error as { code?: string }).code === 'ENOENT' ? 404 : 400;
          response.end(String(error));
        });
      });
    },
    async generateBundle() {
      const listed = async (folder: string) =>
        (await readdir(`${WORLD_DIR}${folder}`).catch(() => [])).filter((file) => file.endsWith('.json'));
      for (const name of [
        'layout.json',
        ...READ_ONLY_TABLES.map((table) => `${table}.json`),
        ...(await listed('land')).map((file) => `land/${file}`),
        ...(await listed('town')).map((file) => `town/${file}`),
        ...(await listed('town/plans')).map((file) => `town/plans/${file}`),
      ])
        this.emitFile({
          type: 'asset',
          fileName: `world/${name}`,
          source: await readFile(`${WORLD_DIR}${name}`, 'utf8'),
        });
      for (const file of (await readdir(FORGED_DIR).catch(() => [])).filter((name) => name.endsWith('.json')))
        this.emitFile({
          type: 'asset',
          fileName: `world/forged/${file}`,
          source: await readFile(`${FORGED_DIR}${file}`, 'utf8'),
        });
    },
  };
}

export default defineConfig({
  root: 'client',
  plugins: [worldFiles()],
  // The game's own thread loads its parts as it needs them, so its workers are modules that can be split.
  worker: { format: 'es' },
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    target: 'es2023',
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL('./client/index.html', import.meta.url)),
        editor: fileURLToPath(new URL('./client/editor/index.html', import.meta.url)),
        testground: fileURLToPath(new URL('./client/testground/index.html', import.meta.url)),
      },
    },
  },
});
