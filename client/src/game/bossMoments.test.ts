import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import cast from '../../../content/story/cast.json' with { type: 'json' };
import type { QuestState } from '../network/questMessages.ts';
import { BRINGER } from '../network/arrivalMessages.ts';
import { BOSS_RANK } from '../rules/roster.ts';
import { type Line, castOf } from '../speech/cast.ts';
import type { Shot } from './camera.ts';
import { acrossThePit, BARK_APART_S, BossMoments, type FoeSeen, LOOK, QA_BOSS } from './bossMoments.ts';
import { digOf, SHEAR_HEAD_M, shearFeet } from './dungeonDig.ts';
import { askLayout, type DungeonLayout, floorOf } from './dungeonLayout.ts';
import { clothOf, crosses, type Point } from './digSightRig.ts';
import { MISSIONS } from './missions.ts';
import { QUESTS } from './quests/questBook.ts';
import { questScenes, Quests } from './quests/quests.ts';

const roomModule = (() => {
  try {
    return new WebAssembly.Module(readFileSync('client/public/room.wasm'));
  } catch {
    return null;
  }
})();

const SCENES = questScenes(castOf(cast));
const [MISSION] = MISSIONS;
/** The file's story at its task `id`, nothing counted. */
function storyAt(id: string): QuestState {
  const quest = QUESTS.findIndex((each) => each.tasks.some((task) => task.id === id));
  const task = QUESTS[quest]?.tasks.findIndex((each) => each.id === id) ?? -1;
  return { quest: quest + 1, task, counts: [0], done: [], choices: [], at: null };
}
/** Points of the run: the way in, and the dig's floor in its end room's middle. */
function points(layout: DungeonLayout) {
  const end = layout.rooms[layout.end]!;
  const floor = floorOf(layout, end.storey ?? 0);
  const dig = [(end.x + end.width / 2) * layout.cell, (end.y + end.depth / 2) * layout.cell, floor] as const;
  return { wayIn: [layout.arrival.x, layout.arrival.y, 0] as const, dig, floor };
}
const OWN = { eye: [0, 0, 2], yaw: 0, pitch: 0, fov: 1, near: 0.1, far: 500 } as Shot;
/** A foe as the moments read it from the room's snapshot, standing at `at`: hurt once it has been fought. */
const foeAt = (id: number, rank: number, spot: readonly number[], fighting = false): FoeSeen => ({
  id,
  rank,
  view: {
    x: spot[0]!,
    y: spot[1]!,
    z: spot[2]!,
    health: fighting ? 60 : 100,
    healthMax: 100,
    action: { kind: 'idle' },
  },
});

test("the boss's waking is named by the mission's file and heard from no task's start", () => {
  assert.ok(MISSION?.boss.wakes && SCENES[MISSION.boss.wakes], 'a scene of the story');
  assert.ok(MISSION.boss.calls && SCENES[MISSION.boss.calls]?.every((line) => line.kind === 'bark'), 'barked');
  const starts = QUESTS.flatMap((quest) => [quest.begin, ...quest.tasks.flatMap((task) => [task.start, task.end])]);
  assert.ok(!starts.includes(MISSION.boss.wakes), 'said as the dig is seen, never as the task begins');
});

