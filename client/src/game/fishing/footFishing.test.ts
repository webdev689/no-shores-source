import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MARK_FLOATS } from '../../combat/marks.ts';
import { type LinesHeard, type SeenAngler, WEAPON_CAUGHT } from '../../network/anglerMessages.ts';
import type { Notice } from '../obtained.ts';
import { fishSvg } from './fishGlyph.ts';
import { floatCap } from './rodSkins.ts';
import angler from '../../../../content/fishing/angler.json' with { type: 'json' };
import { ACT_NUMBERS, type FishingRules } from '../../rules/fishingRules.ts';
import type { Use } from '../footGear.ts';
import { CAST, REEL, STRIKE } from './fishWords.ts';
import {
  type AnglerHere,
  FootFishing,
  LINE_SOUNDS,
  ROD_HELD,
  ROD_PUT_AWAY,
  lineDeed,
  waterNodeAt,
} from './footFishing.ts';
import { actView } from './fishAct.ts';
import { rodTip } from '../../firstperson/rodFrames.ts';

/** Rules standing in for the room's: an act winds while Use is held and flies once it is let go; the sea lies due
 *  north of wherever the player stands, and nowhere else. */
const RULES: Pick<FishingRules, 'fishStep' | 'seaAhead'> = {
  fishStep: (act, held) => {
    const next = Float64Array.from(act ?? new Float64Array(ACT_NUMBERS));
    if (act && next[0] === 0 && !held) next[0] = 1;
    next[3] = Math.min(1, (next[3] ?? 0) + 0.25);
    return next;
  },
  seaAhead: (_feet, yaw) => yaw === 0,
};

const POND = { index: 2, x: 2, y: 0, z: 0, skill: 3 };
const ORE = { index: 4, x: -2, y: 0, z: 0, skill: 1 };
const HERE: AnglerHere = {
  feet: [0, 0, 0],
  able: true,
  mounted: false,
  menu: false,
  island: false,
  social: false,
  gear: { nodes: [POND, ORE], full: [] },
  held: false,
};
const DRY: AnglerHere = { ...HERE, gear: null };

/** An act at `phase`, its numbers at `set` laid too. */
const actAt = (phase: number, set: Record<number, number> = {}) => {
  const act = new Float64Array(ACT_NUMBERS);
  act[0] = phase;
  for (const [index, value] of Object.entries(set)) act[Number(index)] = value;
  return act;
};
/** What a line sends besides its act, its angler, where they cast from and its node: nothing landed, the plain rod. */
const PLAIN = { caught: null, sizeCm: 0, trophy: false, record: false, skin: 0 } as const;
const lines = (act: Float64Array, acknowledged: number, node: number | null = null): LinesHeard => ({
  anglers: [{ player: 1, act, from: [0, 0, 0], node, ...PLAIN }],
  acknowledged,
});

test('E offers a cast at a node of water within reach, never past a fuller one or another use', () => {
  const fishing = new FootFishing(RULES);
  const offered = fishing.frame(HERE, null);
  assert.deepEqual([offered?.words, offered?.holds, offered?.at], [CAST, true, [2, 0]]);
  assert.equal(waterNodeAt([0, 0, 0], [POND, ORE], [2]), null, 'a bag full for it');
  assert.equal(waterNodeAt([9, 0, 0], [POND], []), null, 'out of reach');
  const other: Use = { words: 'Gather', run: () => undefined };
  assert.equal(fishing.frame(HERE, other), other, 'anything else within reach comes first');
  assert.equal(fishing.frame({ ...HERE, mounted: true }, null), null, 'not riding');
  assert.equal(fishing.frame({ ...HERE, menu: true }, null), null, 'nor with a menu open');
});

test('E offers a cast at the sea only where the look met it at the last input, off social ground', () => {
  const fishing = new FootFishing(RULES);
  assert.equal(fishing.frame(DRY, null), null, 'no input yet');
  fishing.tick(1, 0, 0, false);
  assert.equal(fishing.frame(DRY, null)?.words, CAST, 'looking north at the sea');
  fishing.tick(2, Math.PI, 0, false);
  assert.equal(fishing.frame(DRY, null), null, 'looking south, inland');
  fishing.frame({ ...DRY, social: true }, null);
  fishing.tick(3, 0, 0, false);
  assert.equal(fishing.frame({ ...DRY, social: true }, null), null, 'a social space or a home');
});

