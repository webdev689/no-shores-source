import assert from 'node:assert/strict';
import { copyFileSync, mkdirSync, mkdtempSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import type * as Built from './builtForTests.ts';

const ROOM = 'target/wasm32-unknown-unknown/release/room_wasm.wasm';
const ROOM_SOURCES = 'target/wasm32-unknown-unknown/release/room_wasm.d';

/** The helper copied into a repository of its own, its files dated in seconds since 1970, then loaded afresh. A
 *  module's `.d` file names its sources as cargo writes it: `<module>: <source> <source>...`. */
async function repo(dates: Record<string, number>): Promise<typeof Built> {
  const root = mkdtempSync(join(tmpdir(), 'built-'));
  for (const [file, seconds] of Object.entries({ 'crates/room/src/lib.rs': 1, ...dates })) {
    mkdirSync(join(root, file, '..'), { recursive: true });
    writeFileSync(
      join(root, file),
      file === ROOM_SOURCES ? `${join(root, ROOM)}: ${join(root, 'crates/room/src/lib.rs')}\n` : '',
    );
    utimesSync(join(root, file), seconds, seconds);
  }
  mkdirSync(join(root, 'server'));
  copyFileSync(new URL('builtForTests.ts', import.meta.url), join(root, 'server/builtForTests.ts'));
  return import(join(root, 'server/builtForTests.ts'));
}

test('a built file that is missing names the command that builds it', async () => {
  const { builtFile } = await repo({});
  assert.throws(() => builtFile('target/protocol/gear.bin'), /missing: run npm run -s fixtures/);
});

test('a file a Rust test writes is stale once anything under crates/ changes after it, and fresh before', async () => {
  const stale = await repo({ 'crates/gear/src/lib.rs': 20, 'target/protocol/gear.bin': 10 });
  assert.throws(() => stale.builtFile('target/protocol/gear.bin'), /stale: run npm run -s fixtures/);
  const fresh = await repo({ 'crates/gear/src/lib.rs': 5, 'target/protocol/gear.bin': 10 });
  assert.equal(fresh.builtFile('target/protocol/gear.bin'), 'target/protocol/gear.bin');
});

test('a file a Rust test writes is stale once a content file it is built from changes after it', async () => {
  const { builtFile } = await repo({ 'content/gear/catalogue.json': 20, 'target/protocol/gear.bin': 10 });
  assert.throws(() => builtFile('target/protocol/gear.bin'), /stale: run npm run -s fixtures/);
});

test('a WebAssembly module is stale only once one of its own sources changes after it', async () => {
  const own = await repo({ 'crates/room/src/lib.rs': 20, [ROOM]: 10, [ROOM_SOURCES]: 10 });
  assert.throws(() => own.builtFile(ROOM), /stale: run npm run -s fixtures/);
  const other = await repo({ 'crates/bake/src/lib.rs': 20, [ROOM]: 10, [ROOM_SOURCES]: 10 });
  assert.equal(other.builtFile(ROOM), ROOM, 'a crate the module does not use, which cargo leaves unbuilt');
});

test("the page's copy of a module is stale once the module is rebuilt after it", async () => {
  const copied = { [ROOM]: 10, [ROOM_SOURCES]: 10 };
  const old = await repo({ ...copied, 'client/public/room.wasm': 5 });
  assert.throws(() => old.builtFile('client/public/room.wasm'), /stale: run npm run -s fixtures/);
  const fresh = await repo({ ...copied, 'client/public/room.wasm': 15 });
  assert.equal(fresh.builtFile('client/public/room.wasm'), 'client/public/room.wasm');
});
