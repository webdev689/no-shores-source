import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import type { Strip } from '../forge/compose.ts';
import { type DyeTable, PaletteSnap, type Rgb } from '../forge/dyes.ts';
import type { Outfit } from '../forge/outfit.ts';
import { FramePainter } from '../firstperson/fpFrames.ts';
import { heldPath, rodPicture } from '../firstperson/heldPictures.ts';
import { readFromRoom } from '../network/messages.ts';
import { dressFrom, wardrobeOf } from './dressing.ts';
import { gearOutfit } from './gearLooks.ts';
import { BODIES } from './heldForTests.ts';
import { carriedWithRod, figureRodLayer, heldRodLayers } from '../forge/rodLayers.ts';

const plain: Outfit = { armour: {}, garments: [], dyes: {}, right: null, left: null, drawn: true, hair: null };
const band: Rgb[] = Array.from({ length: 16 }, (_unused, step) => [step * 16, step * 16, step * 16]);
const dyes: DyeTable = { palette: band, clothing: {}, armour: { Steel: band } };

/** A whole-screen frame clear but for one texel in `colour`. */
const frame = (colour: Rgb): Strip => {
  const data = new Uint8Array(320 * 200 * 4);
  data.set([...colour, 255], (100 * 320 + 160) * 4);
  return { width: 320, height: 200, data };
};

test('the skin the room says is worn dresses the figure’s rod and the first person’s, the plain one where undrawn', async () => {
  // fish_wire_tests.rs writes it: the Driftwood and the Gilded skins bought, the Gilded worn.
  const bytes = await readFile(new URL('../../../target/protocol/gear_fish.bin', import.meta.url)).catch(() => {
    throw new Error('run `cargo test -p protocol` first: it writes target/protocol/gear_fish.bin');
  });
  const gear = readFromRoom(new Uint8Array(bytes));
  if (gear?.kind !== 'gear') return assert.fail('gear');
  const outfit = gearOutfit(gear, wardrobeOf('male', BODIES.male), plain);
  assert.equal(outfit.rod, 'gilded');
  // The figure: of every rod the fishing move draws, the worn skin's alone; the plain one where its skin is not drawn.
  const carried = ['prop_rod', 'prop_rod_driftwood', 'prop_rod_gilded', 'prop_rod_moonscale', 'prop_flask'];
  assert.deepEqual(carriedWithRod(carried, outfit.rod), ['prop_rod_gilded', 'prop_flask']);
  assert.deepEqual(carriedWithRod(['prop_rod', 'prop_flask'], outfit.rod), ['prop_rod', 'prop_flask']);
  assert.deepEqual(carriedWithRod(carried, null), ['prop_rod', 'prop_flask']);
  // Under a fish the rod bows: the worn skin's bowed layer beside its straight one, else the plain rod's.
  const bowed = [...carried, 'prop_rod_bent', 'prop_rod_bent_gilded', 'prop_rod_bent_driftwood'];
  assert.deepEqual(carriedWithRod(bowed, outfit.rod), ['prop_rod_gilded', 'prop_flask', 'prop_rod_bent_gilded']);
  assert.deepEqual(carriedWithRod([...carried, 'prop_rod_bent'], 'moonscale'), [
    'prop_rod_moonscale',
    'prop_flask',
    'prop_rod_bent',
  ]);
  assert.equal(figureRodLayer('brass_bound'), 'prop_rod_brass_bound');
  // Another page's dress names a skin of the file's or none.
  const sent = { body: 'male', race: 'human', tone: 0.5, outfit: { ...outfit, rod: 'gilded' } };
  assert.equal(dressFrom(JSON.stringify(sent))?.outfit.rod, 'gilded');
  assert.equal(dressFrom(JSON.stringify({ ...sent, outfit: { ...outfit, rod: 'golden' } })), null);
  // The first person: the skin's own frame, the plain rod's where the forge has not drawn the skin's.
  assert.deepEqual(heldRodLayers(gear.rodSkin), ['RodGilded', 'Rod']);
  assert.deepEqual(heldRodLayers(0), ['Rod']);
  const strips: Record<string, Strip> = {
    [heldPath('ROD', 3, 1, 'Rod')]: frame([150, 110, 60]),
    [heldPath('ROD', 3, 1, 'RodGilded')]: frame([220, 180, 70]),
    [heldPath('ROD', 3, 1, 'Hands')]: { width: 320, height: 200, data: new Uint8Array(320 * 200 * 4) },
  };
  const source = {
    frames: {},
    dyes,
    painter: new FramePainter(dyes, new PaletteSnap(dyes.palette)),
    strip: (path: string) => Promise.resolve(strips[path] ?? null),
  };
  const texel = async (skin: number) => {
    const picture = await rodPicture(source, null, 3, 1, skin);
    return picture ? [...picture.pixels.subarray((100 * 320 + 160) * 4, (100 * 320 + 160) * 4 + 3)] : null;
  };
  const [gilded, plainRod] = [await texel(gear.rodSkin ?? 0), await texel(0)];
  assert.notDeepEqual(gilded, plainRod, 'the gilded rod is drawn in its own frame');
  delete strips[heldPath('ROD', 3, 1, 'RodGilded')];
  assert.deepEqual(await texel(gear.rodSkin ?? 0), plainRod, 'an undrawn skin falls back to the plain rod');
});
