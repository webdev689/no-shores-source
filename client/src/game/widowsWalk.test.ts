import { builtFile } from '../../../server/builtForTests.ts';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { moduleMesh, moduleNumber, moduleShape } from '../city/modules.ts';
import { propLamps, propPoint } from '../city/eventProps.ts';
import type { PublicMark } from '../network/publicMessages.ts';
import type { PublicFrame } from './publicView.ts';
import { readFile } from 'node:fs/promises';
import { DOOR_LEAF, LIGHT_DOOR, LIGHT_LAMP } from '../city/doorModule.ts';
import type { Block } from '../rules/movementRules.ts';
import {
  FIRE,
  FIRES_LOSE,
  KINDLED_CUE,
  WALK_MARK,
  WALK_PHASE,
  WalkView,
  doorKeeper,
  walkBanner,
  walkProps,
} from './widowsWalk.ts';

// The marks as the room sends them (crates/room/src/widows_walk.rs `walk_marks`): the lamp over the gallery, its
// number the signal-men to come, its state the phase; each fire 32 m out, cold or lit.
const LIGHT = [40, -60, 24.5] as const;
const lamp = (state: number, coming = 8): PublicMark => ({
  kind: WALK_MARK.lamp,
  id: coming,
  at: LIGHT,
  health: 0,
  state,
});
const fire = (id: number, state: number): PublicMark => ({
  kind: WALK_MARK.fire,
  id,
  at: [LIGHT[0] + 32 * Math.sin(id), LIGHT[1] - 32 * Math.cos(id), 0],
  health: 1,
  state,
});
const flat = () => 0;
const quiet: PublicFrame = { shown: null, quest: null, props: [], sounds: [], sting: null, chime: null, tick: false };

test('by day the door at the light stands shut, with no lamp; by night it opens and the lamp burns and lights', () => {
  const day = walkProps([lamp(WALK_PHASE.dark)], flat);
  assert.deepEqual(
    day.map((prop) => prop.module),
    ['light-door'],
  );
  const night = walkProps([lamp(WALK_PHASE.burning)], flat);
  assert.deepEqual(
    night.map((prop) => prop.module),
    ['light-door', 'light-lamp'],
  );
  assert.notEqual(night[0]?.turn, day[0]?.turn, 'the door swung open');
  const lit = propLamps(night);
  assert.equal(lit.length, 1, 'the lamp lights the night round the light');
  assert.ok((lit[0]?.reachM ?? 0) >= 30 && Math.abs((lit[0]?.at[0] ?? 0) - LIGHT[0]) < 1e-9);
  assert.ok(moduleMesh(moduleNumber('light-door'), 0), "the door's leaf made in code, nothing to fetch");
  assert.ok(moduleNumber('woodpile') >= 0 && moduleNumber('light-lamp') >= 0, 'its other props are modules');
  assert.deepEqual(moduleShape(moduleNumber('light-door')).materials, ['timber']);
});

test('each warning fire stands as a woodpile, and only a lit one burns and is heard as it is lit', () => {
  const view = new WalkView();
  const cold = [lamp(WALK_PHASE.waiting), fire(0, FIRE.cold), fire(1, FIRE.cold)];
  const first = view.over(quiet, cold, [200, 200, 0], flat);
  assert.equal(first.props.filter((prop) => prop.module === 'woodpile').length, 2);
  assert.equal(propLamps(first.props).length, 1, 'the lamp alone lights: no fire burns yet');
  assert.deepEqual(first.sounds, []);
  const kindled = [lamp(WALK_PHASE.waiting), fire(0, FIRE.lit), fire(1, FIRE.cold)];
  const next = view.over(quiet, kindled, [200, 200, 0], flat);
  assert.equal(propLamps(next.props).length, 2, 'the lit fire burns');
  assert.deepEqual(
    next.sounds.map((sound) => sound.cue),
    [KINDLED_CUE],
  );
  assert.deepEqual(view.over(quiet, kindled, [200, 200, 0], flat).sounds, [], 'heard once');
  assert.equal(next.shown, null, 'far from the light, no banner');
});

test('near the light the banner tells the fires lit of three and what comes, and the night won or lost', () => {
  const running = walkBanner([lamp(WALK_PHASE.waiting, 5), fire(0, FIRE.lit), fire(1, FIRE.cold)]);
  assert.equal(running?.title, 'The Long Wait');
  assert.equal(running?.bar?.label, 'Fires lit 1 / 3');
  assert.match(running?.objective ?? '', /5 to come/u);
  assert.match(walkBanner([lamp(WALK_PHASE.reeve, 0)])?.objective ?? '', /Reeve/u);
  assert.equal(walkBanner([lamp(WALK_PHASE.won, 0)])?.tone, 'won');
  assert.equal(walkBanner([lamp(WALK_PHASE.lost, 0)])?.tone, 'failed');
  assert.equal(walkBanner([lamp(WALK_PHASE.burning)]), null, 'no banner: the lamp only burns');
  const view = new WalkView();
  view.over(quiet, [lamp(WALK_PHASE.burning)], [LIGHT[0], LIGHT[1], 0], flat);
  const begun = view.over(quiet, [lamp(WALK_PHASE.waiting)], [LIGHT[0] + 20, LIGHT[1], 0], flat);
  assert.equal(begun.shown?.banner?.title, 'The Long Wait');
  assert.equal(begun.shown?.beat, 'begun', 'it slides in as the Long Wait begins');
});

