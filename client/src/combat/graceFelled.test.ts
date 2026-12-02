import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import course from '../../../content/testground/course.json' with { type: 'json' };
import { LocalRoom } from '../network/localRoom.ts';
import type { Snapshot } from '../network/roomConnection.ts';
import { startCombatRules } from '../rules/combatRules.ts';
import type { FighterView } from '../rules/fighters.ts';
import type { MovementRules } from '../rules/movementRules.ts';
import { Fighting } from './fighting.ts';
import { FADE_S, GraceFelled, STRIKE_S } from './graceFelled.ts';
import { allOf, fakeInterface, fakeRenderer, laidOf, wordsIn } from './nodes.test.ts';
import type { MarkedFoe } from './foePlate.ts';
import { Hud, type HudFrame } from './hud.ts';
import { withMotionReduced } from './page.test.ts';
import { Vitals } from './vitals.ts';

const MODULE = new URL('../../../target/wasm32-unknown-unknown/release/room_wasm.wasm', import.meta.url);
const compiled = new WebAssembly.Module(
  await readFile(MODULE).catch(() => {
    throw new Error('room_wasm.wasm is not built: run `npm run wasm` first');
  }),
);
const TICK = 1 / 60;
/** The stand-in face the tests lay words in (`laidOf`), which Grace Felled measures its words in too. */
const FACE = fakeRenderer().face;
/** A swordsman (crates/foes/src/roster.rs): three at once wear a guard faster than it mends between their blows. */
const SWORDSMAN = { type: 2, rank: 2 };

/** The player's own fighter, frame by frame, through the page's own fight against the room's WebAssembly: a player
 *  with the starting sword who holds the guard toward three swordsmen until their blows fell them, then stands still
 *  while the stagger runs out. Each frame's view of the player, from the first frame to the last. */
function guardedTillFelled(): FighterView[] {
  let fight: Fighting | null = null;
  const room = LocalRoom.open(compiled, course.start, course.blocks, (snapshot: Snapshot) => fight?.receive(snapshot));
  const rules = startCombatRules(compiled);
  rules.setCourse(course.blocks);
  const fighting = new Fighting(rules, room);
  fight = fighting;
  const steps = fighting.steps({ tickSeconds: TICK } as unknown as MovementRules);
  for (let asked = 0; asked < 3; asked += 1) fighting.ask(SWORDSMAN);
  const seen: FighterView[] = [];
  let stoodAgain = 0;
  for (let tick = 0; tick < 60 * 30 && stoodAgain < 30; tick += 1) {
    const own = fighting.own;
    const foe = [...fighting.foes.values()][0]?.view;
    const yaw = own && foe ? Math.atan2(foe.x - own.x, own.y - foe.y) : 0;
    const felledYet = seen.some((view) => view.action.kind === 'staggered' && view.action.cause === 'felled');
    fighting.press({ swing: false, shoot: false, guard: !felledYet, dodge: false, pitch: 0 });
    const controls = { forward: 0, sideways: 0, yaw, run: false, jump: false, crouch: false, mounted: false };
    steps.step({} as never, controls);
    room.pump(TICK);
    if (fighting.own) seen.push(fighting.own);
    if (felledYet && fighting.own?.action.kind !== 'staggered') stoodAgain += 1;
  }
  return seen;
}

const views = guardedTillFelled();
const fellAt = views.findIndex((view) => view.action.kind === 'staggered' && view.action.cause === 'felled');
const stoodAt = views.findIndex((view, index) => index > fellAt && view.action.kind !== 'staggered');

test('a guard held against the room’s swordsmen wears the player’s Grace until they are Felled, whole again as it ends', () => {
  assert.ok(fellAt > 0, `felled by the room's own rules (${views.length} frames seen)`);
  assert.ok((views[fellAt - 1]?.grace ?? 0) > 0 && (views[fellAt - 1]?.grace ?? 0) < 100, 'worn before the fell');
  assert.equal(views[fellAt]?.grace, 0, 'none left as it fells');
  assert.ok(stoodAt > fellAt, 'the stagger ends');
  // The tick the stagger ends the rules' rest stands it whole, so the page sees it whole by the next.
  const whole = views.slice(stoodAt, stoodAt + 2).some((view) => view.grace === view.graceMax);
  assert.ok(whole, 'its Grace stands whole as the stagger ends');
});

