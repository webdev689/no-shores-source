import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import type { Strip } from '../forge/compose.ts';
import { coverSteps } from '../forge/coverLight.ts';
import { type DyeTable, PaletteSnap, type Rgb } from '../forge/dyes.ts';
import { markAlpha } from '../forge/dyeMotion.ts';
import {
  type FrameSource,
  type FramesTable,
  type Wielded,
  FramePainter,
  layByDepth,
  layerPath,
  looksAsked,
  runPicture,
  weaponPicture,
  wholePath,
  wieldedOf,
} from './fpFrames.ts';

/** Sixteen greys darkest first, the band every metal is rendered in, and each test metal laid on its own hue. */
const band: Rgb[] = Array.from({ length: 16 }, (_unused, step) => [step * 16 + 8, step * 16 + 8, step * 16 + 8]);
const hue = (red: number, green: number, blue: number): Rgb[] =>
  band.map(([grey]) => [
    Math.round((grey * red) / 255),
    Math.round((grey * green) / 255),
    Math.round((grey * blue) / 255),
  ]);
const dyes: DyeTable = {
  palette: [[0, 0, 0], ...band, [255, 0, 0], [0, 0, 255], ...hue(255, 0, 0), ...hue(0, 255, 0), ...hue(0, 0, 255)],
  clothing: {},
  armour: { Steel: band, Iron: hue(255, 0, 0), Ebony: hue(0, 255, 0), Daedric: hue(0, 0, 255) },
};
const painter = new FramePainter(dyes, new PaletteSnap(dyes.palette));

/** A one-row strip: a colour a texel, clear where null. */
function strip(texels: readonly (readonly [number, number, number] | null)[]): Strip {
  const data = new Uint8Array(texels.length * 4);
  texels.forEach((texel, index) => {
    if (texel) data.set([...texel, 255], index * 4);
  });
  return { width: texels.length, height: 1, data };
}

function sourceOf(strips: Record<string, Strip>, placed: readonly string[]): FrameSource & { asked: string[] } {
  const frames: FramesTable = Object.fromEntries(placed.map((path) => [path, { at: [100, 50] as const }]));
  const asked: string[] = [];
  return {
    asked,
    frames,
    dyes,
    painter,
    strip: (path) => {
      asked.push(path);
      return Promise.resolve(strips[path] ?? null);
    },
  };
}

const grey = (step: number) => band[step] ?? [0, 0, 0];

/** The weapon a layer names, which every layer here does. */
function wield(layer: string | null): Wielded {
  const wielded = wieldedOf(layer);
  if (!wielded) throw new Error(`${layer} is no weapon`);
  return wielded;
}
const pixelAt = (pixels: Uint8Array, texel: number) => [...pixels.subarray(texel * 4, texel * 4 + 4)];

test('a weapon layer names its kind, metal, make and bow type; empty hands are fists', () => {
  assert.deepEqual(wieldedOf('sword_iron'), { kind: 'sword', metal: 'Iron', make: 'Iron', bow: null });
  assert.deepEqual(wieldedOf('sword_orcish_short_l'), {
    kind: 'sword',
    metal: 'Orcish',
    make: 'OrcishShort',
    bow: null,
  });
  assert.deepEqual(wieldedOf('bow_short_elven'), { kind: 'bow', metal: 'Elven', make: 'Elven', bow: 'Short' });
  assert.equal(wieldedOf('bow_long_iron')?.bow, 'Long');
  assert.deepEqual(wieldedOf('axe'), { kind: 'axe', metal: null, make: null, bow: null });
  assert.equal(wieldedOf(null)?.kind, 'fists');
  assert.equal(wieldedOf('crossbow_iron'), null);
});

test('pictures are named by file, record, frame and look; a left hand asks its own twins first', () => {
  assert.equal(wholePath('WEAPON04', 0, 0, 'Left'), 'forge/WEAPON04/WEAPON04.CIF_0-0_Left.png');
  assert.equal(wholePath('WEAPON05', 3, 2, null), 'forge/WEAPON05/WEAPON05.CIF_3-2.png');
  assert.equal(
    layerPath('WEAPON02', 1, 2, 'hand', 'Iron', true),
    'forge/WEAPON02/layers/WEAPON02.CIF_1-2_hand_Iron_z.png',
  );
  assert.deepEqual(looksAsked('Iron', false), ['Iron', null]);
  assert.deepEqual(looksAsked('Iron', true), ['IronLeft', 'Left', 'Iron', null]);
  assert.deepEqual(looksAsked(null, true), ['Left', null]);
});