test("the door's numbers are the room's, as its test writes them", async () => {
  const written = await readFile(
    builtFile(new URL('../../../target/protocol/light_door.json', import.meta.url)),
    'utf8',
  );
  assert.deepEqual(JSON.parse(written), LIGHT_DOOR);
  assert.equal(DOOR_LEAF.wideM, LIGHT_DOOR.across, 'the leaf drawn across the opening its box closes');
});

test('the prediction takes the leaf out by night and stands it again at the end by day, as the room does', () => {
  const leafAt = [LIGHT[0] + LIGHT_DOOR.at[0] + LIGHT_DOOR.leafOut, LIGHT[1] + LIGHT_DOOR.at[1]];
  const leaf: Block = {
    minX: (leafAt[0] ?? 0) - 0.05,
    minY: (leafAt[1] ?? 0) - LIGHT_DOOR.across / 2,
    maxX: (leafAt[0] ?? 0) + 0.05,
    maxY: (leafAt[1] ?? 0) + LIGHT_DOOR.across / 2,
    top: 2.2,
    bottom: -0.3,
  };
  const wall: Block = { minX: 0, minY: 0, maxX: 1, maxY: 1, top: 1, bottom: 0 };
  const laid: (readonly Block[])[] = [];
  const door = doorKeeper([leaf, wall], (blocks) => laid.push([...blocks]));
  door.keep([lamp(WALK_PHASE.dark)]);
  assert.equal(laid.length, 0, 'shut by day, as baked');
  door.keep([lamp(WALK_PHASE.burning)]);
  assert.deepEqual(laid.at(-1), [wall], 'open by night');
  door.keep([lamp(WALK_PHASE.lost)]);
  assert.equal(laid.length, 1, 'open all night, the night lost or not');
  door.keep([lamp(WALK_PHASE.dark)]);
  assert.deepEqual(laid.at(-1), [wall, leaf], 'shut again by day, at the end as the room stands it');
  assert.deepEqual(door.blocks, [wall, leaf]);
});

test("the fires lit fill the banner's bar as danger", () => {
  assert.equal(walkBanner([lamp(WALK_PHASE.waiting), fire(0, FIRE.lit)])?.bar?.danger, true);
});

test("a Fissure's spires are laid again over the door's change", async () => {
  const { SpireCourse } = await import('./fissureSpires.ts');
  const boxes: Block[] = [{ minX: 0, minY: 0, maxX: 1, maxY: 1, top: 1, bottom: 0 }];
  const laid: (readonly Block[])[] = [];
  const course = new SpireCourse(boxes, [{ setCourse: (blocks) => laid.push(blocks) }]);
  course.frame(null, () => 0);
  assert.equal(laid.length, 0, 'nothing changed');
  boxes.push({ minX: 5, minY: 5, maxX: 6, maxY: 6, top: 2, bottom: 0 });
  course.frame(null, () => 0);
  assert.equal(laid.at(-1)?.length, 2, 'laid again with the door shut among them');
});

test("the walk's marks and phases are the room's, as its test writes them", async () => {
  const written = await readFile(
    builtFile(new URL('../../../target/protocol/walk_marks.json', import.meta.url)),
    'utf8',
  );
  assert.deepEqual(JSON.parse(written), {
    lamp: WALK_MARK.lamp,
    fire: WALK_MARK.fire,
    phases: WALK_PHASE,
    cold: FIRE.cold,
    lit: FIRE.lit,
    firesLose: FIRES_LOSE,
  });
});

test('the lamp is a fire in an iron frame standing on the gallery, nothing of it floating, lit as the old lantern room is', () => {
  const [, burning] = walkProps([lamp(WALK_PHASE.burning)], flat);
  assert.equal(burning?.module, 'light-lamp');
  assert.deepEqual(
    moduleShape(moduleNumber('light-lamp')).materials,
    ['iron', 'glow'],
    'its own fire in an iron frame',
  );
  assert.ok(Math.abs((burning?.at[2] ?? 0) - (LIGHT[2] - 1.2)) < 1e-9, "its foot on the gallery's floor");
  // Seen over the rail (1 m high, 3.9 m out) from 55 m off and 16 m under the gallery.
  const over = 1.0 + (3.9 - LIGHT_LAMP.acrossM / 2) * (16 / 55);
  assert.ok(LIGHT_LAMP.fireTopM > over + 0.3, 'its fire shows over the rail from below');
  assert.equal(moduleShape(moduleNumber('light-lamp')).size[2], LIGHT_LAMP.highM, 'up to the dome');
  const [, day] = walkProps([lamp(WALK_PHASE.dark)], flat);
  assert.equal(day, undefined, 'no lamp by day');
});

test('the open leaf stands out of the arch toward the way up to it, where it is seen', () => {
  const [open] = walkProps([lamp(WALK_PHASE.burning)], flat);
  assert.ok(open);
  const far = propPoint(open, [LIGHT_DOOR.across, 0, 0]);
  const archWest = LIGHT[0] + LIGHT_DOOR.at[0] - 0.25;
  assert.ok(far[0] < archWest - 1.0, `its free edge out past the arch's west face: ${far[0]} of ${archWest}`);
});
