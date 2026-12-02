// The Animas' feel, measured on the marks the page really lays: the storm's arcs through the caster's own eyes, each
// Anima winding down over its last 2 s, the shaft of the release, the Sunwell's light for its own caster, and the
// sparks and stars a crack throws near the eye.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SPELLS, type SeenSpell } from '../network/artMessages.ts';
import { HOVER_M, RAISED_HAND, inWorld } from '../player/animaPoses.ts';
import { sunAbove } from './animaMoment.ts';
import { Sparks } from './sparks.ts';
import { Lands } from './spellLands.ts';
import { SpellLooks } from './spellLooks.ts';
import { type Frame, BLAZE, COSMIC, VOLT } from './spellPlaces.ts';
import { Laid } from './spellPixels.ts';
import { EYE, NONE, type Point, fightOf, lightOf, pointsIn, spellOf, withSpells } from './spellRig.ts';

const looksOf = () => new SpellLooks(new Sparks(() => 0.5), () => 0.5);
const FISTS: readonly [Point, Point] = [
  [-0.2, -0.5, 1.3],
  [0.2, -0.5, 1.3],
];
const OWN_EYE: Point = [0, 0, 1.6];
const FIRST = { hands: FISTS, firstPerson: true };
const storm = (age: number) => spellOf(SPELLS.tempest, 1, { id: 30, at: [0, -0.55, 2.55], age, life: 480 });
const lashes = (age: number) => spellOf(SPELLS.shadowLashes, 3, { id: 31, at: [0, 0, 1.1], age, life: 600 });
const sunwell = (age: number) => spellOf(SPELLS.sunwell, 2, { id: 32, at: [0, 0, 0], age, life: 720, radius: 10 });
const hand = (): Point => {
  const raised = inWorld([0, 0, 0], 0, RAISED_HAND);
  return [raised[0], raised[1], raised[2] + HOVER_M];
};

test("through the caster's own eyes the storm's arcs over the aimed hand are an eighth as thin as a figure's", () => {
  const marks = looksOf().marks(
    fightOf({ spells: withSpells(storm(60)), own: { ...NONE, tempest: 400 } }),
    OWN_EYE,
    0,
    3,
    null,
    FIRST,
  );
  const light = lightOf(marks, { look: VOLT, near: FISTS[1], within: 0.3 });
  assert.ok(light > 0, 'crackling there');
  assert.ok(light < 0.0032, `thin: ${light}`);
});

test('over its last 2 s the storm sputters: fewer arcs leap off the ball and the ball dims', () => {
  const lit = (age: number, left: number) =>
    lightOf(looksOf().marks(fightOf({ spells: withSpells(storm(age)), own: { ...NONE, tempest: left } }), EYE, 0, 3), {
      look: VOLT,
      near: hand(),
      within: 1,
    });
  const [full, ending] = [lit(200, 280), lit(440, 40)];
  assert.ok(ending < full * 0.7, `dimmed: ${ending} against ${full}`);
});

test('over their last 2 s the lashes fray: their light thins and the forks flicker', () => {
  const laid = (age: number, left: number, clock: number, eye: Point) =>
    looksOf().marks(fightOf({ spells: withSpells(lashes(age)), own: { ...NONE, lashes: left } }), eye, 0, clock);
  const light = (age: number, left: number) => lightOf(laid(age, left, 3, [6, 3, 2]), { look: COSMIC });
  assert.ok(light(560, 40) < light(300, 300) * 0.85, `thinned: ${light(560, 40)} against ${light(300, 300)}`);
  // A lash laid forked is its stem and two prongs, more pieces than one laid whole.
  const pieces = (age: number, left: number, clock: number) =>
    pointsIn(laid(age, left, clock, [6, 3, 2]), COSMIC).length;
  const clocks = Array.from({ length: 30 }, (_unused, frame) => 3 + frame / 60);
  const before = new Set(clocks.map((clock) => pieces(300, 300, clock)));
  assert.equal(before.size, 1, 'forked every frame before');
  const ending = clocks.map((clock) => pieces(560, 40, clock));
  const forked = ending.filter((count) => count === [...before][0]).length;
  assert.ok(forked > 0 && forked < clocks.length, `flickering at the end: forked ${forked} of ${clocks.length}`);
});

