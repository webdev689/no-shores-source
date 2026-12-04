import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { type ForgedModel, meshBuilder } from '../models/model.ts';
import { SEAL_KIND } from '../network/encounterMessages.ts';
import { layDress, muralMesh, statueMesh } from './dungeonDress.ts';
import { RELIC_TURN, relicsMesh, relicStep } from './dungeonRelics.ts';
import { askLayout, type DungeonLayout, type StyleKey } from './dungeonLayout.ts';
import { COLOUR, IRON } from './dungeonMesh.ts';
import { storeyPlanes } from './dungeonStoreyPlanes.ts';

/** How near a corner held in single floats is to where it was asked. */
const EPS = 1e-4;

const STYLES: readonly StyleKey[] = ['crypt', 'halls', 'cells', 'sanctum', 'caverns', 'mines', 'chalk', 'barrow'];

/** A one-room layout in a style, dressed as given. */
function layoutOf(style: StyleKey, dress: Partial<DungeonLayout> = {}): DungeonLayout {
  const look = { style, pictures: [500, 501] as const };
  return { style, pictures: [500, 501], looks: [look], rooms: [{ look: 0 }], ...dress } as unknown as DungeonLayout;
}

/** A model's corners, and the corners of each picture it wears. */
function cornersOf(model: ForgedModel, picture?: readonly [number, number]): (readonly [number, number, number])[] {
  return model.parts
    .filter((part) => !picture || (part.archive === picture[0] && part.record === picture[1]))
    .flatMap((part) => Array.from(model.indices.subarray(part.start, part.start + part.count)))
    .map(
      (index) =>
        [
          model.positions[index * 3] ?? 0,
          model.positions[index * 3 + 1] ?? 0,
          model.positions[index * 3 + 2] ?? 0,
        ] as const,
    );
}

// On a north wall at y 3.2, from x 3.2 to 9.6: its panel's foot 0.4 m and its top 3.0 m over the floor.
const MURAL = { room: 0, cells: [1, 2], wall: 3, solid: [3.2, 3.2, 9.6, 3.32, 3] } as const;

test("each style carves its own mural on its panel, within its wall's span, under its top and close on its face", () => {
  const counts = new Set<string>();
  for (const style of STYLES) {
    const mesh = meshBuilder();
    muralMesh(mesh, layoutOf(style), MURAL, 0);
    const model = mesh.model();
    counts.add(model.positions.join());
    const stone = model.parts.filter((part) => part.archive >= 0 && part.archive !== IRON[0]);
    assert.ok(stone.length > 0, `${style}: its stone`);
    for (const part of model.parts) {
      const corners = cornersOf(model, [part.archive, part.record]);
      // Out from the wall: the shelves under the sconces' candles reach to them, the carving a hand's width.
      const most = part.archive === IRON[0] ? 0.42 : 0.12 + 0.12;
      for (const [x, y, z] of corners) {
        assert.ok(x >= 3.2 - EPS && x <= 9.6 + EPS, `${style}: ${x} along its wall`);
        assert.ok(y >= 3.2 - EPS && y <= 3.2 + most + EPS, `${style}: ${y - 3.2} m out`);
        assert.ok(z >= 0.4 - EPS && z <= 3 + EPS, `${style}: ${z} m up`);
      }
    }
  }
  assert.equal(counts.size, STYLES.length, 'no two styles alike');
});

test('a painted cave and a scratched cell draw their marks in paint and scratches, the chalk and the barrow in stone', () => {
  const pictures = (style: StyleKey) => {
    const mesh = meshBuilder();
    muralMesh(mesh, layoutOf(style), MURAL, 0);
    return new Set(mesh.model().parts.map((part) => part.archive));
  };
  assert.ok(pictures('caverns').has(COLOUR.clay) && pictures('caverns').has(COLOUR.blood), 'ochre beasts and hands');
  assert.ok(pictures('cells').has(COLOUR.crack), 'scratched tallies');
  for (const style of ['chalk', 'barrow', 'crypt'] as const)
    assert.ok(![COLOUR.clay, COLOUR.crack].some((paint) => pictures(style).has(paint)), `${style}: carved alone`);
});

