import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { KEEPERS } from './keepers.ts';
import { BEARDS, hairStylesOf } from './prologue/look.ts';
import { type Plaza, Townsfolk, dressOf, inPlaza, plazaFrameOf, plazaOf, plazaPoint, shapeSpot } from './townsfolk.ts';
import { FRAME, POSTS, SOCIAL } from './welcome/plazaForTests.ts';

/** A plaza 260 m across and 120 m deep, its middle at (1000, 2000), the sea to the south (+y). */
const PLAZA: Plaza = {
  bounds: [870, 1940, 1130, 2060],
  spawns: [
    [940, 2056],
    [980, 2056],
    [1020, 2056],
    [1060, 2056],
  ],
  stations: [
    { kind: 'mage', keeper: [960.8, 1946.6], counter: [960.8, 1948.4] },
    { kind: 'vault', keeper: [946.5, 1946.6], counter: [946.5, 1948.4] },
    { kind: 'harbourmaster', keeper: [1039.2, 1946.6], counter: [1039.2, 1948.4] },
  ],
};

test('a keeper stands behind each counter, facing the plaza across it', () => {
  const people = new Townsfolk(PLAZA, 7).peopleAt(0);
  assert.equal(people.length, PLAZA.stations.length, 'a plaza with no ways has its keepers alone');
  const [reader] = people;
  assert.deepEqual([reader?.x, reader?.y, reader?.anim], [960.8, 1946.6, 'idle']);
  assert.ok(Math.abs(Math.abs(reader?.facing ?? 0) - Math.PI) < 1e-9, 'facing south, to the counter');
  assert.equal(reader?.dress.outfit.garments[0], 'plain_robes_hooded');
});

test('the townsfolk keep their routines on the ways after the keepers, dressed the same each visit', () => {
  const plaza = plazaOf(SOCIAL);
  const [folk, again] = [new Townsfolk(plaza, 11), new Townsfolk(plaza, 11)];
  const keepers = plaza.stations.length;
  const townsfolk = folk.peopleAt(0).length - keepers;
  assert.ok(townsfolk >= POSTS.filter((post) => post.keep === 'kept').length + 14);
  const moves = new Set<string>();
  for (let second = 5_000_000; second < 5_000_600; second += 5) {
    const people = folk.peopleAt(second);
    assert.equal(people.length, keepers + townsfolk, 'everyone here all day');
    assert.deepEqual(people, again.peopleAt(second), 'the same in another browser');
    for (const person of people.slice(keepers)) moves.add(person.anim);
  }
  for (const move of ['walk', 'smith', 'sweep', 'play_lute', 'dance', 'juggle', 'hold', 'idle', 'gesture'])
    assert.ok(moves.has(move), `someone at ${move}`);
  const ids = folk.peopleAt(0).map((person) => person.id);
  assert.deepEqual(ids, [...ids.keys()], 'each with their own number');
});

test('each keeper who deals with a player wears their own dress at their counter; the harbourmaster as before', () => {
  const stations = [
    ...PLAZA.stations,
    ...(['lamplighters', 'stormcallers', 'chandler', 'angler'] as const).map((kind, index) => ({
      kind,
      keeper: [1060 + index * 14, 1946.6] as const,
      counter: [1060 + index * 14, 1948.4] as const,
    })),
  ];
  const people = new Townsfolk({ ...PLAZA, stations }, 7).peopleAt(0);
  const keeperAt = (kind: string) => people[stations.findIndex((station) => station.kind === kind)];
  assert.deepEqual(keeperAt('mage')?.dress, KEEPERS.mage.dress);
  assert.deepEqual(keeperAt('vault')?.dress, KEEPERS.vault.dress);
  assert.deepEqual(keeperAt('lamplighters')?.dress, KEEPERS.lamplighters.dress, 'Elder Maren Hale keeps her counter');
  assert.deepEqual([keeperAt('lamplighters')?.x, keeperAt('lamplighters')?.y], [1060, 1946.6]);
  assert.deepEqual(keeperAt('stormcallers')?.dress, KEEPERS.stormcallers.dress);
  assert.equal(keeperAt('harbourmaster')?.dress.outfit.dyes.formal_cloak, 'Blue');
  assert.ok(keeperAt('chandler')?.dress, 'the chandler is dressed as townsfolk are');
  assert.deepEqual(keeperAt('angler')?.dress, KEEPERS.angler.dress, 'Wenna Brack keeps her counter');
});

test('Shape stands at his spot facing the middle, then goes', () => {
  const folk = new Townsfolk({ ...plazaOf(SOCIAL), stations: PLAZA.stations }, 7);
  const spot = [1095, 2002.5] as const;
  const away = folk.peopleAt(0);
  const here = folk.peopleAt(0, { shape: spot });
  const shape = here.at(-1);
  assert.deepEqual(here.slice(0, -1), away, 'everyone else as they were');
  assert.deepEqual([shape?.x, shape?.y, shape?.anim], [1095, 2002.5, 'idle']);
  assert.equal(shape?.dress, KEEPERS.shape.dress);
  assert.ok(Math.abs((shape?.facing ?? 0) + Math.PI / 2) < 0.05, 'facing west, to the middle');
  assert.ok(!away.some((person) => person.id === shape?.id), 'gone when the room says he left');
});