test("over its last 2 s the Sunwell's sun dims", () => {
  const sun = sunAbove([0, 0, 0], 0);
  const lit = (age: number) =>
    lightOf(looksOf().marks(fightOf({ spells: withSpells(sunwell(age)) }), EYE, 0, 3), {
      look: BLAZE,
      near: sun,
      within: 1,
    });
  assert.ok(lit(680) < lit(300) * 0.75, `dimmed: ${lit(680)} against ${lit(300)}`);
});

test("while the Sunwell is out a warm pool of its light lies at its caster's feet", () => {
  const marks = looksOf().marks(fightOf({ spells: withSpells(sunwell(300)), feet: [3, 2, 0] }), EYE, 0, 3);
  assert.ok(lightOf(marks, { look: BLAZE, near: [3, 2, 0], within: 1 }) > 0.5, 'a pool a metre and more across');
});

test("through the caster's own eyes a faint gold edge shows from the sun's side while they are Linked", () => {
  const screen = (linked: number, firstPerson: boolean) => {
    const looks = looksOf();
    looks.marks(fightOf({ spells: withSpells(sunwell(300)), own: { ...NONE, linked } }), OWN_EYE, 0, 3, null, {
      ...FIRST,
      firstPerson,
    });
    return looks.screen;
  };
  const linked = screen(60, true);
  assert.equal(linked.look, BLAZE);
  assert.ok(linked.edge >= 0.15 && linked.edge < 0.25, `faint, under the release's, yet seen: ${linked.edge}`);
  assert.equal(linked.top, true, "the top's alone, where the sun rides");
  assert.equal(screen(0, true).edge, 0, 'none unless Linked');
  assert.equal(screen(60, false).edge, 0, 'none in third person, where the sun is seen');
});

test('the shaft from the sky holds 12 frames, thinning as it goes', () => {
  const lands = new Lands();
  lands.add('pillar', [0, -4, 14], 1, 0, { to: [0, -4, 0], size: 1.6 });
  const lit = (frames: number) => {
    const [out, ground] = [new Laid(), new Laid()];
    const frame = { clock: frames / 60, eye: EYE, out, ground } as unknown as Frame;
    const jobs: { far: number; run: () => void }[] = [];
    lands.jobs(frame, jobs);
    for (const job of jobs) job.run();
    return lightOf(out.values.slice(0, out.length));
  };
  const [first, middle, last] = [lit(0), lit(6), lit(11)];
  assert.ok(last > 0, 'still there on its twelfth frame');
  assert.ok(first > middle && middle > last, `thinning: ${first}, ${middle}, ${last}`);
  assert.equal(lit(12), 0, 'gone after');
});

test("through the player's own eyes a crack's star and sparks within 6 m are drawn smaller and thinner", () => {
  const crack: SeenSpell = spellOf(SPELLS.crack, 3, { id: 33, at: [0, -3, 1.1], heads: [0, -3, 1.1], age: 0 });
  const thrown = (firstPerson: boolean) => {
    const sparks = new Sparks(() => 0.5);
    const looks = new SpellLooks(sparks, () => 0.5);
    const fight = fightOf({ spells: withSpells(crack), own: { ...NONE, lashes: 300 } });
    const marks = looks.marks(fight, OWN_EYE, 0, 3, null, { ...FIRST, firstPerson });
    return { star: lightOf(marks, { look: COSMIC, near: [0, -3, 1.1], within: 0.5 }), sparks: sparks.flying };
  };
  const [near, seen] = [thrown(true), thrown(false)];
  assert.ok(near.star > 0 && near.star < seen.star * 0.5, `the star: ${near.star} against ${seen.star}`);
  assert.ok(near.sparks.length > 0 && near.sparks.every((spark) => (spark.thin ?? 1) <= 0.5), 'thin sparks');
  assert.ok(seen.sparks.every((spark) => (spark.thin ?? 1) === 1));
});