test('a press casts with its input, the rod held; the line flies once let go and says nothing then', () => {
  const fishing = new FootFishing(RULES);
  fishing.frame({ ...HERE, held: true }, null);
  assert.deepEqual(fishing.tick(7, 0, 0, false), { rod: ROD_HELD, out: true });
  fishing.tick(8, 0, 0, false);
  const winding = fishing.frame({ ...HERE, held: true }, null);
  assert.deepEqual([winding?.words, winding?.held], [CAST, 0.5], 'its ring gathering with the wind');
  fishing.frame(HERE, null);
  assert.deepEqual(fishing.tick(9, 0, 0, false), { rod: 0, out: true });
  assert.equal(actView(fishing.line.act ?? []).phase, 'fly');
  assert.equal(fishing.frame(HERE, null)?.words, '', 'nothing said while the line is in the air');
  assert.equal(fishing.frame(HERE, { words: 'Gather', run: () => undefined })?.words, '', 'the line keeps E');
});

test("a cast the room refuses says why in its answer's words: a full stock, a line on dry ground", () => {
  const fishing = new FootFishing(RULES);
  const gear = (answered: number, answer: number) => ({ ...DRY, gear: { nodes: [], answered, answer } });
  fishing.frame(gear(4, 0), null);
  fishing.tick(1, 0, 0, false);
  fishing.frame({ ...gear(4, 0), held: true }, null);
  fishing.tick(2, 0, 0, false);
  fishing.heard({ anglers: [], acknowledged: 2 }, 1, 10);
  fishing.frame(gear(5, 102), null);
  assert.deepEqual(fishing.said(11), ['No room for more.'], 'a full stock');
  assert.deepEqual(fishing.said(14), [], 'told for three seconds');
  fishing.tick(3, 0, 0, false);
  fishing.frame({ ...gear(5, 102), held: true }, null);
  fishing.tick(4, 0, 0, false);
  // The line on dry ground is put away as it lands: the room's put-away line comes before its answer.
  fishing.heard(lines(actAt(5, { 1: 4, 45: 1 }), 4), 1, 20);
  fishing.frame(gear(6, 120), null);
  assert.deepEqual(fishing.said(20), ['Cast at the water.'], 'a line on dry ground');
  fishing.frame(gear(7, 102), null);
  assert.deepEqual(fishing.said(21), ['Cast at the water.'], 'an answer after the cast was told is not its');
  // A line put away with no answer (the angler struck): a refusal heard well after is another ask's.
  fishing.tick(5, 0, 0, false);
  fishing.frame({ ...gear(7, 102), held: true }, null);
  fishing.tick(6, 0, 0, false);
  const struck = lines(actAt(5, { 1: 4, 45: 2 }), 6);
  fishing.heard(struck, 1, 40);
  fishing.heard(struck, 1, 45);
  fishing.frame(gear(8, 102), null);
  assert.deepEqual(fishing.said(45), [], 'not told as the cast’s');
});

test("the room's word sets the line: the bite says Strike, the fight Reel with its ring, and the meter shows", () => {
  const fishing = new FootFishing(RULES);
  fishing.frame({ ...HERE, held: true }, null);
  fishing.tick(1, 0, 0, false);
  fishing.heard(lines(actAt(3), 1), 1, 0);
  const strike = fishing.frame(HERE, null);
  assert.deepEqual([strike?.words, strike?.holds], [STRIKE, false], 'struck by a press, not a hold');
  assert.equal(fishing.meter()?.id, 'hud:reel');
  fishing.heard(lines(actAt(4, { 40: 0.25 }), 1), 1, 0);
  assert.deepEqual(lineDeed(actView(fishing.line.act ?? [])), { words: REEL, held: 0.25 });
  assert.deepEqual([fishing.frame(HERE, null)?.held, fishing.frame(HERE, null)?.holds], [0.25, true]);
});