test('greys go to the nearest band step of the metal, other colours to the palette, half-clear texels clear', () => {
  const pixels = painter.paint(
    {
      width: 3,
      height: 1,
      data: new Uint8Array([200, 200, 200, 255, 250, 10, 10, 255, 9, 9, 9, 100]),
    },
    dyes.armour.Iron ?? null,
  );
  assert.deepEqual(pixelAt(pixels, 0), [...(dyes.armour.Iron?.[12] ?? []), 255]);
  const snapped = pixelAt(pixels, 1);
  assert.ok(dyes.palette.some((colour) => colour.join() === snapped.slice(0, 3).join()));
  assert.deepEqual([snapped[1], snapped[2], snapped[3]], [0, 0, 255]);
  assert.equal(pixels[11], 0);
});

test('a metal with no frame of its own falls back to the shared frame, dyed by its metal and placed', async () => {
  const shared = wholePath('WEAPON05', 1, 0, null);
  const source = sourceOf({ [shared]: strip([grey(15), null]) }, [shared]);
  const picture = await weaponPicture(
    source,
    { kind: 'mace', metal: 'Ebony', make: 'Ebony', bow: null },
    none,
    1,
    0,
    false,
  );
  assert.deepEqual(source.asked, [wholePath('WEAPON05', 1, 0, 'Ebony'), shared]);
  assert.deepEqual(picture?.at, [100, 50]);
  assert.deepEqual(pixelAt(picture?.pixels ?? new Uint8Array(), 0), [...(dyes.armour.Ebony?.[15] ?? []), 255]);
  assert.equal(picture?.pixels[7], 0);
});

const none = { hands: null, feet: null };

test('a kick wears the boots and a punch the gauntlets; bare fists take iron, a guild set its own colours', async () => {
  const kick = wholePath('WEAPON10', 1, 0, 'Daedric');
  const punch = wholePath('WEAPON10', 2, 0, 'Fighters');
  const bare = wholePath('WEAPON10', 2, 0, null);
  const source = sourceOf({ [kick]: strip([grey(4)]), [punch]: strip([grey(4)]), [bare]: strip([grey(4)]) }, [
    kick,
    punch,
    bare,
  ]);
  const fists = wield(null);
  const worn = { hands: 'Fighters', feet: 'Daedric' };
  const kicked = await weaponPicture(source, fists, worn, 1, 0, false);
  const punched = await weaponPicture(source, fists, worn, 2, 0, false);
  const barehanded = await weaponPicture(source, fists, none, 2, 0, false);
  assert.deepEqual(pixelAt(kicked?.pixels ?? new Uint8Array(), 0), [...(dyes.armour.Daedric?.[4] ?? []), 255]);
  assert.deepEqual(pixelAt(punched?.pixels ?? new Uint8Array(), 0), [...grey(4), 255]);
  assert.deepEqual(pixelAt(barehanded?.pixels ?? new Uint8Array(), 0), [...(dyes.armour.Iron?.[4] ?? []), 255]);
});

test('a dye worn takes the gauntlets and boots, whatever their set, and leaves bare fists and the blade', async () => {
  const punch = wholePath('WEAPON10', 2, 0, 'Fighters');
  const kick = wholePath('WEAPON10', 1, 0, 'Daedric');
  const bare = wholePath('WEAPON10', 2, 0, null);
  const plain = sourceOf({ [punch]: strip([grey(4)]), [kick]: strip([grey(4)]), [bare]: strip([grey(4)]) }, [
    punch,
    kick,
    bare,
  ]);
  const source = { ...plain, dye: dyes.armour.Ebony ?? null };
  const fists = wield(null);
  const worn = { hands: 'Fighters', feet: 'Daedric' };
  const green = [...(dyes.armour.Ebony?.[4] ?? []), 255];
  assert.deepEqual(
    pixelAt((await weaponPicture(source, fists, worn, 2, 0, false))?.pixels ?? new Uint8Array(), 0),
    green,
  );
  assert.deepEqual(
    pixelAt((await weaponPicture(source, fists, worn, 1, 0, false))?.pixels ?? new Uint8Array(), 0),
    green,
  );
  const barehanded = await weaponPicture(source, fists, none, 2, 0, false);
  assert.deepEqual(pixelAt(barehanded?.pixels ?? new Uint8Array(), 0), [...(dyes.armour.Iron?.[4] ?? []), 255]);
});

