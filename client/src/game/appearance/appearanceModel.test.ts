import assert from 'node:assert/strict';
import { test } from 'node:test';
import angler from '../../../../content/fishing/angler.json' with { type: 'json' };
import { COSMETICS } from '../../forge/cosmetics.ts';
import type { GearState } from '../../network/gearMessages.ts';
import { plainDress } from '../../player/dressing.ts';
import { EMBLEMS } from '../../plus/emblemArt.ts';
import { appearanceRows, cosmeticTiles, howHad, previewDress, previewedTile } from './appearanceModel.ts';

const number = (id: string) => COSMETICS.findIndex((each) => each.id === id);
const gear = (fields: Partial<GearState>) => fields as GearState;

test('three rows under their headings: every emblem, every dye of the catalogue, then every skin of the rod', () => {
  const rows = appearanceRows(gear({}));
  assert.deepEqual(
    rows.map((row) => row.heading),
    ['Emblem', 'Dye', 'Rod skins'],
  );
  assert.equal(rows[0]?.tiles.length, EMBLEMS.length);
  assert.equal(rows[1]?.tiles.length, COSMETICS.filter((each) => each.kind === 'dye').length);
  assert.equal(rows[2]?.tiles.length, angler.skins.length + 1, 'the plain rod and every skin');
});

test('the plain rod is always kept, a skin once bought; the one worn is marked and a click asks to wear it', () => {
  const [, , rods] = appearanceRows(gear({ rodSkins: [2], rodSkin: 2 })).map((row) => row.tiles);
  assert.deepEqual(
    rods?.filter((tile) => tile.kept).map((tile) => tile.number),
    [0, 2],
  );
  assert.equal(rods?.find((tile) => tile.worn)?.id, angler.skins[1]?.id);
  assert.deepEqual(
    [rods?.[0]?.name, rods?.[0]?.how, rods?.[1]?.how],
    ['Plain Rod', 'Every player casts with it.', 'Traded for fish by the Angler in Overlook.'],
  );
});

test('kept pieces are lit and the one worn of each kind is marked; the rest are dim', () => {
  const rows = appearanceRows(
    gear({
      emblem: 2,
      emblems: [0, 2],
      cosmetics: [number('coral'), number('grey'), number('dawnfire')],
      worn: { dye: number('coral'), coat: number('bay'), barding: number('dawnfire') },
    }),
  );
  const [emblems, dyes] = rows.map((row) => row.tiles);
  const worn = { dye: number('coral'), coat: number('bay'), barding: number('dawnfire') };
  const bardings = cosmeticTiles(gear({ cosmetics: [number('dawnfire')], worn }), 'barding', 'Barding');
  assert.deepEqual(
    emblems?.filter((tile) => tile.kept).map((tile) => tile.number),
    [0, 2],
  );
  assert.equal(emblems?.find((tile) => tile.worn)?.number, 2);
  assert.deepEqual(
    dyes?.filter((tile) => tile.kept).map((tile) => tile.id),
    ['own_colours', 'coral'],
    'the start dye is always kept',
  );
  assert.equal(dyes?.find((tile) => tile.worn)?.id, 'coral');
  assert.equal(bardings?.find((tile) => tile.worn)?.id, 'dawnfire');
  assert.equal(bardings?.find((tile) => tile.id === 'ember_plate')?.kept, false);
  // With no word of what is worn yet, the start pieces are.
  const fresh = appearanceRows(gear({}));
  assert.equal(fresh[1]?.tiles.find((tile) => tile.worn)?.id, 'own_colours');
  assert.equal(cosmeticTiles(gear({}), 'barding', 'Barding').find((tile) => tile.worn)?.id, 'bare');
});

