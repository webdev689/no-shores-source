import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  Effects,
  FLASH_S,
  GUN_SMOKE_LIFE,
  GUN_SMOKE_SWELL,
  type Mark,
  MUZZLE_LIGHT,
  ROUND_SHOT_M,
  SPATTER_M,
  SPLINTERS,
} from './effects.ts';
import { EVICT_RANK, fadeOf } from './puffLaw.ts';
import { PUFF_BUDGET } from './puffs.ts';

const highest = (marks: readonly { z: number }[]) => Math.max(...marks.map((mark) => mark.z));
const blended = (marks: readonly Mark[], blend: Mark['blend']) => marks.filter((mark) => mark.blend === blend);
const mean = (values: readonly number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;

test("a gun's flash is light added unlit for a tenth of a second, its light reaching DFO's 26 m", () => {
  const effects = new Effects(1);
  effects.fire([0, 0, 0], [0, 5, 1.5], [0, 400, 3], 0);
  const glows = blended(effects.marks(0.02), 'glow');
  assert.equal(glows.length, 2, 'the bloom and its tongue along the shot');
  assert.ok(glows.every((mark) => (mark.alpha ?? 0) > 0.4));
  // Read in time's order: a puff once spent is let go.
  const lights = blended(effects.marks(0.05), 'light');
  assert.equal(lights.length, 1);
  assert.equal(lights[0]?.radius, MUZZLE_LIGHT.reachM);
  assert.equal(blended(effects.marks(FLASH_S + 0.005), 'glow').length, 0);
  assert.equal(blended(effects.marks(MUZZLE_LIGHT.seconds + 0.01), 'light').length, 0);
});

test("a broadside's smoke is blended, swells as it thins, and hangs DFO's nine to fourteen seconds", () => {
  const effects = new Effects(2);
  effects.fire([0, 0, 0], [0, 4, 2], [0, 300, 3], 0);
  const smoke = (now: number) => blended(effects.marks(now), 'smoke');
  assert.equal(smoke(0.5).length, 8, 'five puffs and three a unit of gun');
  const [early, late] = [smoke(1), smoke(8)];
  assert.ok(mean(late.map((mark) => mark.radius)) > mean(early.map((mark) => mark.radius)) * 1.5, 'it swells');
  assert.ok(mean(late.map((mark) => mark.alpha ?? 1)) < mean(early.map((mark) => mark.alpha ?? 1)), 'as it thins');
  assert.ok(Math.max(...late.map((mark) => mark.radius)) <= GUN_SMOKE_SWELL[1] / 2);
  assert.ok(smoke(GUN_SMOKE_LIFE[0] - 0.5).length > 0, 'still hanging at nine seconds');
  assert.equal(smoke(GUN_SMOKE_LIFE[1] + 0.1).length, 0);
});

test('powder smoke comes to ride the wind', () => {
  const effects = new Effects(3);
  effects.blow(Math.PI / 2);
  effects.fire([0, 0, 0], [0, 0, 1], [0, 1, 0], 0);
  const smoke = blended(effects.marks(6), 'smoke');
  assert.ok(smoke.length > 0);
  assert.ok(
    smoke.every((mark) => mark.x > 15),
    'the wind blowing east at four metres a second has taken it east',
  );
});

test("a round shot's splash: blended spray and a spout falling back, and a ring of foam spreading flat on the water", () => {
  const effects = new Effects(4);
  const stir = effects.splash([5, 6, 0], 0);
  assert.deepEqual([stir.x, stir.y], [5, 6]);
  const marks = effects.marks(0.4);
  assert.ok(
    marks.every((mark) => mark.blend === 'smoke'),
    'water is blended, never a lit ball',
  );
  assert.ok(highest(marks) > 3, 'its spout stands high');
  const rings = (now: number) => effects.marks(now).filter((mark) => mark.flat);
  assert.equal(rings(0.4).length, 1);
  assert.ok((rings(2)[0]?.radius ?? 0) > (rings(0.4)[0]?.radius ?? 0), 'the ring spreads');
  assert.equal(effects.marks(2.3).filter((mark) => !mark.flat).length, 0, 'the spray has fallen back');
  assert.equal(effects.marks(2.5).length, 0);
});

test('a heavier ball throws a bigger splash', () => {
  const [round, heavy] = [new Effects(5), new Effects(5)];
  round.splash([0, 0, 0], 0, ROUND_SHOT_M);
  heavy.splash([0, 0, 0], 0, ROUND_SHOT_M * 1.5);
  assert.ok(heavy.count > round.count);
  const tallest = (effects: Effects) =>
    Math.max(...Array.from({ length: 30 }, (unused, step) => highest(effects.marks(step * 0.05))));
  assert.ok(tallest(heavy) > tallest(round));
});

test('a hull hit throws splinters of its paint that fall to the water, a puff of smoke and a small flash', () => {
  const effects = new Effects(6);
  const paint = [0.1, 0.2, 0.3] as const;
  effects.splinter([0, 0, 0], [0, 3, 1.5], [0, 1], paint, 0);
  const chips = effects.marks(0.05).filter((mark) => mark.blend === undefined);
  assert.equal(chips.length, SPLINTERS);
  assert.ok(chips.filter((mark) => mark.colour === paint).length > SPLINTERS / 3, "many are its paint's");
  assert.ok(blended(effects.marks(0.05), 'smoke').length >= 3);
  assert.equal(blended(effects.marks(0.05), 'glow').length, 1);
  assert.ok(
    effects.marks(2).every((mark) => mark.z >= 0),
    'none falls through the water',
  );
});

test('a ship afire burns in unlit flames and embers under dark blended smoke', () => {
  const effects = new Effects(7);
  for (let frame = 0; frame < 60; frame++) effects.burn([0, 0, 0], [0, 0, 2.4], 1, 1.5, frame / 30, 1 / 30);
  const marks = effects.marks(2);
  assert.ok(blended(marks, 'glow').length > 10);
  // A flame reads at the fight's distance: born two metres and more across, as tall as DFO's fire stood on a deck.
  const flames = blended(effects.marks(2), 'glow').filter((mark) => mark.colour[1] < 0.5);
  assert.ok(Math.max(...flames.map((mark) => mark.radius)) > 0.95, 'a flame a metre round at its start');
  assert.ok(blended(marks, 'smoke').some((mark) => (mark.colour[0] ?? 1) < 0.3));
  assert.ok(marks.every((mark) => mark.z >= 2.4));
  const quiet = new Effects(8);
  quiet.burn([0, 0, 0], [0, 0, 2.4], 0, 1.5, 0, 1);
  assert.equal(quiet.marks(0).length, 0);
});

test('past the budget, the spray and foam go first and the smoke last', () => {
  const effects = new Effects(9);
  for (let gun = 0; gun < 40; gun++) effects.fire([0, 0, 0], [gun, 0, 1], [0, 300, 0], 0);
  // Powder smoke is the grey of the blended puffs; spray and foam are white.
  const powder = (now: number) => blended(effects.marks(now), 'smoke').filter((mark) => (mark.colour[2] ?? 1) < 0.85);
  const smoke = powder(0.01).length;
  for (let fall = 0; fall < 60; fall++) effects.splash([fall, 50, 0], 0.01);
  assert.equal(effects.count, PUFF_BUDGET);
  assert.equal(powder(0.02).length, smoke, 'every puff of smoke kept');
  assert.ok(EVICT_RANK.spray < EVICT_RANK.smoke && EVICT_RANK.foam < EVICT_RANK.flash);
});

test("each kind fades by DFO's law: smoke in and out, a flash at once, splinters only at the end", () => {
  assert.equal(fadeOf('smoke', 0), 0);
  assert.ok(fadeOf('smoke', 0.2) > 0.75);
  assert.equal(fadeOf('flash', 0), 1);
  assert.equal(fadeOf('debris', 0.5), 1);
  assert.ok(fadeOf('debris', 0.9) < 0.5);
});

test('water thrown over a rail by a fall alongside goes toward its deck and more of it the nearer', () => {
  const [near, far] = [new Effects(10), new Effects(10)];
  near.drench([0, 0, 0], [10, 0, 2], 1, 0);
  far.drench([0, 0, 0], [10, 0, 2], 0, 0);
  assert.ok(near.count > far.count);
  assert.ok(mean(near.marks(0.6).map((mark) => mark.x)) > 1, 'toward it');
});

test('a magazine blows in a fireball, a column of smoke, splinters and a big splash', () => {
  const effects = new Effects(11);
  effects.blast([0, 0, 0], 0);
  const marks = effects.marks(0.2);
  assert.ok(blended(marks, 'glow').length >= 10);
  assert.ok(blended(marks, 'smoke').length >= 12);
  assert.ok(
    marks.some((mark) => mark.blend === undefined),
    'splinters',
  );
  assert.ok(blended(marks, 'light').length === 1);
});

test('a battered hull smokes along its deck, more the more it is hurt', () => {
  const [hurt, whole] = [new Effects(12), new Effects(12)];
  for (let frame = 0; frame < 90; frame++) {
    hurt.smolder([0, 0, 0], [-6, 0, 2], [6, 0, 2], 1, frame / 30, 1 / 30);
    whole.smolder([0, 0, 0], [-6, 0, 2], [6, 0, 2], 0, frame / 30, 1 / 30);
  }
  assert.ok(hurt.count >= 8);
  assert.equal(whole.count, 0);
  assert.ok(hurt.marks(3).every((mark) => Math.abs(mark.x) < 9));
});

test('a battery running out glints at its ports, brighter as the guns come out', () => {
  const effects = new Effects(13);
  const ports = [
    [-3, 2.5, 1.5],
    [0, 2.5, 1.5],
    [3, 2.5, 1.5],
  ] as const;
  for (let frame = 0; frame < 30; frame++) effects.glint([0, 0, 0], ports, 1, frame / 30, 1 / 30);
  const glints = blended(effects.marks(29 / 30), 'glow');
  assert.ok(glints.length > 0 && glints.every((mark) => (mark.alpha ?? 0) > 0));
});

test('at the raised view every puff is drawn as many times larger about where it came from', () => {
  const [near, far] = [new Effects(14), new Effects(14)];
  for (const effects of [near, far]) effects.splash([10, 10, 0], 0);
  const [one, four] = [near.marks(0.4, 1), far.marks(0.4, 4)];
  assert.equal(one.length, four.length);
  one.forEach((mark, index) => {
    const big = four[index];
    assert.ok(big && Math.abs(big.radius - mark.radius * 4) < 1e-9);
    assert.ok(Math.abs(big.x - 10 - (mark.x - 10) * 4) < 1e-9);
  });
});

test('a ball aloft leaves a faint trail that fades behind it', () => {
  const effects = new Effects(15);
  effects.trail([[0, 0, 5]], 0);
  effects.trail([[1, 0, 5]], 0.01);
  assert.equal(effects.marks(0.02).length, 1, 'a puff every few hundredths of a second');
  effects.trail([[2, 0, 5]], 0.05);
  assert.equal(effects.marks(0.06).length, 2);
  assert.equal(effects.marks(1).length, 0);
});

test("a ball's trail rides the wind as a gun's smoke does", () => {
  const effects = new Effects(15);
  effects.blow(Math.PI / 2);
  effects.trail([[0, 0, 5]], 0);
  const [puff] = effects.marks(0.4);
  assert.ok(puff && puff.x > 0.2, 'the wind blowing east has taken it east');
});

test('where a ship went down foam rings lie on the water and the air boils up in drops', () => {
  const effects = new Effects(16);
  for (let frame = 0; frame < 30; frame++) effects.foam([0, 0, 0], 6, frame / 30, 1 / 30);
  const marks = effects.marks(1);
  assert.ok(marks.some((mark) => mark.flat) && marks.some((mark) => !mark.flat));
  assert.ok(marks.every((mark) => Math.hypot(mark.x, mark.y) < 8));
  assert.equal(effects.marks(10).length, 0);
});

test("each puff of a broadside's smoke is turned its own way, and keeps its turn as it drifts but for a slow spin", () => {
  const effects = new Effects(3);
  effects.fire([0, 0, 0], [0, 5, 1.5], [0, 400, 3], 0);
  const turns = (now: number) => blended(effects.marks(now), 'smoke').map((mark) => mark.yaw ?? NaN);
  const [early, later] = [turns(1), turns(2)];
  assert.ok(early.every(Number.isFinite), 'every puff has a turn');
  assert.equal(new Set(early.map((turn) => turn.toFixed(3))).size, early.length, 'no two alike');
  early.forEach((turn, index) => assert.ok(Math.abs((later[index] ?? 0) - turn) < 0.1, 'a slow spin, no jump'));
});

const colourNear = (mark: Mark, colour: readonly number[], within = 0.08) =>
  mark.colour.every((value, index) => Math.abs(value - (colour[index] ?? 0)) <= within);

test("each load fires as DFO's: grapeshot's smoke a wider, lower bank, heated shot's flash red", () => {
  const fired = (shot: 'round' | 'grape' | 'heated') => {
    const effects = new Effects(7);
    effects.fire([0, 0, 0], [0, 4, 2], [0, 300, 3], 0, 1, shot);
    return effects;
  };
  const smoke = (effects: Effects, now: number) => blended(effects.marks(now), 'smoke');
  const [round, grape, heated] = [fired('round'), fired('grape'), fired('heated')];
  assert.equal(smoke(grape, 0.5).length, smoke(round, 0.5).length + 4, 'four more puffs');
  const lowest = (effects: Effects) =>
    mean(
      smoke(effects, 2)
        .slice(-4)
        .map((mark) => mark.z),
    );
  assert.ok(lowest(grape) < lowest(round), "grape's last four roll out lower than round shot's");
  const widest = (effects: Effects) =>
    mean(
      smoke(effects, 2)
        .slice(-4)
        .map((mark) => mark.radius),
    );
  assert.ok(widest(grape) > widest(round), 'and wider');
  const red = blended(heated.marks(0.02), 'glow').filter((mark) => colourNear(mark, [1, 0.36, 0.1]));
  assert.equal(red.length, 1, "heated shot's red flash");
  assert.equal(blended(round.marks(0.02), 'glow').filter((mark) => colourNear(mark, [1, 0.36, 0.1])).length, 0);
});

test('grapeshot lands as a spatter of small spouts over three metres, and throws no post of water', () => {
  const effects = new Effects(8);
  const stir = effects.splash([5, 6, 0], 0, ROUND_SHOT_M, 'grape');
  assert.deepEqual([stir.x, stir.y, stir.radiusM], [5, 6, SPATTER_M / 2]);
  const marks = effects.marks(0.3);
  assert.equal(marks.filter((mark) => mark.flat).length, 6, 'a little ring of foam at each');
  assert.ok(highest(marks) < 2, 'no spout stands high');
  const out = marks.map((mark) => Math.hypot(mark.x - 5, mark.y - 6));
  assert.ok(out.every((metres) => metres < SPATTER_M + 1) && Math.max(...out) > 1, 'spread over the spatter');
});

test('heated shot hisses into the sea: its splash, and a puff of white steam rising over it', () => {
  const [round, heated] = [new Effects(9), new Effects(9)];
  round.splash([0, 0, 0], 0, ROUND_SHOT_M, 'round');
  heated.splash([0, 0, 0], 0, ROUND_SHOT_M, 'heated');
  assert.equal(heated.count, round.count + 4);
  const steam = blended(heated.marks(1), 'smoke').filter((mark) => colourNear(mark, [0.95, 0.95, 0.94], 0.01));
  assert.equal(steam.length, 4);
  assert.ok(
    steam.every((mark) => mark.z > 1),
    'rising',
  );
  assert.ok(highest(heated.marks(0.4)) > 3, 'over its spout');
});

test('grapeshot peppers a hull with small splinters over three metres and no flash; heated shot throws embers', () => {
  const struck = (shot: 'round' | 'grape' | 'heated') => {
    const effects = new Effects(10);
    effects.splinter([0, 0, 0], [0, 3, 1.5], [0, 1], [0.2, 0.3, 0.4], 0, false, shot);
    return effects.marks(0.05);
  };
  const [round, grape, heated] = [struck('round'), struck('grape'), struck('heated')];
  const solid = (marks: readonly Mark[]) => marks.filter((mark) => !mark.blend);
  assert.equal(solid(grape).length, 16);
  assert.ok(mean(solid(grape).map((mark) => mark.radius)) < mean(solid(round).map((mark) => mark.radius)), 'small');
  const across = solid(grape).map((mark) => mark.x);
  assert.ok(Math.max(...across) - Math.min(...across) > 1, 'over its spread');
  assert.equal(blended(grape, 'glow').length, 0, 'no flash');
  assert.equal(blended(grape, 'smoke').length, 2, 'a thin puff');
  assert.equal(blended(heated, 'glow').length, blended(round, 'glow').length + 10, "heated shot's ten embers");
});

test('heated shot through the rig leaves an ember rising where it passed', () => {
  const effects = new Effects(11);
  effects.kindle([0, 0, 0], [0, 0, 12], 0);
  const [ember] = blended(effects.marks(0.5), 'glow');
  assert.ok(ember && ember.z > 12, 'rising');
});
