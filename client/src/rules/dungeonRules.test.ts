import { builtFile } from '../../../server/builtForTests.ts';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { startRoomDoor } from '../../../server/roomDoor.ts';
import { pinned } from '../../../server/pinnedForTests.ts';

/** The room-wasm crate's dungeon door holds the same asks and hash (crates/room-wasm/src/dungeon_door.rs): dungeons
 *  laid by a seed and a style, the first holding a great space, the fourth of five blocks with its last a style
 *  deeper. */
const AGREED_HASH = pinned('dungeon.agreed');
const AGREED_ASKS: readonly (readonly [number, string, string])[] = [
  [1_626_091_779, 'sanctum', 'The Sanctum'],
  [2_379_951_686, 'caverns', 'The Caverns'],
  [2_290_165_107, 'crypt', 'The Crypt'],
  [911_214_541, 'cells', 'The Cells'],
  [4242, 'caverns', 'The Gull Cove'],
];

const MODULE = builtFile(new URL('../../../target/wasm32-unknown-unknown/release/room_wasm.wasm', import.meta.url));
const compiled = new WebAssembly.Module(await readFile(MODULE));

/** FNV-1a over bytes, as the crate takes it. */
function fnv1a(bytes: Uint8Array): string {
  let hash = 0xcbf29ce484222325n;
  for (const byte of bytes) hash = BigInt.asUintN(64, (hash ^ BigInt(byte)) * 0x100000001b3n);
  return hash.toString(16).padStart(16, '0');
}

/** A seeded dungeon's ask, as the crate writes it. */
const askOf = ([seed, style, name]: readonly [number, string, string]) => JSON.stringify({ seed, style, name });

test('a dungeon laid through WebAssembly is the bytes the crate lays natively', () => {
  const door = startRoomDoor(compiled);
  const text = AGREED_ASKS.map((ask) => door.layout(askOf(ask))).join('');
  assert.equal(fnv1a(new TextEncoder().encode(text)), AGREED_HASH);
  const first = JSON.parse(door.layout(askOf(AGREED_ASKS[0] ?? [0, '', '']))) as {
    spaces: unknown[];
    fallZones: unknown[];
  };
  assert.ok(first.spaces.length > 0 && first.fallZones.length === first.spaces.length, 'a great space is agreed too');
});

test('a dungeon is named by its seed and style, as the rules name it, and an ask the door cannot read is null', () => {
  const door = startRoomDoor(compiled);
  const laid = JSON.parse(door.layout(askOf([1_626_091_779, 'sanctum', 'The Saltgrass Downs']))) as { name: string };
  assert.equal(laid.name, 'Coldmouth Cloisters');
  assert.equal(door.layout(JSON.stringify({ seed: 1.5, style: 'sanctum', name: 'The Sanctum' })), 'null');
});

/** The 18 Elite Dungeons, island by island, as the room-wasm crate asks them natively
 *  (crates/room-wasm/src/dungeon_door.rs), which writes its answers for this test. */
const ELITE_PLACES = [
  'krakens-grotto',
  'pearl-tomb',
  'cinder-deep',
  'hollow-crypt',
  'black-tide-caverns',
  'pale-undercroft',
  'forsaken-cistern',
  'sandworn-vault',
  'smugglers-labyrinth',
  'silt-barrows',
  'deepwater-vault',
  'coral-halls',
  'barrow-halls',
  'saltworm-warrens',
  'mire-hollows',
  'rotwater-sewers',
  'frozen-sepulchre',
  'brine-catacombs',
] as const;
const NATIVE_ELITE = builtFile(new URL('../../../target/room-wasm/elite_layouts.json', import.meta.url));

test("every Elite Dungeon's encounters laid through WebAssembly are the ones the crate lays natively", async () => {
  const native = JSON.parse(await readFile(NATIVE_ELITE, 'utf8')) as unknown[];
  const door = startRoomDoor(compiled);
  assert.equal(native.length, ELITE_PLACES.length);
  ELITE_PLACES.forEach((place, index) => {
    const laid = JSON.parse(door.layout(JSON.stringify({ place, name: place }))) as {
      encounters: { seals: unknown[]; anchors: unknown[] };
    };
    assert.deepEqual(laid, native[index], place);
    assert.ok(laid.encounters.seals.length >= 2 && laid.encounters.anchors.length === 3, place);
  });
});