test('Hask wakes as the dig is first seen with the story at his fight, the view looking at him across the pit', (context) => {
  if (!roomModule) return context.skip('room.wasm is not built: run `npm run wasm`');
  const layout = askLayout(roomModule, { mission: 'mission-1', name: 'Under the Downs' });
  const { wayIn, dig } = points(layout);
  const moments = new BossMoments();
  const story = storyAt('bailiff-hask');
  const hask = foeAt(7, BOSS_RANK, [dig[0], dig[1] - 3.5, dig[2]]);
  const standAt = (feet: readonly [number, number, number], now: number, foes: FoeSeen[] = [hask], told = story) =>
    moments.frame({ layout, story: told, feet, foes, now });
  assert.deepEqual(standAt(wayIn, 0), [], 'not before the dig is seen');
  assert.deepEqual(standAt([dig[0], dig[1] + 3.5, dig[2]], 1), [MISSION?.boss.wakes]);
  assert.deepEqual(standAt([dig[0], dig[1] + 3.5, dig[2]], 1.1), [], 'once');
  const held = moments.shot(OWN, 1 + LOOK.ease + 1);
  assert.notDeepEqual(held.eye, OWN.eye, 'the view is the look');
  // From the pit's edge on the player's side, looking over it at him, turned round it a little to clear the legs.
  assert.ok(held.eye[1] > dig[1] + 1 && Math.abs(held.yaw) < 0.6, `across the pit: ${held.eye} ${held.yaw}`);
  assert.ok(held.pitch > -0.3 && held.pitch < 0.4, 'at him');
  // He comes on: the view eases back to the player's own.
  standAt([dig[0], dig[1] + 1, dig[2]], 3, [foeAt(7, BOSS_RANK, [dig[0], dig[1] - 1.5, dig[2]])]);
  standAt([dig[0], dig[1] + 1, dig[2]], 3 + LOOK.ease + 0.1, [foeAt(7, BOSS_RANK, [dig[0], dig[1] - 1.5, dig[2]])]);
  assert.deepEqual(moments.shot(OWN, 3 + LOOK.ease + 0.1), OWN);
  assert.equal(moments.looking, false);
});

test('a latecomer whose story is short of his fight hears nothing, and hears him wake once it catches up', (context) => {
  if (!roomModule) return context.skip('room.wasm is not built: run `npm run wasm`');
  const layout = askLayout(roomModule, { mission: 'mission-1', name: 'Under the Downs' });
  const { dig } = points(layout);
  const moments = new BossMoments();
  const fourth = storyAt('the-fourth-post');
  assert.deepEqual(moments.frame({ layout, story: fourth, feet: dig, foes: [], now: 0 }), []);
  const caught = storyAt('bailiff-hask');
  assert.deepEqual(moments.frame({ layout, story: caught, feet: dig, foes: [], now: 1 }), [MISSION?.boss.wakes]);
  const fallen = new BossMoments();
  assert.deepEqual(
    fallen.frame({ layout, story: caught, feet: dig, foes: [], now: 0, fallen: true }),
    [],
    'not over his body',
  );
  const done = { ...caught, counts: [1] };
  const after = new BossMoments();
  assert.deepEqual(after.frame({ layout, story: done, feet: dig, foes: [], now: 0 }), [], 'none once he has fallen');
});

test('each bout of foes he calls barks his call once, through the roads into the dialogue', async (context) => {
  if (!roomModule) return context.skip('room.wasm is not built: run `npm run wasm`');
  const layout = askLayout(roomModule, { mission: 'mission-1', name: 'Under the Downs' });
  const { dig } = points(layout);
  const moments = new BossMoments();
  const story = storyAt('the-fourth-post');
  const called = (id: number): FoeSeen => ({
    ...foeAt(id, 2, dig),
    arrival: { kind: BRINGER.called, from: 0, drops: 100, lands: 160 },
  });
  const frame = (now: number, foes: FoeSeen[]) => moments.frame({ layout, story, feet: dig, foes, now });
  assert.deepEqual(frame(0, [called(1), called(2)]), [MISSION?.boss.calls], 'two called together: one call');
  assert.deepEqual(frame(1, [called(1), called(2), called(3)]), [], 'one bout');
  assert.deepEqual(frame(1 + BARK_APART_S, [called(4)]), [MISSION?.boss.calls], 'his next call');
  const airship = { ...called(5), arrival: { kind: BRINGER.airship, from: 1, drops: 0, lands: 9 } };
  assert.deepEqual(frame(30, [airship]), [], 'no other arrival is his call');
  // Said through the roads: the bark's line in the dialogue box, as a moment, once.
  const said: (readonly Line[])[] = [];
  const voice = {
    play: (lines: readonly Line[]) => (said.push(lines), new Promise<void>(() => undefined)),
    frame: () => undefined,
    fightBegins: () => undefined,
  };
  const quests = new Quests({ cast: castOf(cast), scenes: SCENES }, () => voice);
  for (const scene of [MISSION!.boss.calls!, MISSION!.boss.calls!]) quests.moment(scene);
  quests.frame(0.1, true, false, true);
  quests.frame(0.1, true, false, true);
  assert.deepEqual(said, [SCENES[MISSION!.boss.calls!]]);
});

