import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FISH_PICTURES } from '../../combat/fishPictures.ts';
import { FISH } from '../fishing/fishWords.ts';
import { fishSections } from './fishTab.ts';
import { cosmeticSections } from './cosmeticsTab.ts';
import { rodSkinSvg } from '../fishing/rodSkins.ts';
import angler from '../../../../content/fishing/angler.json' with { type: 'json' };

/** Gear holding `fish` of each kind by its number and the biggest of each (centimetres), every other kind none. */
const gearOf = (fish: Record<number, number>, biggest: Record<number, number>) => ({
  fish: FISH.map((unused, kind) => fish[kind] ?? 0),
  fishBiggest: FISH.map((unused, kind) => biggest[kind] ?? 0),
});

test("the Fish tab lists every kind under its waters, dark until caught, the gear's counts and biggest on it", () => {
  // Two Copper Bream (the bigger 44 cm) and a 488 cm Storm Marlin.
  const sections = fishSections({ gear: gearOf({ 5: 2, 18: 1 }, { 5: 44, 18: 488 }) as never });
  assert.deepEqual(
    sections.map((section) => [section.heading, section.entries.length]),
    [
      ['Cold shores', 4],
      ['Mild shores', 4],
      ['Warm shores', 4],
      ['Off the deck', 6],
      ['Every water', 1],
    ],
  );
  assert.deepEqual(
    sections.map((section) => section.beside),
    [true, true, true, false, false],
    "the shores side by side; the deck's six and every water's one across the page",
  );
  const entries = sections.flatMap((section) => section.entries);
  assert.equal(entries.length, FISH.length, 'every kind once');
  assert.equal(FISH_PICTURES.length, FISH.length, 'every kind has its picture');
  const bream = entries.find((entry) => entry.name === 'Copper Bream');
  assert.deepEqual(
    [bream?.found, bream?.held, bream?.words, bream?.source],
    [true, 2, 'Biggest 44 cm.', 'Mild shores'],
  );
  const marlin = entries.find((entry) => entry.name === 'Storm Marlin');
  assert.deepEqual(
    [marlin?.found, marlin?.words, marlin?.source],
    [true, 'Biggest 4.9 m.', 'Off the deck, in a storm'],
  );
  const squid = entries.find((entry) => entry.name === 'Lantern Squid');
  assert.deepEqual([squid?.found, squid?.words, squid?.source], [false, 'Not caught yet.', 'Off the deck, at night']);
  assert.equal(entries.filter((entry) => entry.found).length, 2);
  const everywhere = sections.at(-1)?.entries[0];
  assert.equal(everywhere?.source.split(',')[0], 'Every water', 'its card names its waters as its heading does');
});

test('a kind once caught stays lit after every one of it is traded to the Angler', () => {
  const entries = fishSections({ gear: gearOf({}, { 18: 488 }) as never }).flatMap((section) => section.entries);
  const marlin = entries.find((entry) => entry.name === 'Storm Marlin');
  assert.deepEqual([marlin?.found, marlin?.held, marlin?.words], [true, 0, 'Biggest 4.9 m.']);
});

test("the Cosmetics tab's Rod skins show each skin's own picture, the plain rod found, a skin once bought", () => {
  const gear = { rodSkins: [3], rodSkin: 3 };
  const rods = cosmeticSections({ gear } as never).find((section) => section.heading === 'Rod skins');
  assert.equal(rods?.entries.length, angler.skins.length + 1);
  assert.deepEqual(
    rods?.entries.filter((entry) => entry.found).map((entry) => entry.name),
    ['Plain Rod', angler.skins[2]?.name],
  );
  const pictures = rods?.entries.map((entry) => entry.icon(40).picture) ?? [];
  pictures.forEach((picture, skin) => {
    assert.equal(picture?.source && 'svg' in picture.source && picture.source.svg, rodSkinSvg(skin), `skin ${skin}`);
    assert.match(rodSkinSvg(skin), /<rect /);
  });
  assert.equal(new Set(pictures.map((picture) => picture?.key)).size, pictures.length, 'each its own picture');
});
