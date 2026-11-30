import assert from 'node:assert/strict';
import { test } from 'node:test';
import { COLOUR_LAYERS } from '../city/pictures.ts';
import { readFileSync } from 'node:fs';
import type { PropTable } from '../models/tables.ts';
import { propModel } from '../models/props.ts';
import { DUNGEON_LAYERS, dungeonBook, FOUL_FLAG, PORTAL_FLAG, smallBook, WATER_FLAG } from './dungeonBook.ts';
import { digOf } from './dungeonDig.ts';
import { layDig } from './dungeonDigMesh.ts';
import { fixtureMesh } from './dungeonFixtures.ts';
import { askLayout, type StyleKey } from './dungeonLayout.ts';
import { COLOUR, dungeonMesh, ROLE } from './dungeonMesh.ts';
import { layModel } from './entrances.ts';

test("a dungeon set's pictures turn to the island's climate, each once, and a flame keeps the city's glow", () => {
  const book = smallBook({ climate: 'temperate', season: 'summer' }, [
    [123, 0, 'wall'],
    [123, 2, 'floor'],
    [123, 0, 'wall'],
  ]);
  assert.deepEqual(
    book.pictures.map((picture) => `${picture.archive}.${picture.record}`),
    ['323.0', '323.2'],
  );
  assert.equal(book.layerOf(123, 2), 1);
  assert.equal(book.layerOf(COLOUR.glow, 0), COLOUR_LAYERS.glow);
  const desert = smallBook({ climate: 'desert', season: 'summer' }, [[124, 4, 'wall']]);
  assert.equal(desert.pictures[0]?.archive, 24);
});

test("each colour the dungeon's shader draws takes a layer of its own, past the pictures a dungeon wears", () => {
  const book = smallBook({ climate: 'temperate', season: 'summer' }, [[123, 0, 'wall']]);
  const drawn = [
    COLOUR.glow,
    COLOUR.wax,
    COLOUR.ember,
    COLOUR.lanternGlass,
    COLOUR.crystal,
    COLOUR.fungus,
    COLOUR.gold,
  ];
  const layers = drawn.map((archive) => book.layerOf(archive, 0));
  assert.equal(new Set(layers).size, drawn.length);
  for (const layer of layers)
    assert.ok(layer > 200 && layer < PORTAL_FLAG, `${layer} lies past any dungeon's pictures`);
});

test("still water is drawn over its bed, the floor of the set it lies in, by a flag past the portal's", () => {
  const book = smallBook({ climate: 'temperate', season: 'summer' }, [
    [123, ROLE.wall, 'wall'],
    [123, ROLE.floor, 'floor'],
  ]);
  assert.equal(book.layerOf(COLOUR.water, 123), WATER_FLAG | 1);
  assert.equal(book.layerOf(COLOUR.foulWater, 123), FOUL_FLAG | WATER_FLAG | 1, 'foul water over the same bed');
  assert.equal(FOUL_FLAG & (WATER_FLAG | PORTAL_FLAG), 0);
  assert.equal(WATER_FLAG & PORTAL_FLAG, 0);
  assert.ok(WATER_FLAG > PORTAL_FLAG);
});

test("a dungeon's own pictures, a mission's dig among them, stay under the dungeon's first colour layer", (context) => {
  const roomModule = (() => {
    try {
      return new WebAssembly.Module(readFileSync('client/public/room.wasm'));
    } catch {
      return null;
    }
  })();
  if (!roomModule) return context.skip('room.wasm is not built: run `npm run wasm`');
  const props = JSON.parse(readFileSync('content/forged/props.json', 'utf8')) as PropTable;
  const first = Math.min(...Object.values(DUNGEON_LAYERS));
  const styles: readonly StyleKey[] = ['crypt', 'halls', 'cells', 'sanctum', 'caverns', 'mines', 'chalk', 'barrow'];
  const layouts = [
    askLayout(roomModule, { mission: 'mission-1', name: 'Under the Downs' }),
    ...styles.map((style) => askLayout(roomModule, { seed: 3, style, name: '' })),
  ];
  let most = 0;
  for (const layout of layouts) {
    const dig = digOf(layout);
    const model = dungeonMesh(layout, [37, 0], (mesh, plane) => {
      for (const [id, x, y, z, yaw] of plane.layout.props) {
        const prop = propModel(props, id);
        if (prop) layModel(mesh, prop, [x, y, z], yaw);
      }
      for (const fixture of plane.layout.fixtures) fixtureMesh(mesh, fixture);
      const here = dig?.storeys[plane.storey];
      if (here) layDig(mesh, plane, here, { timber: [67, 0] }, props);
    });
    const book = dungeonBook(layout, { climate: 'temperate', season: 'summer' }, [37, 0], model.parts);
    most = Math.max(most, book.pictures.length);
    assert.ok(book.pictures.length <= first, `${layout.name}: ${book.pictures.length} pictures past layer ${first}`);
  }
  assert.ok(most > 10, `the most a dungeon wore: ${most}`);
});