test("the picture driver's staging wakes him on the dig's floor with no story, and barks his call once", (context) => {
  if (!roomModule) return context.skip('room.wasm is not built: run `npm run wasm`');
  const layout = askLayout(roomModule, { mission: 'mission-1', name: 'Under the Downs' });
  const { dig } = points(layout);
  const moments = new BossMoments();
  const hask = foeAt(7, BOSS_RANK, [dig[0], dig[1] - 3.5, dig[2]]);
  const feet = [dig[0], dig[1] + 3.5, dig[2]] as const;
  const standAt = (now: number) => moments.frame({ layout, story: null, feet, foes: [hask], now });
  try {
    assert.deepEqual(standAt(0), [], 'no story, no waking');
    QA_BOSS.atFight = true;
    assert.deepEqual(standAt(1), [MISSION?.boss.wakes]);
    QA_BOSS.call = true;
    assert.deepEqual(standAt(2), [MISSION?.boss.calls]);
    assert.deepEqual(standAt(3), [], 'once');
  } finally {
    [QA_BOSS.atFight, QA_BOSS.call] = [false, false];
  }
});

test('under reduced motion the look cuts to its framing and back, holding still, for the same time', (context) => {
  if (!roomModule) return context.skip('room.wasm is not built: run `npm run wasm`');
  const layout = askLayout(roomModule, { mission: 'mission-1', name: 'Under the Downs' });
  const { dig } = points(layout);
  const asked = globalThis.matchMedia;
  globalThis.matchMedia = ((query: string) => ({ matches: query.includes('reduce') })) as typeof globalThis.matchMedia;
  try {
    const moments = new BossMoments();
    const feet = [dig[0], dig[1] + 3.5, dig[2]] as const;
    const haskAt = (y: number) => foeAt(7, BOSS_RANK, [dig[0], y, dig[2]]);
    const story = storyAt('bailiff-hask');
    moments.frame({ layout, story, feet, foes: [haskAt(dig[1] - 3.5)], now: 1 });
    const cut = moments.shot(OWN, 1.01);
    assert.notDeepEqual(cut.eye, OWN.eye, 'cut to the look at once, no ease');
    const first = moments.shot(OWN, 1.2);
    moments.frame({ layout, story, feet, foes: [haskAt(dig[1] - 5)], now: 2 });
    assert.deepEqual(moments.shot(OWN, 2), first, 'held still as he moves: no drift');
    assert.deepEqual(moments.shot(OWN, 1 + LOOK.ease + LOOK.hold - 0.01), first, "held for the eased look's time");
    assert.deepEqual(moments.shot(OWN, 1 + LOOK.ease + LOOK.hold + 0.01), OWN, 'and cut back');
  } finally {
    globalThis.matchMedia = asked;
  }
});

