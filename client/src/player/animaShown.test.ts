import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { SPELLS } from '../network/artMessages.ts';
import type { Action, FighterView, Statuses } from '../rules/fighters.ts';
import { animaDoing, animaHolds, animaMovesOf, castMoveOf, castShown, fpAnimaOf, fpWarmingOf } from './animaShown.ts';
import { CAST_SECONDS } from './player.ts';
import { type Doing, shownMove } from './playerMoves.ts';

const NONE: Statuses = {
  crit: 0,
  expose: 0,
  charge: 0,
  haste: 0,
  linked: 0,
  veiled: 0,
  tempest: 0,
  lashes: 0,
  chargeImmune: 0,
};
const fighter = (statuses: Partial<Statuses>, action: Action = { kind: 'idle' }): FighterView => ({
  x: 0,
  y: 0,
  z: 0,
  facing: 0,
  mode: 'ground',
  crouched: false,
  aim: 0,
  side: 'players',
  arms: 0,
  health: 100,
  healthMax: 100,
  grace: 100,
  graceMax: 100,
  target: null,
  action,
  statuses: { ...NONE, ...statuses },
});
const crack = (elapsed: number, leftHand: boolean): Action => ({
  kind: 'attack',
  stroke: 1,
  elapsed,
  strike: 9,
  end: 24,
  swing: 'plain',
  leftHand,
});
const doing: Doing = {
  mode: 'ground',
  moving: false,
  running: false,
  crouched: false,
  mounted: false,
  speed: 0,
  vz: 0,
  over: 0,
  drawn: false,
  right: null,
  left: null,
  blow: null,
  cast: null,
  act: null,
};
const frames = () => 4;
const drawsAll = (_anim: string) => true;
const drawsNone = (anim: string) => !['hover', 'suncall', 'lashr', 'lashl'].includes(anim);

test("an Anima's cast holds the figure's pose 4 frames as it is released, then plays on to its end", () => {
  // The room releases an Anima 18 ticks into its charge: 0.3 s of the cast's half second.
  const release = 0.3 / CAST_SECONDS;
  const frame = 1 / 60 / CAST_SECONDS;
  for (const spell of [SPELLS.tempest, SPELLS.sunwell, SPELLS.shadowLashes]) {
    const move = castMoveOf(spell);
    assert.equal(castShown(move, release / 2), release / 2, 'as it charges, as it was');
    for (let held = 0; held < 4; held++)
      assert.ok(Math.abs(castShown(move, release + held * frame) - release) < 1e-9, `held on frame ${held}`);
    assert.ok(castShown(move, release + 5 * frame) > release, 'and on after');
    assert.ok(Math.abs(castShown(move, 1 - 1e-9) - 1) < 1e-6, 'to its end');
  }
  const plain = castMoveOf(SPELLS.quicken);
  assert.equal(castShown(plain, release + frame), release + frame, 'any other cast plays as it was');
  // The figure's own move through the release: the forge's call held on its frame there.
  const shown = (share: number) =>
    shownMove({ ...doing, cast: share, castMove: castMoveOf(SPELLS.sunwell) }, () => 9, drawsAll).frame;
  assert.equal(shown(release + 3 * frame), shown(release), 'the figure holds its pose');
  // The Tempest holds as it is released, so its cast plays through the hover: held there all the same.
  const aloft = (share: number) =>
    shownMove(
      { ...doing, cast: share, castMove: castMoveOf(SPELLS.tempest), anima: { kind: 'hover', share: 0 } },
      () => 9,
      drawsAll,
    ).frame;
  assert.notEqual(aloft(release), aloft(release + 4 * frame + 0.1), 'the hover plays on after');
  assert.equal(aloft(release + 3 * frame), aloft(release), 'the hover holds its pose at the release');
});

test('each Anima casts with its own move, every other spell the cast', () => {
  assert.equal(castMoveOf(SPELLS.tempest), 'hover');
  assert.equal(castMoveOf(SPELLS.sunwell), 'suncall');
  assert.equal(castMoveOf(SPELLS.shadowLashes), 'lashr');
  assert.equal(castMoveOf(SPELLS.quicken), 'cast');
  assert.equal(castMoveOf(null), 'cast');
  const calling = { ...doing, cast: 0.6, castMove: 'suncall' };
  assert.deepEqual(shownMove(calling, frames, drawsAll), { anim: 'suncall', frame: 2, frameSeconds: 0 });
  assert.equal(shownMove(calling, frames, drawsNone).anim, 'cast', 'the cast stands in until the forge draws it');
});

test('aloft, the figure thrusts on each orb the room looses, an orb leaving on the first frame', () => {
  const aloft = fighter({ tempest: 300 });
  assert.deepEqual(animaDoing(aloft, 1), { kind: 'hover', share: 0 }, 'an orb just loosed');
  assert.deepEqual(animaDoing(aloft, 16), { kind: 'hover', share: 0.5 }, 'half a beat on');
  assert.deepEqual(animaDoing(aloft, 60), { kind: 'hover', share: 29 / 30 }, 'no orb since: the thrust spent, held');
  assert.deepEqual(animaDoing(aloft, null), { kind: 'hover', share: 29 / 30 }, 'none loosed yet');
  // Pursuit looses an orb every 0.4 s (24 ticks): the thrust plays on each, never on a beat of its own.
  assert.deepEqual(
    [1, 12, 24, 1].map((age) => animaDoing(aloft, age)?.kind === 'hover' && animaDoing(aloft, age)),
    [1, 12, 24, 1].map((age) => ({ kind: 'hover', share: (age - 1) / 30 })),
  );
  const shown = (age: number, draws = drawsAll) =>
    shownMove({ ...doing, anima: animaDoing(aloft, age) }, frames, draws);
  assert.deepEqual(shown(1), { anim: 'hover', frame: 0, frameSeconds: 0 });
  assert.deepEqual(shown(24), { anim: 'hover', frame: 3, frameSeconds: 0 });
  assert.deepEqual(shown(24, drawsNone), { anim: 'cast', frame: 2, frameSeconds: 0 }, "the cast's thrust stands in");
});