test('a moving dye worn marks the gauntlets and boots it lies on with its motion and step; a faction colour never', async () => {
  const punch = wholePath('WEAPON10', 2, 0, 'Fighters');
  const kick = wholePath('WEAPON10', 1, 0, 'Daedric');
  const plain = sourceOf({ [punch]: strip([grey(4)]), [kick]: strip([grey(4)]) }, [punch, kick]);
  const source = { ...plain, dye: dyes.armour.Ebony ?? null, moves: 2 };
  const [fists, worn] = [wield(null), { hands: 'Fighters', feet: 'Daedric' }];
  const green = [...(dyes.armour.Ebony?.[4] ?? []), markAlpha(2, 4)];
  for (const record of [2, 1])
    assert.deepEqual(
      pixelAt((await weaponPicture(source, fists, worn, record, 0, false))?.pixels ?? new Uint8Array(), 0),
      green,
    );
  const own = { ...source, own: { hands: dyes.armour.Daedric ?? null } };
  const punched = await weaponPicture(own, fists, worn, 2, 0, false);
  assert.deepEqual(
    pixelAt(punched?.pixels ?? new Uint8Array(), 0),
    [...(dyes.armour.Daedric?.[4] ?? []), 255],
    'still',
  );
});

test("a faction's own colour takes its gauntlets and boots over the dye worn, and the other part keeps the dye", async () => {
  const punch = wholePath('WEAPON10', 2, 0, 'Fighters');
  const kick = wholePath('WEAPON10', 1, 0, 'Daedric');
  const plain = sourceOf({ [punch]: strip([grey(4)]), [kick]: strip([grey(4)]) }, [punch, kick]);
  const source = { ...plain, dye: dyes.armour.Ebony ?? null, own: { hands: dyes.armour.Daedric ?? null } };
  const worn = { hands: 'Fighters', feet: 'Daedric' };
  const fists = wield(null);
  const punched = await weaponPicture(source, fists, worn, 2, 0, false);
  assert.deepEqual(pixelAt(punched?.pixels ?? new Uint8Array(), 0), [...(dyes.armour.Daedric?.[4] ?? []), 255]);
  const kicked = await weaponPicture(source, fists, worn, 1, 0, false);
  assert.deepEqual(pixelAt(kicked?.pixels ?? new Uint8Array(), 0), [...(dyes.armour.Ebony?.[4] ?? []), 255], 'the dye');
  const feet = await weaponPicture({ ...source, own: { feet: dyes.armour.Iron ?? null } }, fists, worn, 1, 0, false);
  assert.deepEqual(pixelAt(feet?.pixels ?? new Uint8Array(), 0), [...(dyes.armour.Iron?.[4] ?? []), 255], 'its boots');
});

test('a dye worn covers a set drawn in its own colours, as the figure does; the set alone keeps them', async () => {
  const punch = wholePath('WEAPON10', 2, 0, 'Daedric');
  const plain = sourceOf({ [punch]: strip([[160, 40, 40]]) }, [punch]);
  const [fists, worn] = [wield(null), { hands: 'Daedric', feet: null }];
  const ebony = (colour: readonly number[]) =>
    dyes.armour.Ebony?.some((step) => step.join() === colour.join()) ?? false;
  const own = await weaponPicture(plain, fists, worn, 2, 0, false);
  assert.equal(ebony(pixelAt(own?.pixels ?? new Uint8Array(), 0).slice(0, 3)), false, 'its own red, snapped');
  const dyed = await weaponPicture({ ...plain, dye: dyes.armour.Ebony ?? null }, fists, worn, 2, 0, false);
  assert.equal(
    ebony(pixelAt(dyed?.pixels ?? new Uint8Array(), 0).slice(0, 3)),
    true,
    'a step of the dye, by its light',
  );
});