test('a line lost is told once, for a while; a fish landed or a line put away says nothing', () => {
  const fishing = new FootFishing(RULES);
  const missed = actAt(5, { 1: 1, 45: 7, 46: 8 });
  fishing.heard(lines(missed, 0), 1, 10);
  assert.deepEqual(fishing.said(11), ['It got away']);
  assert.deepEqual(fishing.said(14), [], 'told for three seconds');
  fishing.heard(lines(missed, 0), 1, 20);
  assert.deepEqual(fishing.said(20), [], 'the same line is not told again');
  fishing.heard(lines(actAt(5, { 1: 2, 45: 9, 46: 9 }), 0), 1, 30);
  assert.deepEqual(fishing.said(30), ['The hook slipped']);
  fishing.heard(lines(actAt(5, { 1: 0, 45: 1, 46: 2 }), 0), 1, 30.5);
  fishing.heard(lines(actAt(5, { 1: 4, 45: 3, 46: 4 }), 0), 1, 30.5);
  assert.deepEqual(fishing.said(31), ['The hook slipped'], 'nothing new said');
});

test('a fish landed is told once as a notice, its picture, size and record; a weapon brought up as a toast', () => {
  const notices: Notice[] = [];
  const fishing = new FootFishing(RULES, (notice) => notices.push(notice));
  const landed = (dice: number, caught: number, more: Partial<SeenAngler> = {}): LinesHeard => ({
    anglers: [{ ...lines(actAt(5, { 1: 0, 45: dice, 46: dice }), 0).anglers[0]!, caught, ...more }],
    acknowledged: 0,
  });
  const marlin = landed(1, 18, { sizeCm: 312, trophy: true, record: true });
  fishing.heard(marlin, 1, 10);
  fishing.heard({ ...marlin }, 1, 10.1);
  assert.deepEqual(
    notices.map(({ title, line, icon }) => [title, line, icon?.key, icon?.svg === fishSvg(18)]),
    [['Trophy Storm Marlin', '3.1 m. Your biggest yet.', 'fish:18', true]],
    'told once, the same line heard again telling nothing',
  );
  fishing.heard(landed(2, 0, { sizeCm: 41.4 }), 1, 11);
  assert.deepEqual([notices[1]?.title, notices[1]?.line], ['Grey Char', '41 cm']);
  fishing.heard(landed(3, WEAPON_CAUGHT), 1, 12);
  assert.deepEqual([notices.length, fishing.said(12)], [2, ['A weapon from the water']]);
});

test('a menu opened puts the line away, and the weapon stays away while it is out', () => {
  const fishing = new FootFishing(RULES);
  fishing.frame({ ...HERE, held: true }, null);
  fishing.tick(1, 0, 0, false);
  fishing.frame({ ...HERE, menu: true }, null);
  assert.deepEqual(fishing.tick(2, 0, 0, false), { rod: ROD_PUT_AWAY, out: true });
  assert.ok(fishing.out);
});

test("the walker holds the rod while the line is out, the figure's move only where the forge draws it whole", () => {
  const fishing = new FootFishing(RULES);
  const moves = (whole: boolean) => ({ drawsWhole: () => whole, frames: () => 6 });
  assert.equal(fishing.held(moves(true)), null, 'no line');
  fishing.frame({ ...HERE, held: true }, null);
  fishing.tick(1, 0, 0, false);
  const held = fishing.held(moves(true));
  assert.equal(held?.tool.tool, 'rod');
  assert.deepEqual(held?.move, { anim: 'angle', progress: 0.25 }, "the wind's frame, the second of six");
  assert.equal(fishing.held(moves(false))?.move, null);
});

test("another's line into a node of water is drawn on its water, fished out for this one or not", () => {
  const fishing = new FootFishing(RULES);
  fishing.frame(HERE, null);
  const other = { player: 2, act: actAt(2, { 5: 6, 6: 90 }), from: [0, 1, 0] as const, node: 2, ...PLAIN };
  fishing.heard({ anglers: [other], acknowledged: 0 }, 1, 0);
  const marks = fishing.marks([0, -10, 3], 0, () => 0.5);
  assert.ok(marks.length > 0);
  assert.equal(marks.length % MARK_FLOATS, 0);
  fishing.frame({ ...HERE, gear: { nodes: [ORE], full: [] } }, null);
  assert.deepEqual(
    fishing.marks([0, -10, 3], 0, () => 0.5),
    marks,
    'on its water still, once fished out for this one',
  );
  fishing.heard({ anglers: [{ ...other, act: actAt(5) }], acknowledged: 0 }, 1, 0);
  assert.deepEqual(
    fishing.marks([0, -10, 3], 0, () => 0.5),
    [],
    'none once it has ended',
  );
});