test('his waking is said ahead of the scenes waiting, the look starting as his line does; a call is never said late', async (context) => {
  if (!roomModule) return context.skip('room.wasm is not built: run `npm run wasm`');
  const layout = askLayout(roomModule, { mission: 'mission-1', name: 'Under the Downs' });
  const { dig } = points(layout);
  const said: string[] = [];
  const ends: (() => void)[] = [];
  const voice = {
    play: (lines: readonly Line[]) => {
      said.push(lines[0]?.say ?? '');
      return new Promise<void>((resolve) => ends.push(resolve));
    },
    frame: () => undefined,
    fightBegins: () => undefined,
  };
  const quests = new Quests({ cast: castOf(cast), scenes: SCENES }, () => voice);
  const moments = new BossMoments();
  const story = storyAt('bailiff-hask');
  const hask = foeAt(7, BOSS_RANK, [dig[0], dig[1] - 3.5, dig[2]]);
  const feet = [dig[0], dig[1] + 3.5, dig[2]] as const;
  const [other, waiting] = Object.keys(SCENES).filter(
    (scene) => scene !== MISSION?.boss.wakes && scene !== MISSION?.boss.calls,
  );
  const tick = async (now: number) => {
    for (const scene of moments.frame({ layout, story, feet, foes: [hask], now, saying: quests.sayingNow }))
      quests.moment(scene, moments.turnOf(scene));
    quests.frame(0.1, true, false, false);
    await Promise.resolve();
  };
  // A scene is being said and another waits as he wakes.
  quests.moment(other!);
  quests.frame(0.1, true, false, false);
  quests.moment(waiting!);
  await tick(1);
  assert.equal(moments.looking, false, 'the look waits for his line');
  assert.deepEqual(moments.shot(OWN, 1.4), OWN);
  // A call while a scene is said is never held behind it.
  QA_BOSS.call = true;
  await tick(2);
  ends.shift()?.();
  await Promise.resolve();
  await tick(3);
  const wakes = SCENES[MISSION!.boss.wakes!]![0]!.say;
  assert.deepEqual(said.slice(1), [wakes], 'his waking next, ahead of the scene waiting, and the call never');
  assert.equal(quests.sayingNow, MISSION?.boss.wakes);
  await tick(3.05);
  assert.equal(moments.looking, true, 'the look begins as his line does');
  assert.notDeepEqual(moments.shot(OWN, 3.05 + LOOK.ease), OWN);
});

test('a bout called while a scene is said goes unbarked and starts no wait; a call a screen holds back is dropped', (context) => {
  if (!roomModule) return context.skip('room.wasm is not built: run `npm run wasm`');
  const layout = askLayout(roomModule, { mission: 'mission-1', name: 'Under the Downs' });
  const { dig } = points(layout);
  const moments = new BossMoments();
  const story = storyAt('the-first-post');
  const called = (id: number): FoeSeen => ({
    ...foeAt(id, 2, dig),
    arrival: { kind: BRINGER.called, from: 0, drops: 100, lands: 160 },
  });
  const frame = (now: number, foes: FoeSeen[], saying: string | null) =>
    moments.frame({ layout, story, feet: dig, foes, now, saying });
  assert.deepEqual(frame(0, [called(1)], 'someScene'), [], 'unbarked behind a scene');
  assert.deepEqual(frame(1, [called(1), called(2)], null), [MISSION?.boss.calls], 'the next bout barks at once');
  // Through the roads: held behind a screen on the frame it is asked, it is never said after.
  const said: string[] = [];
  const voice = {
    play: (lines: readonly Line[]) => (said.push(lines[0]?.say ?? ''), new Promise<void>(() => undefined)),
    frame: () => undefined,
    fightBegins: () => undefined,
  };
  const quests = new Quests({ cast: castOf(cast), scenes: SCENES }, () => voice);
  quests.moment(MISSION!.boss.calls!, 'now');
  quests.frame(0.1, true, true, true);
  quests.frame(0.1, true, false, true);
  assert.deepEqual(said, []);
});