test("a covering colour lies on the fists by their set's light on the player's body, as the figure's gauntlets", async () => {
  const punch = wholePath('WEAPON10', 2, 0, 'Brotherhood');
  // The figure's set is drawn dark, in a narrow band of light (10 to 53), the fist at light 30 within it.
  const band = strip(Array.from({ length: 44 }, (_unused, index) => [10 + index, 10 + index, 10 + index] as const));
  const figure = { 'forge/layers/male/gauntlets_brotherhood_idle.png': band, [punch]: strip([[30, 30, 30]]) };
  const looks = { bodies: { male: { anims: {}, layers: { gauntlets_brotherhood: ['idle'] } } } };
  const source = { ...sourceOf(figure, [punch]), looks, body: 'male', own: { hands: dyes.armour.Ebony ?? null } };
  const steps = coverSteps([band]);
  const punched = await weaponPicture(source, wield(null), { hands: 'Brotherhood', feet: null }, 2, 0, false);
  const step = steps[30] ?? 0;
  assert.ok(step >= 6 && step <= 9, `a mid light of the set takes a mid step: ${step}`);
  assert.deepEqual(pixelAt(punched?.pixels ?? new Uint8Array(), 0), [...(dyes.armour.Ebony?.[step] ?? []), 255]);
});

test('the nearer of hand and weapon shows where both are drawn, either alone where only it is', () => {
  const hand = new Uint8Array([1, 1, 1, 255, 1, 1, 1, 255, 1, 1, 1, 255, 0, 0, 0, 0]);
  const weapon = new Uint8Array([2, 2, 2, 255, 2, 2, 2, 255, 0, 0, 0, 0, 2, 2, 2, 255]);
  const handDepth = strip([[1, 0, 0], [0, 5, 0], [0, 0, 0], null]);
  const weaponDepth = strip([[0, 200, 0], [0, 6, 0], null, [9, 9, 0]]);
  const laid = layByDepth(hand, handDepth, weapon, weaponDepth);
  assert.deepEqual(
    [0, 1, 2, 3].map((texel) => laid[texel * 4]),
    [2, 1, 1, 2],
  );
});

test('a layered blade marks only its blade', () => {
  const hand = new Uint8Array([1, 1, 1, 255, 1, 1, 1, 255, 0, 0, 0, 0]);
  const weapon = new Uint8Array([2, 2, 2, 255, 2, 2, 2, 255, 2, 2, 2, 255]);
  const handDepth = strip([[0, 1, 0], [0, 9, 0], null]);
  const weaponDepth = strip([
    [0, 5, 0],
    [0, 5, 0],
    [0, 5, 0],
  ]);
  const mask = new Uint8Array(3);
  layByDepth(hand, handDepth, weapon, weaponDepth, mask);
  assert.deepEqual([...mask], [0, 1, 1], 'the hand over its grip, the blade nearer, the blade alone');
});

test('a sword lays its hand and blade by depth, each in its own colours; without both layers it draws whole', async () => {
  const layerAt = (layer: 'hand' | 'weapon', look: string | null, depth = false) =>
    layerPath('WEAPON04', 0, 0, layer, look, depth);
  const strips = {
    [layerAt('hand', 'Daedric')]: strip([grey(8), grey(8)]),
    [layerAt('hand', 'Daedric', true)]: strip([
      [0, 10, 0],
      [0, 10, 0],
    ]),
    [layerAt('weapon', 'Iron')]: strip([grey(8), null]),
    [layerAt('weapon', 'Iron', true)]: strip([[0, 5, 0], null]),
  };
  const source = sourceOf(strips, [layerAt('hand', 'Daedric'), layerAt('weapon', 'Iron')]);
  const sword = wield('sword_iron');
  const picture = await weaponPicture(source, sword, { hands: 'Daedric', feet: null }, 0, 0, false);
  assert.deepEqual(pixelAt(picture?.pixels ?? new Uint8Array(), 0), [...(dyes.armour.Iron?.[8] ?? []), 255]);
  assert.deepEqual(pixelAt(picture?.pixels ?? new Uint8Array(), 1), [...(dyes.armour.Daedric?.[8] ?? []), 255]);

  const whole = wholePath('WEAPON04', 0, 0, 'Iron');
  const halfSource = sourceOf({ [layerAt('hand', 'Daedric')]: strip([grey(8)]), [whole]: strip([grey(2)]) }, [whole]);
  const drawnWhole = await weaponPicture(halfSource, sword, { hands: 'Daedric', feet: null }, 0, 0, true);
  assert.ok(halfSource.asked.includes(whole));
  assert.deepEqual(pixelAt(drawnWhole?.pixels ?? new Uint8Array(), 0), [...(dyes.armour.Iron?.[2] ?? []), 255]);
});