test("a line's float wears its rod's skin on its cap, the plain rod's crimson, a skin's from the Angler's file", () => {
  const fishing = new FootFishing(RULES);
  const rounded = (colour: readonly number[]) => colour.map((value) => Number(value.toFixed(3)));
  fishing.frame(DRY, null);
  for (const skin of [0, 5]) {
    const other = { player: 2, act: actAt(2, { 5: 6 }), from: [0, 1, 0] as const, node: null, ...PLAIN, skin };
    fishing.heard({ anglers: [other], acknowledged: 0 }, 1, skin);
    // The last mark drawn is the float's cap.
    const cap = fishing.marks([0, -10, 3], 0, () => 0).slice(-4);
    assert.deepEqual(rounded(cap), rounded(floatCap(skin)), `skin ${skin}`);
  }
  assert.deepEqual(rounded(floatCap(0)), [0.878, 0.341, 0.29, 1], "the plain rod's crimson");
  const gilded = angler.skins[4]?.float ?? '';
  assert.deepEqual(floatCap(5), [1, 3, 5].map((from) => parseInt(gilded.slice(from, from + 2), 16) / 255).concat(1));
});

test("the player's own line cast into a node of water lands on it before the room's word, as after", () => {
  const fishing = new FootFishing(RULES);
  fishing.frame({ ...HERE, held: true }, null);
  fishing.tick(7, 0, 0, false);
  // Looking north, away from the pond east of the feet: the room lays the line where the water is.
  const waiting = actAt(2, { 5: 6, 6: 0 });
  fishing.line.act = waiting;
  const before = fishing.marks([0, -10, 3], 0, () => 0.5);
  assert.ok(before.length > 0);
  fishing.heard(lines(waiting, 7, POND.index), 1, 0);
  assert.deepEqual(
    fishing.marks([0, -10, 3], 0, () => 0.5),
    before,
  );
});

test("in the first person the player's own line is tied at the rod's tip as drawn; another's at its figure's", () => {
  const fishing = new FootFishing(RULES);
  const waiting = actAt(2, { 5: 6, 6: 90 });
  const other = { player: 2, act: waiting, from: [0, 1, 0] as const, node: POND.index, ...PLAIN };
  fishing.heard({ anglers: [other], acknowledged: 0 }, 1, 0);
  const asked: (readonly [number, number])[] = [];
  const tipAt = (design: readonly [number, number]) => (asked.push(design), [0, 0, 1.5] as const);
  const alone = fishing.marks([0, -10, 3], 0, () => 0.5);
  assert.deepEqual(
    fishing.marks([0, -10, 3], 0, () => 0.5, tipAt),
    alone,
    "another's is its figure's",
  );
  fishing.line.act = waiting;
  const thirdPerson = fishing.marks([0, -10, 3], 0, () => 0.5);
  assert.notDeepEqual(
    fishing.marks([0, -10, 3], 0, () => 0.5, tipAt),
    thirdPerson,
    'the own line moved',
  );
  assert.deepEqual(asked, [rodTip(actView(waiting))], 'at the tip the hand shows for its state');
});

test("another's line sounds its bite at its float, and its cast at the rod; a line first seen sounds nothing", () => {
  const fishing = new FootFishing(RULES);
  fishing.frame(HERE, null);
  const other = { player: 2, act: actAt(2, { 5: 6, 6: 90 }), from: [0, 1, 0] as const, node: 2, ...PLAIN };
  const heard = (act: Float64Array) => {
    fishing.heard({ anglers: [{ ...other, act }], acknowledged: 0 }, 1, 0);
    fishing.marks([0, -10, 3], 0, () => 0.5);
    return fishing.sounds;
  };
  assert.deepEqual(heard(actAt(2, { 5: 6, 6: 90 })), [], 'first seen');
  const [bite] = heard(actAt(3, { 5: 6, 6: 90 }));
  assert.equal(bite?.cue, LINE_SOUNDS.bite);
  assert.deepEqual(bite?.at.slice(0, 2), [2, 0], 'on its water');
  heard(actAt(0));
  assert.deepEqual(
    heard(actAt(1, { 5: 6, 6: 90 })).map((sound) => sound.cue),
    [LINE_SOUNDS.cast],
  );
});