test('the look frames him from the belt up across the pit, over the far kerb and the canvas and clear of the shear legs', (context) => {
  if (!roomModule) return context.skip('room.wasm is not built: run `npm run wasm`');
  const layout = askLayout(roomModule, { mission: 'mission-1', name: 'Under the Downs' });
  const storey = digOf(layout)!.storeys.find((each) => each.pit)!;
  const pit = storey.pit!;
  const floor = storey.floor;
  const reach = Math.max(...pit.half) + 1.5;
  const legs = shearFeet(pit).map((foot) => [
    [foot[0], foot[1], floor + foot[2]],
    [pit.at[0], pit.at[1], floor + SHEAR_HEAD_M],
  ]);
  // How near a line passes a leg's middle, sampled finely along each.
  const nearest = (from: readonly number[], to: readonly number[]) =>
    Math.min(
      ...legs.flatMap(([legFrom, legTo]) =>
        Array.from({ length: 41 * 41 }, (_unused, nth) => {
          const [one, two] = [Math.floor(nth / 41) / 40, (nth % 41) / 40];
          return Math.hypot(
            ...[0, 1, 2].map(
              (axis) =>
                from[axis]! +
                (to[axis]! - from[axis]!) * one -
                (legFrom[axis]! + (legTo[axis]! - legFrom[axis]!) * two),
            ),
          );
        }),
      ),
    );
  // Whether the kerb's timbers or the canvas's cloth stand across a line, each from the dig's own floor.
  const cloth = clothOf(pit);
  const hidden = (from: readonly number[], to: readonly number[]) => {
    const [one, two] = [from, to].map((point) => [point[0]!, point[1]!, point[2]! - floor] as const) as [Point, Point];
    const kerb = Array.from({ length: 200 }, (_unused, nth) => nth / 199).some((share) => {
      const [x, y, up] = [0, 1, 2].map((axis) => one[axis]! + (two[axis]! - one[axis]!) * share) as [
        number,
        number,
        number,
      ];
      const out = Math.max(Math.abs(x - pit.at[0]) - pit.half[0], Math.abs(y - pit.at[1]) - pit.half[1]);
      return up < pit.kerb && out <= 0 && out >= -0.24;
    });
    return kerb || cloth.some((triangle) => crosses(one, two, triangle));
  };
  // Where the rules post him (crates/room/src/mission.rs `beyond_the_pit`): a metre past the kerb on the line from
  // the doorway the company comes in by through the pit's middle; any of the chamber's doorways may be that one, and
  // a dead end's only doorway is.
  const room = layout.rooms[layout.end]!;
  const doors: (readonly [number, number])[] = [];
  for (let row = room.y; row < room.y + room.depth; row++)
    for (let column = room.x; column < room.x + room.width; column++)
      for (const [east, south] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ] as const) {
        const beside =
          (room.storey ?? 0) * layout.columns * layout.rows + (row + south) * layout.columns + column + east;
        if ((layout.cells[beside] ?? -2) >= -1 && layout.cells[beside] !== layout.end)
          doors.push([(column + 0.5 + east / 2) * layout.cell, (row + 0.5 + south / 2) * layout.cell]);
      }
  assert.ok(doors.length >= 1, 'the chamber has its doorway');
  for (const door of doors) {
    const [awayX, awayY] = [pit.at[0] - door[0], pit.at[1] - door[1]];
    const length = Math.hypot(awayX, awayY);
    const [cos, sin] = [awayX / length, awayY / length];
    const out = Math.min(pit.half[0] / Math.abs(cos || 1e-9), pit.half[1] / Math.abs(sin || 1e-9)) + 1;
    const boss = [pit.at[0] + cos * out, pit.at[1] + sin * out, floor] as const;
    // Players anywhere round the pit far enough from him for the look to begin.
    for (let side = 0; side < 16; side++) {
      const turn = (side / 16) * Math.PI * 2;
      const feet = [pit.at[0] + Math.cos(turn) * reach, pit.at[1] + Math.sin(turn) * reach, floor] as const;
      if (Math.hypot(feet[0] - boss[0], feet[1] - boss[1]) < LOOK.near) continue;
      const shot = acrossThePit(OWN, layout, boss, feet);
      const eyeTurn = Math.atan2(shot.eye[1] - pit.at[1], shot.eye[0] - pit.at[0]) - Math.atan2(sin, cos);
      assert.ok(Math.abs(Math.atan2(Math.sin(eyeTurn), Math.cos(eyeTurn))) > LOOK.across - 1e-9, 'across from him');
      for (const up of [0.9, 1.2, 1.6, 2.05]) {
        const part = [boss[0], boss[1], boss[2] + up] as const;
        const where = `in by ${door}, standing ${side}`;
        assert.ok(nearest(shot.eye, part) > 0.25, `${where}: a leg across him at ${up} m`);
        assert.ok(!hidden(shot.eye, part), `${where}: the kerb or the canvas across him at ${up} m`);
      }
    }
  }
});