test('a bow is laid under the hands that hold it, in the gauntlets worn', async () => {
  const bow = wholePath('WEAPON09', 0, 3, 'LongIron');
  const hands = wholePath('WEAPON09', 0, 3, 'HandsDaedric');
  const source = sourceOf({ [bow]: strip([grey(6), grey(6)]), [hands]: strip([null, grey(6)]) }, [bow, hands]);
  const wielded = wield('bow_long_iron');
  const picture = await weaponPicture(source, wielded, { hands: 'Daedric', feet: null }, 0, 3, false);
  assert.deepEqual(pixelAt(picture?.pixels ?? new Uint8Array(), 0), [...(dyes.armour.Iron?.[6] ?? []), 255]);
  assert.deepEqual(pixelAt(picture?.pixels ?? new Uint8Array(), 1), [...(dyes.armour.Daedric?.[6] ?? []), 255]);
});

test("a faction's bow and staff in the right hand wear its colour over their metal; the bow's hands keep theirs", async () => {
  const bow = wholePath('WEAPON09', 0, 3, 'LongIron');
  const hands = wholePath('WEAPON09', 0, 3, 'HandsDaedric');
  const plain = sourceOf({ [bow]: strip([grey(6), grey(6)]), [hands]: strip([null, grey(6)]) }, [bow, hands]);
  const own = { ...plain, own: { right: dyes.armour.Ebony ?? null } };
  const drawn = await weaponPicture(own, wield('bow_long_iron'), { hands: 'Daedric', feet: null }, 0, 3, false);
  assert.deepEqual(pixelAt(drawn?.pixels ?? new Uint8Array(), 0), [...(dyes.armour.Ebony?.[6] ?? []), 255]);
  assert.deepEqual(pixelAt(drawn?.pixels ?? new Uint8Array(), 1), [...(dyes.armour.Daedric?.[6] ?? []), 255]);
  const staff = wholePath('WEAPON01', 0, 0, 'Iron');
  const staffSource = sourceOf({ [staff]: strip([grey(6)]) }, [staff]);
  const wielded = wield('staff_iron');
  const plainStaff = await weaponPicture(staffSource, wielded, { hands: null, feet: null }, 0, 0, false);
  assert.deepEqual(pixelAt(plainStaff?.pixels ?? new Uint8Array(), 0), [...(dyes.armour.Iron?.[6] ?? []), 255]);
  const ownStaff = { ...staffSource, own: { right: dyes.armour.Ebony ?? null } };
  const factions = await weaponPicture(ownStaff, wielded, { hands: null, feet: null }, 0, 0, false);
  assert.deepEqual(pixelAt(factions?.pixels ?? new Uint8Array(), 0), [...(dyes.armour.Ebony?.[6] ?? []), 255]);
});

test('the running arm wears the gauntlets set, else the leather glove', async () => {
  const glove = '@art/run/RUN_0-3.png';
  const source = sourceOf({ [glove]: strip([grey(5)]) }, []);
  const picture = await runPicture(source, 'Ebony', 3);
  assert.deepEqual(source.asked, ['@art/run/RUN_0-3_Ebony.png', glove]);
  assert.deepEqual(picture?.at, [177, 100]);
});