test("each card says how its piece is had: the Tailor's, the Tack's, a faction's rank, or from the start", () => {
  assert.equal(howHad({ kind: 'sold', aurem: 1000, level: 1 }, 'dye'), 'Sold by the Tailor.');
  assert.equal(howHad({ kind: 'sold', aurem: 3000, level: 5 }, 'coat'), 'Sold by the Tack from level 5.');
  assert.equal(
    howHad({ kind: 'breach' }, 'barding'),
    "A chance with the Steward's first clear each week, likelier at Hard.",
  );
  assert.equal(howHad({ kind: 'sold', aurem: 9000, level: 20 }, 'barding'), 'Sold by the Tack from level 20.');
  assert.equal(howHad({ kind: 'package', faction: 1 }, 'dye'), "Found very rarely in the Stormcallers' packages.");
  assert.equal(howHad({ kind: 'angler' }, 'dye'), 'Traded for fish by the Angler in Overlook.');
  assert.equal(
    howHad({ kind: 'breach', tier: 'hard' }, 'dye'),
    "A chance with the Steward's first clear each week, on Hard.",
  );
  assert.equal(howHad({ kind: 'dungeon' }, 'dye'), "Found now and then as a dungeon's run is finished.");
  assert.equal(
    howHad({ kind: 'dungeon', tier: 'abyss' }, 'dye'),
    "Found very rarely as an Abyss Dungeon's run is finished.",
  );
  assert.equal(
    howHad({ kind: 'event', zone: 'saltgrass-downs' }, 'dye'),
    'Found very rarely as a public event is won in the Saltgrass Downs.',
  );
  assert.equal(
    howHad({ kind: 'felled', zone: 'saltgrass-downs' }, 'dye'),
    'Found very rarely on a foe felled in the Saltgrass Downs.',
  );
  assert.equal(
    howHad({ kind: 'waves', forest: 'underbough' }, 'dye'),
    "Found very rarely as the airship's waves are beaten in Underbough's forest.",
  );
  assert.equal(
    howHad({ kind: 'forest_felled', forest: 'underbough' }, 'dye'),
    "Found very rarely on a foe felled in Underbough's forest.",
  );
  assert.equal(howHad({ kind: 'faction', faction: 2, rank: 2 }, 'dye'), "Reach the Lamplighters' second rank.");
  assert.equal(howHad({ kind: 'faction', faction: 3, rank: 2 }, 'dye'), "Reach the Veiled's second rank.");
  assert.equal(howHad({ kind: 'start' }, 'coat'), 'Yours from the start.');
  const rows = appearanceRows(gear({}));
  assert.equal(
    rows[1]?.tiles.find((tile) => tile.id === 'stormcaller_blue')?.how,
    "Found very rarely in the Stormcallers' packages.",
  );
  assert.equal(rows[0]?.tiles[2]?.how, 'Reach level 10.', "an emblem's words say how it is had");
});

test('a hovered dye is worn on the display; a start piece shows the own colours', () => {
  const dress = plainDress('human', 0.3);
  const [, dyes] = appearanceRows(gear({}));
  const coral = dyes?.tiles.find((tile) => tile.id === 'coral') ?? null;
  assert.equal(previewDress(dress, coral).outfit.dye, 'coral');
  const dyed = { ...dress, outfit: { ...dress.outfit, dye: 'coral' } };
  assert.equal(previewDress(dyed, dyes?.tiles[0] ?? null).outfit.dye, null, 'Own Colours');
  assert.equal(previewDress(dress, null), dress);
});

test('the display previews the tile under the pointer, else the one the keys hold focused, else none', () => {
  const [, dyes] = appearanceRows(gear({}));
  const [first, second] = dyes?.tiles ?? [];
  assert.ok(first && second);
  const tiles = [first, second];
  const only = (wanted: unknown) => (tile: unknown) => tile === wanted;
  assert.equal(previewedTile(tiles, only(second), only(first)), second, 'the pointer before the keys');
  assert.equal(previewedTile(tiles, only(null), only(first)), first, 'the pointer gone, the tile the keys focused');
  assert.equal(previewedTile(tiles, only(null), only(null)), null, 'with neither, the player as they are');
});