test("the look's eye is chosen once and held while he and the player move, only its aim following him", (context) => {
  if (!roomModule) return context.skip('room.wasm is not built: run `npm run wasm`');
  const layout = askLayout(roomModule, { mission: 'mission-1', name: 'Under the Downs' });
  const { dig } = points(layout);
  const moments = new BossMoments();
  const story = storyAt('bailiff-hask');
  const standAt = (boss: number, feet: number, now: number) =>
    moments.frame({
      layout,
      story,
      feet: [dig[0], dig[1] + feet, dig[2]],
      foes: [foeAt(7, BOSS_RANK, [dig[0] + boss, dig[1] - 3.5, dig[2]])],
      now,
    });
  standAt(0, 3.5, 1);
  standAt(0, 3.5, 1.1);
  const first = moments.shot(OWN, 1.1 + LOOK.ease);
  standAt(0.8, 3.0, 1.2);
  const later = moments.shot(OWN, 1.2 + LOOK.ease);
  assert.deepEqual(later.eye, first.eye, 'the eye holds');
  assert.notEqual(later.yaw, first.yaw, 'the aim follows him');
});

test('with the player come in on his own side of the pit, the look still stands in front of him, never behind', (context) => {
  if (!roomModule) return context.skip('room.wasm is not built: run `npm run wasm`');
  const layout = askLayout(roomModule, { mission: 'mission-1', name: 'Under the Downs' });
  const pit = digOf(layout)!.storeys.find((each) => each.pit)!;
  const [x, y] = pit.pit!.at;
  const boss = [x, y - 3, pit.floor] as const;
  for (const feet of [
    [x - 2.5, y - 3.5, pit.floor],
    [x + 2.5, y - 2.5, pit.floor],
  ] as const) {
    const { eye } = acrossThePit(OWN, layout, boss, feet);
    const ahead = (eye[0] - boss[0]) * (feet[0] - boss[0]) + (eye[1] - boss[1]) * (feet[1] - boss[1]);
    assert.ok(ahead > 0, `the eye at ${eye} sees his front, the player at ${feet}`);
  }
});

test('the look never starts with him within 4.5 m or once he fights, and eases back at once as he comes near', (context) => {
  if (!roomModule) return context.skip('room.wasm is not built: run `npm run wasm`');
  const layout = askLayout(roomModule, { mission: 'mission-1', name: 'Under the Downs' });
  const { dig } = points(layout);
  const story = storyAt('bailiff-hask');
  const post = [dig[0], dig[1] - 3.5, dig[2]] as const;
  const [far, close] = [[dig[0], dig[1] + 3.5, dig[2]] as const, [post[0] + 3, post[1], post[2]] as const];
  const wakes = [MISSION?.boss.wakes];
  // Woken with him already near: his line is said, and the view stays the player's.
  const near = new BossMoments();
  assert.deepEqual(near.frame({ layout, story, feet: close, foes: [foeAt(7, BOSS_RANK, post)], now: 1 }), wakes);
  near.frame({ layout, story, feet: close, foes: [foeAt(7, BOSS_RANK, post)], now: 1.1 });
  assert.equal(near.looking, false, 'no look with him within reach');
  assert.deepEqual(near.shot(OWN, 1 + LOOK.ease), OWN);
  // Woken with him fighting already (a company member come late): no look.
  const fought = new BossMoments();
  assert.deepEqual(fought.frame({ layout, story, feet: far, foes: [foeAt(7, BOSS_RANK, post, true)], now: 1 }), wakes);
  assert.equal(fought.looking, false, 'no look into a fight');
  // Begun with him across the pit, he comes on at once: it eases back from that moment, not after its ease in.
  const moments = new BossMoments();
  moments.frame({ layout, story, feet: far, foes: [foeAt(7, BOSS_RANK, post)], now: 1 });
  assert.equal(moments.looking, true);
  moments.frame({ layout, story, feet: close, foes: [foeAt(7, BOSS_RANK, post)], now: 1.1 });
  const back = 1.1 + LOOK.ease + 0.01;
  moments.frame({ layout, story, feet: close, foes: [foeAt(7, BOSS_RANK, post)], now: back });
  assert.deepEqual(moments.shot(OWN, back), OWN, "the view is the player's again");
  assert.equal(moments.looking, false);
});