test("a faction's blade in hand keeps its metal and wears its colour on its marked hilt; another's keeps its own", async () => {
  const layerAt = (layer: 'hand' | 'weapon', look: string | null, depth = false) =>
    layerPath('WEAPON04', 0, 0, layer, look, depth);
  // The blade's grey, then its guard marked as trim (alpha 254), its own gold.
  const weapon = { width: 2, height: 1, data: Uint8Array.of(...grey(8), 255, 212, 170, 70, 254) };
  const strips = {
    [layerAt('hand', 'Daedric')]: strip([null, null]),
    [layerAt('hand', 'Daedric', true)]: strip([null, null]),
    [layerAt('weapon', 'Iron')]: weapon,
    [layerAt('weapon', 'Iron', true)]: strip([
      [0, 5, 0],
      [0, 5, 0],
    ]),
  };
  const plain = sourceOf(strips, [layerAt('hand', 'Daedric'), layerAt('weapon', 'Iron')]);
  const sword = wield('sword_iron');
  const shown = async (source: FrameSource, left = false) => {
    const picture = await weaponPicture(source, sword, { hands: 'Daedric', feet: null }, 0, 0, left);
    return [0, 1].map((texel) => pixelAt(picture?.pixels ?? new Uint8Array(8), texel));
  };
  const [blade, guard] = await shown({ ...plain, own: { right: dyes.armour.Ebony ?? null } });
  assert.deepEqual(blade, [...(dyes.armour.Iron?.[8] ?? []), 255], 'the blade its metal');
  // No body to read the trim's span from: its light, 171, at its own share of the ramp, step 10.
  assert.deepEqual(guard, [...(dyes.armour.Ebony?.[10] ?? []), 255], "the guard its faction's colour");
  const [, ownGuard] = await shown(plain);
  const gold = painter.paint(strip([[212, 170, 70]]), null);
  assert.deepEqual(ownGuard, [...gold], "another's guard keeps its own colour, snapped as any is");
  const leftStrips = {
    [layerAt('hand', 'DaedricLeft')]: strips[layerAt('hand', 'Daedric')] ?? weapon,
    [layerAt('hand', 'DaedricLeft', true)]: strips[layerAt('hand', 'Daedric', true)] ?? weapon,
    [layerAt('weapon', 'IronLeft')]: weapon,
    [layerAt('weapon', 'IronLeft', true)]: strips[layerAt('weapon', 'Iron', true)] ?? weapon,
  };
  const left = {
    ...sourceOf(leftStrips, [layerAt('hand', 'DaedricLeft'), layerAt('weapon', 'IronLeft')]),
    own: { left: dyes.armour.Ebony ?? null },
  };
  const [, leftGuard] = await shown(left, true);
  assert.deepEqual(leftGuard, [...(dyes.armour.Ebony?.[10] ?? []), 255], "the left hand's blade its own faction's");
});

test("a faction's blade in hand is laid across its trim's light in its first frame, as one shade in every swing", async () => {
  const pathOf = (record: number, layer: 'hand' | 'weapon', look: string | null, depth = false) =>
    layerPath('WEAPON04', record, 0, layer, look, depth);
  const flat = strip([[0, 5, 0]]);
  // Its first frame's trim from a dark grip (30) to a guard at 150; a swing's guard lit brighter, past it.
  const first = { width: 2, height: 1, data: Uint8Array.of(150, 150, 150, 254, 30, 30, 30, 254) };
  const swing = { width: 1, height: 1, data: Uint8Array.of(171, 171, 171, 254) };
  const strips = {
    [pathOf(0, 'weapon', 'Iron')]: first,
    [pathOf(1, 'hand', 'Daedric')]: strip([null]),
    [pathOf(1, 'hand', 'Daedric', true)]: strip([null]),
    [pathOf(1, 'weapon', 'Iron')]: swing,
    [pathOf(1, 'weapon', 'Iron', true)]: flat,
  };
  const source = { ...sourceOf(strips, [pathOf(1, 'hand', 'Daedric'), pathOf(1, 'weapon', 'Iron')]) };
  const own = { ...source, own: { right: dyes.armour.Ebony ?? null } };
  const picture = await weaponPicture(own, wield('sword_iron'), { hands: 'Daedric', feet: null }, 1, 0, false);
  assert.deepEqual(pixelAt(picture?.pixels ?? new Uint8Array(4), 0), [...(dyes.armour.Ebony?.[15] ?? []), 255]);
});

test("a lone left hand's faction blade keeps its colour on a swing drawn unmirrored, from the right's frames", async () => {
  const pathOf = (layer: 'hand' | 'weapon', look: string | null, depth = false) =>
    layerPath('WEAPON04', 0, 0, layer, look, depth);
  const strips = {
    [pathOf('hand', 'Daedric')]: strip([null]),
    [pathOf('hand', 'Daedric', true)]: strip([null]),
    [pathOf('weapon', 'Iron')]: { width: 1, height: 1, data: Uint8Array.of(212, 170, 70, 254) },
    [pathOf('weapon', 'Iron', true)]: strip([[0, 5, 0]]),
  };
  const source = sourceOf(strips, [pathOf('hand', 'Daedric'), pathOf('weapon', 'Iron')]);
  const own = { ...source, own: { left: dyes.armour.Ebony ?? null } };
  const hands = { hands: 'Daedric', feet: null };
  const picture = await weaponPicture(own, wield('sword_iron'), hands, 0, 0, false, true);
  assert.deepEqual(pixelAt(picture?.pixels ?? new Uint8Array(4), 0), [...(dyes.armour.Ebony?.[10] ?? []), 255]);
});