test("a lash's crack plays its hand's move through its four frames, its twin on the move, the cast standing in", () => {
  const lashing = (action: Action) => animaDoing(fighter({ lashes: 300 }, action), null);
  assert.equal(lashing({ kind: 'idle' }), null, 'at rest the figure stands and runs as it would');
  assert.deepEqual(lashing(crack(12, true)), { kind: 'crack', left: true, share: 0.5, lands: 0.375 });
  const frameAt = (elapsed: number) =>
    shownMove({ ...doing, anima: lashing(crack(elapsed, false)) }, frames, drawsAll).frame;
  assert.deepEqual([0, 5, 9, 15, 23].map(frameAt), [0, 1, 2, 3, 3], 'cracked out as its blow lands');
  const moving = { ...doing, moving: true, anima: lashing(crack(10, true)) };
  assert.equal(shownMove(moving, frames, drawsAll, (anim) => `${anim}walk`).anim, 'lashlwalk');
  assert.equal(shownMove({ ...doing, anima: lashing(crack(10, false)) }, frames, drawsNone).anim, 'cast');
});

test('an Anima holds the hands while it is aloft or lashing, and the first person shows it so', () => {
  assert.equal(animaHolds(fighter({})), false);
  assert.equal(animaHolds(fighter({ tempest: 1 })), true);
  assert.equal(animaHolds(fighter({ lashes: 1 })), true);
  assert.equal(animaHolds(null), false);
  assert.equal(animaHolds(fighter({}, crack(12, false))), true, 'a crack begun under the lashes, past their time');
  const lashes = fighter({ lashes: 200 });
  assert.deepEqual(fpAnimaOf(null, lashes), { kind: 'lashes', crack: null }, 'both fists up at rest');
  const cracking = fighter({ lashes: 200 }, crack(6, false));
  assert.deepEqual(fpAnimaOf(animaDoing(cracking, null), cracking), {
    kind: 'lashes',
    crack: { left: false, frame: 1 },
  });
  assert.deepEqual(fpAnimaOf({ kind: 'hover', share: 0.4 }, fighter({ tempest: 9 })), { kind: 'hover', share: 0.4 });
  assert.equal(fpAnimaOf(null, fighter({})), null);
});

test('a crack begun under the Lashes is a crack to its end though they go before it; a weapon’s swing is its own', () => {
  const after = fighter({}, crack(12, true));
  assert.deepEqual(animaDoing(after, null), { kind: 'crack', left: true, share: 0.5, lands: 0.375 });
  assert.deepEqual(fpAnimaOf(animaDoing(after, null), after), { kind: 'lashes', crack: { left: true, frame: 2 } });
  const sword = fighter(
    {},
    { kind: 'attack', stroke: 1, elapsed: 12, strike: 18, end: 45, swing: 'plain', leftHand: true },
  );
  assert.equal(animaDoing(sword, null), null);
  assert.equal(fpAnimaOf(animaDoing(sword, null), sword), null);
});

test('aloft, the hover is drawn whatever the body beneath does, and a Tenet is cast with its thrust', () => {
  const hover = animaDoing(fighter({ tempest: 300 }), 60);
  for (const beneath of [
    { mode: 'climb', moving: true },
    { mode: 'hang' },
    { mode: 'air', vz: -3 },
    { act: { anim: 'mantle', progress: 0.5 } },
    { fight: { kind: 'stagger', progress: 0.3 } },
  ] as const)
    assert.equal(shownMove({ ...doing, ...beneath, anima: hover } as Doing, frames, drawsAll).anim, 'hover');
  // A Tenet cast aloft: the hover's thrust from the aimed hand, through the cast.
  assert.deepEqual(shownMove({ ...doing, cast: 0.5, anima: hover }, frames, drawsAll), {
    anim: 'hover',
    frame: 2,
    frameSeconds: 0,
  });
});

test("a crack begun in a cast's last moments shows the crack once the lashes hold", () => {
  const cracking = animaDoing(fighter({ lashes: 300 }, crack(5, false)), null);
  assert.equal(shownMove({ ...doing, cast: 0.9, anima: cracking }, frames, drawsAll).anim, 'lashr');
});

test("an Anima's moves and first-person hands are composed ahead as it charges, so they show from its first frame", () => {
  assert.deepEqual(animaMovesOf(SPELLS.tempest), ['hover']);
  assert.deepEqual(animaMovesOf(SPELLS.shadowLashes), ['lashr', 'lashl']);
  assert.deepEqual(animaMovesOf(SPELLS.sunwell), ['suncall']);
  assert.deepEqual(animaMovesOf(SPELLS.quicken), []);
  assert.equal(fpWarmingOf(SPELLS.tempest), 'hover');
  assert.equal(fpWarmingOf(SPELLS.shadowLashes), 'lashes');
  assert.equal(fpWarmingOf(SPELLS.mend), null);
});