test("Shape's spot is the visitor spot his week's place indexes, and none while he is away", () => {
  const spots = [
    [1, 2],
    [3, 4],
  ] as const;
  assert.deepEqual(shapeSpot({ place: 1 }, spots), [3, 4]);
  assert.equal(shapeSpot(null, spots), null);
  assert.equal(shapeSpot(undefined, spots), null);
  assert.equal(shapeSpot({ place: 9 }, spots), null, 'a place the plaza does not have');
});

test('the plaza frame finds the sea from the spawns and maps its points both ways', () => {
  const frame = plazaFrameOf(PLAZA);
  assert.deepEqual(frame, { middle: [1000, 2000], seaward: [0, 1] });
  const point = plazaPoint(frame, -38, 20);
  assert.deepEqual(point, [980, 1962]);
  assert.deepEqual(inPlaza(frame, point), { toward: -38, across: 20 });
});

/** The garments the forge draws on each body in every move the townsfolk make (walk, idle, the work moves and the
 *  four instruments), as its published looks list them. */
const DRAWN_AT_WORK: Readonly<Record<string, readonly string[]>> = {
  male: [
    ...['shirt_long_v', 'breeches', 'shoes', 'shirt_short_round', 'vest', 'casual_pants', 'sandals'],
    ...['shirt_long_round', 'short_tunic', 'tall_boots', 'shirt_long_deep'],
  ],
  female: [
    ...['peasant_blouse', 'long_skirt', 'shoes', 'shirt_short_round', 'vest', 'tights', 'sandals'],
    ...['shirt_long_round', 'casual_dress', 'tall_boots', 'shirt_long_deep', 'day_gown'],
  ],
};

test('every townsperson wears only garments their body is drawn in at work and at play, so none is left undrawn', () => {
  const folk = new Townsfolk(plazaOf(SOCIAL), 11);
  const people = folk.peopleAt(0).slice(plazaOf(SOCIAL).stations.length);
  for (const { dress } of people)
    for (const garment of dress.outfit.garments)
      assert.ok(DRAWN_AT_WORK[dress.body]?.includes(garment), `a ${dress.body} townsperson in ${garment}`);
  assert.ok(new Set(people.map(({ dress }) => dress.outfit.garments.join())).size >= 6, 'dressed variously');
});

test("townsfolk wear any of their body's styles and colours, a man a beard half the time, an Anole no hair", () => {
  const random = seededForTests();
  const dresses = Array.from({ length: 400 }, (unused, index) => dressOf(index, random));
  for (const { body, race, outfit } of dresses) {
    if (race === 'anole') assert.equal(outfit.hair, null, 'an Anole has no hair');
    else assert.ok(outfit.hair && hairStylesOf(body === 'male' ? 'male' : 'female').includes(outfit.hair.style));
    if (body === 'female') assert.equal(outfit.hair?.beard ?? null, null, 'a beard for a man alone');
  }
  const men = dresses.filter(({ body, race }) => body === 'male' && race !== 'anole');
  const bearded = men.filter(({ outfit }) => outfit.hair?.beard).length;
  assert.ok(bearded > men.length * 0.3 && bearded < men.length * 0.7, `${bearded} of ${men.length} bearded`);
  assert.equal(new Set(men.map(({ outfit }) => outfit.hair?.beard)).size, BEARDS.length + 1, 'every beard and none');
  assert.ok(new Set(dresses.map(({ outfit }) => outfit.hair?.style)).size >= 12, 'styles of both bodies');
});

test('every hair, beard and brow a townsperson may wear is drawn in every pose the hair already is', () => {
  const worn = JSON.parse(
    readFileSync(new URL('../../../tools/forge/tools/sprite-forge/specs/people-worn.json', import.meta.url), 'utf8'),
  ) as Record<string, { layers: Record<string, readonly string[]> }>;
  for (const [body, first] of [
    ['male', 'hair_crop'],
    ['female', 'hair_long'],
  ] as const) {
    const layers = worn[body]?.layers ?? {};
    const poses = layers[first] ?? [];
    const faces = body === 'male' ? [...BEARDS.map((beard) => `beard_${beard}`), 'brows'] : ['brows'];
    const hair = hairStylesOf(body)
      .filter((style) => style !== 'bald')
      .map((style) => `hair_${style}`);
    for (const layer of [...hair, ...faces, ...faces.map((face) => `${face}_khajiit`)])
      assert.deepEqual(layers[layer], poses, `${body} ${layer}`);
  }
});

test('a hub whose ring reaches out a long arm keeps its plaza’s own middle and seaward, and Shape faces that middle', () => {
  const arm = [...SOCIAL.ring, [1000, 1500] as const, [1010, 1500] as const];
  const node = { ...SOCIAL, ring: arm, plazaBounds: [870, 1940, 1130, 2060] as const };
  assert.deepEqual(plazaFrameOf(plazaOf(node)), FRAME);
  const shape = new Townsfolk({ ...plazaOf(node), stations: [] }, 7).peopleAt(0, { shape: [1095, 2002.5] }).at(-1);
  assert.ok(Math.abs((shape?.facing ?? 0) + Math.PI / 2) < 0.05, 'facing west, to the plaza’s middle');
});

/** A steady stand-in for the plaza's seeded random: the same numbers every run. */
function seededForTests(): () => number {
  let state = 7;
  return () => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return state / 2147483648;
  };
}