test("each style's statue stands on its plinth within its solid, under its top, its bulk to the front", () => {
  const counts = new Set<string>();
  const statue = { room: 0, at: [5, 5, 0], facing: [0.6, 0.8], solid: [4.4, 4.4, 5.6, 5.6, 2.7] } as const;
  for (const style of STYLES) {
    const mesh = meshBuilder();
    statueMesh(mesh, layoutOf(style), statue, 0);
    const model = mesh.model();
    counts.add(model.positions.join());
    for (const [x, y, z] of cornersOf(model)) {
      assert.ok(x >= 4.4 - EPS && x <= 5.6 + EPS && y >= 4.4 - EPS && y <= 5.6 + EPS, `${style}: ${x}, ${y}`);
      assert.ok(z >= -EPS && z <= 2.7 + EPS, `${style}: ${z} m up`);
    }
  }
  assert.equal(counts.size, STYLES.length, 'no two styles alike');
});

test('a relic turns in steps over its plinth, the same corners each step, never past its plinth or far over it', () => {
  const relic = { room: 0, at: [5, 5, 0.9], glow: [5, 5, 2.3], solid: [4.7, 4.7, 5.3, 5.3, 0.9] } as const;
  const counts = new Set<string>();
  for (const style of STYLES) {
    const layout = layoutOf(style, { relics: [relic] });
    const [first, turned] = [relicsMesh(layout, 0), relicsMesh(layout, RELIC_TURN.steps / 4)];
    assert.ok(first && turned, style);
    counts.add(first.positions.join());
    assert.equal(first.positions.length, turned.positions.length, `${style}: as many corners each step`);
    assert.notDeepEqual(first.positions, turned.positions, `${style}: turned`);
    for (const [x, y, z] of cornersOf(turned)) {
      assert.ok(Math.hypot(x - 5, y - 5) <= 0.3 + EPS, `${style}: over its plinth`);
      assert.ok(z >= 0.9 - EPS && z <= 0.9 + 0.4, `${style}: ${z - 0.9} m over it`);
    }
  }
  assert.equal(counts.size, STYLES.length, 'no two styles alike');
  assert.equal(relicsMesh(layoutOf('crypt'), 0), null, 'none where none stands');
  assert.equal(relicStep(0), 0);
  assert.equal(relicStep(RELIC_TURN.seconds / 2), RELIC_TURN.steps / 2);
  assert.equal(relicStep(RELIC_TURN.seconds * 3), 0, 'round again');
});

const roomModule = (() => {
  try {
    return new WebAssembly.Module(readFileSync('client/public/room.wasm'));
  } catch {
    return null;
  }
})();

test("an Elite Dungeon's arenas hang their seals' banners and inlay their sigils, and a dungeon draws its dressing", (context) => {
  if (!roomModule) return context.skip('room.wasm is not built: run `npm run wasm`');
  const elite = askLayout(roomModule, { place: 'pearl-tomb', name: 'The Pearl Tomb' });
  const mesh = meshBuilder();
  for (const plane of storeyPlanes(elite)) layDress(mesh, plane);
  const model = mesh.model();
  const cloth = { 1: COLOUR.litany, 2: COLOUR.weighing, 3: COLOUR.ascent, 4: COLOUR.holdfast } as const;
  const seals = elite.encounters?.seals ?? [];
  assert.ok(seals.length >= 2);
  for (const seal of seals) {
    const banners = cornersOf(model, [cloth[seal.kind as keyof typeof cloth], 0]);
    assert.ok(banners.length > 0, `the ${seal.kind} seal's banners`);
    assert.ok(Object.values(SEAL_KIND).includes(seal.kind as never));
    // Four banners a seal of a kind its own: each wall's banner its two tails and its cloth, every face of each.
    const room = elite.rooms[seal.room];
    assert.ok(room);
    const heights = banners.map(([, , z]) => z);
    assert.ok(Math.min(...heights) - (elite.floors?.[room.storey ?? 0] ?? 0) > 2.5, 'over head height');
  }
  assert.ok(cornersOf(model, [COLOUR.gold, 0]).length > 0, 'the marks worked in gold');
  const patrol = askLayout(roomModule, { seed: 3, style: 'crypt', name: '' });
  assert.ok((patrol.murals?.length ?? 0) + (patrol.relics?.length ?? 0) > 0, 'a dungeon dressed');
  const dressed = meshBuilder();
  for (const plane of storeyPlanes(patrol)) layDress(dressed, plane);
  assert.ok(dressed.model().positions.length > 0, 'and drawn');
});