test('Grace Felled strikes in from a size larger, stands while the player is Felled and fades over 0.3 s, heard by a screen reader', () => {
  const said: string[] = [];
  const page = globalThis as { document?: unknown };
  const was = page.document;
  page.document = { ariaNotify: (words: string) => said.push(words) };
  try {
    const shown = new GraceFelled();
    const vitals = new Vitals();
    const sizes: number[] = [];
    const words: string[][] = [];
    for (const view of views.slice(0, stoodAt + 30)) {
      shown.update(view, TICK);
      vitals.update(view, TICK, false);
      sizes.push(shown.shown.size);
      words.push(shown.nodes(1280, 1, FACE).flatMap((node) => wordsIn(node)));
    }
    assert.deepEqual(said, ['Grace felled'], 'said once, as it strikes');
    assert.deepEqual(words[fellAt - 1], [], 'nothing before the fell');
    assert.deepEqual(words[fellAt], ['GRACE FELLED'], 'it strikes as the player is Felled');
    assert.equal(sizes[fellAt], 4, 'from a size larger');
    assert.equal(sizes[fellAt + Math.ceil(STRIKE_S / TICK)], 3, 'struck in within 0.12 s');
    assert.deepEqual(words[stoodAt - 1], ['GRACE FELLED'], 'standing while the player is Felled');
    const faded = stoodAt + Math.ceil(FADE_S / TICK) + 1;
    assert.deepEqual(words[faded], [], 'gone within 0.3 s of standing again');
    assert.ok(shown.nodes(1280, 1, FACE).length === 0);
  } finally {
    page.document = was;
  }
});

test("Grace Felled's rules give way to its words in a narrow view, and stand whole in a wide one", () => {
  const shown = new GraceFelled();
  shown.update(views[fellAt] as FighterView, TICK);
  const spans = (width: number) => {
    const [band] = shown.nodes(width, 1, FACE);
    assert.ok(band);
    return laidOf(band, width, 720)
      .filter((each) => each.node !== band)
      .map((each) => [each.box.x, each.box.x + each.box.width]);
  };
  // The Test Ground's view between its panels, as the words strike in at their larger size.
  for (const [left, right] of spans(692)) assert.ok(left >= 0 && right <= 692, `${left}..${right} in 692`);
  // A phone's views, upright and sideways, as the words strike in.
  for (const width of [360, 390, 844])
    for (const [left, right] of spans(width)) assert.ok(left >= 0 && right <= width, `${left}..${right} in ${width}`);
  // Upright on a phone the rules leave no brass points standing alone at the band's ends.
  assert.equal(spans(390).length, 1, 'the words alone at 390');
  const [rule] = spans(1280);
  assert.equal((rule?.[1] ?? 0) - (rule?.[0] ?? 0), 150, 'whole in a wide view');
});

test('a fell left under way (foot or the place left) shows nothing on coming back', () => {
  const shown = new GraceFelled();
  shown.update(views[fellAt] as FighterView, TICK);
  shown.forget();
  shown.update(views[stoodAt] as FighterView, TICK);
  assert.deepEqual(shown.nodes(1280, 1, FACE), []);
});

test('as the player is Felled the Grace bar breaks into pieces, says Felled beside it, and fills again as it ends', () => {
  const vitals = new Vitals();
  for (const view of views.slice(0, fellAt)) vitals.update(view, TICK, false);
  const bar = (made = vitals.node()) => allOf(made.children?.[1]);
  assert.deepEqual(wordsIn(vitals.node().children?.[1]), [], 'no word before');
  vitals.update(views[fellAt] ?? null, TICK, false);
  assert.ok(
    bar().some((node) => node.label === 'Grace: Felled'),
    'a screen reader reads its meter as Felled',
  );
  assert.deepEqual(wordsIn(vitals.node().children?.[1]), ['FELLED']);
  assert.equal(vitals.felledPieces(), 2, 'its Grace breaks into two pieces that fall');
  for (const view of views.slice(fellAt + 1, stoodAt + 2)) vitals.update(view, TICK, false);
  assert.ok(
    bar().some((node) => node.label === 'Grace: 100%'),
    'whole again',
  );
});

test('with motion reduced, Grace Felled neither strikes in nor flashes the view’s edge: the words stand and fade', () => {
  withMotionReduced(true, () => {
    const shown = new GraceFelled();
    for (const view of views.slice(0, fellAt + 1)) shown.update(view, TICK);
    assert.deepEqual([shown.shown.size, shown.shown.edge], [3, 0]);
    assert.equal(shown.nodes(1280, 1, FACE).length, 1, 'the band alone, no edge');
  });
});

test('another fighter’s fell never shows it: the display reads only the player’s own fighter', () => {
  const felledView = views[fellAt];
  assert.ok(felledView);
  const hud = new Hud(undefined, null);
  const standing = { ...felledView, grace: 100, action: { kind: 'idle' } as const };
  const other: MarkedFoe = { id: 99, name: 'Other', view: felledView, rank: 1, faction: '', phase: 1, alert: 0 };
  const frame = (own: FighterView): HudFrame => ({
    own,
    foes: [other],
    where: () => null,
    matrix: new Float32Array(16),
    width: 1280,
    height: 720,
    events: [],
    player: 1,
    firstPerson: false,
    lost: null,
    groundAt: null,
  });
  const fui = fakeInterface();
  const said = (own: FighterView) => {
    hud.update(frame(own), TICK);
    return allOf(hud.node(fui)).some((node) => node.label === 'Grace felled');
  };
  assert.equal(said(standing), false, 'a felled fighter beside the player shows nothing');
  assert.equal(said(felledView), true, 'the player’s own fell does');
});