test('his moments are kept by the run, not its layout: back from a reconnect, nothing is played again', (context) => {
  if (!roomModule) return context.skip('room.wasm is not built: run `npm run wasm`');
  const layout = askLayout(roomModule, { mission: 'mission-1', name: 'Under the Downs' });
  const { dig } = points(layout);
  const story = storyAt('bailiff-hask');
  const feet = [dig[0], dig[1] + 3.5, dig[2]] as const;
  const foes = [foeAt(7, BOSS_RANK, [dig[0], dig[1] - 3.5, dig[2]])];
  const moments = new BossMoments();
  const run = 'node-1--mission-1~1';
  assert.deepEqual(moments.frame({ layout, run, story, feet, foes, now: 1 }), [MISSION?.boss.wakes]);
  // The connection drops mid-look: out of the run for a moment, the view is the player's own.
  assert.deepEqual(moments.frame({ layout: null, run: null, story, feet, foes: [], now: 2 }), []);
  assert.deepEqual(moments.shot(OWN, 2), OWN);
  // Back in the same run on a layout laid afresh.
  const again = { ...layout };
  assert.deepEqual(moments.frame({ layout: again, run, story, feet, foes, now: 3 }), [], 'not woken again');
  assert.equal(moments.looking, false, 'no second look');
  // A new run of the mission wakes him afresh.
  assert.deepEqual(moments.frame({ layout: again, run: 'node-1--mission-1~2', story, feet, foes, now: 9 }), [
    MISSION?.boss.wakes,
  ]);
});

test('on a run laid on land the posts are overheard at their places and Calder wakes on the quay, no pit looked across', () => {
  const mission = MISSIONS.find((each) => each.land !== undefined);
  assert.ok(mission, 'a mission laid on land');
  const names = [...mission.fights.map((fight) => fight.place), mission.boss.place];
  const places = names.map((name, nth) => ({ name, at: [nth * 100, 0] as const, radius: 20 }));
  const land = { mission: mission.id, land: { places } };
  const moments = new BossMoments();
  const here = (task: string, x: number) => ({
    ...{ layout: null, land, run: 'node-saltgrass-downs--mission-2--run-1', story: storyAt(task) },
    ...{ feet: [x, 0, 0] as const, foes: [], now: 0 },
  });
  assert.deepEqual(moments.frame(here('the-tally-yard', 50)), [], 'between its places, nothing');
  assert.deepEqual(moments.frame(here('the-tally-yard', 5)), [mission.fights[0]?.heard], 'at the yard, its talk');
  assert.deepEqual(moments.frame(here('portreeve-calder', 300)), [], 'short of the quay, he waits');
  assert.deepEqual(moments.frame(here('portreeve-calder', 405)), [mission.boss.wakes], 'on the quay, he wakes');
  assert.equal(moments.looking, false, 'and the view stays the player’s own');
});
