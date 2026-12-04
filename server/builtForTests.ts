import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = new URL('../', import.meta.url);
const RELEASE = 'target/wasm32-unknown-unknown/release/';

let newestSource: number | undefined;

/** When anything under crates/ or content/ last changed: what the files the Rust tests write under target/ come from
 *  (the content through `include_str!` too). */
function sourcesChanged(): number {
  if (newestSource === undefined) {
    newestSource = 0;
    for (const folder of ['crates/', 'content/'].filter((each) => existsSync(new URL(each, ROOT))))
      for (const entry of readdirSync(new URL(folder, ROOT), { recursive: true, withFileTypes: true }))
        if (entry.isFile())
          newestSource = Math.max(newestSource, statSync(`${entry.parentPath}/${entry.name}`).mtimeMs);
  }
  return newestSource;
}

/** When the newest of a WebAssembly module's sources last changed, from cargo's own list of them (its `.d` file), so
 *  a change in a crate the module does not use, which cargo leaves unbuilt, never counts. */
function sourcesOf(wasm: string): number {
  const depInfo = new URL(wasm.replace(/\.wasm$/, '.d'), ROOT);
  if (!existsSync(depInfo) || !existsSync(new URL(wasm, ROOT))) return Infinity;
  const sources = readFileSync(depInfo, 'utf8').split('\n')[0].split(': ')[1]?.split(' ') ?? [];
  const changed = sources.filter((path) => existsSync(path)).map((path) => statSync(path).mtimeMs);
  return Math.max(0, ...changed);
}

/** A file the tests read that is built, not committed (the WebAssembly, the files Rust tests write under target/),
 *  given back once it is there and newer than what it is built from, or else a refusal naming the command that
 *  builds it all. A string is a path from the repository's root. */
export function builtFile<T extends URL | string>(file: T): T {
  const path = fileURLToPath(typeof file === 'string' ? new URL(file, ROOT) : file);
  if (!existsSync(path)) throw new Error(`${path} is missing: run npm run -s fixtures`);
  const shipped = /client\/public\/(\w+)\.wasm$/.exec(path);
  const wasm = shipped
    ? `${RELEASE}${shipped[1]}_wasm.wasm`
    : /target\/wasm32-unknown-unknown\/release\/\w+\.wasm$/.exec(path)?.[0];
  // The page's copy is as fresh as the module it copies, and that module as its sources; a file a Rust test writes,
  // as fresh as the crates and the content.
  const from = !wasm
    ? sourcesChanged()
    : Math.max(sourcesOf(wasm), shipped && existsSync(new URL(wasm, ROOT)) ? statSync(new URL(wasm, ROOT)).mtimeMs : 0);
  if (statSync(path).mtimeMs < from)
    throw new Error(`stale: run npm run -s fixtures (${path} is older than what it is built from)`);
  return file;
}
