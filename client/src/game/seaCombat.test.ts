import assert from 'node:assert/strict';
import { test } from 'node:test';
import { batteryEye, mouthsOf, toLocal } from '../editor/aimCamera.ts';
import type { MarkDrawer } from '../editor/naval.ts';
import { sweptBoxes } from '../editor/shipClear.ts';
import { SLOOP_HULL } from '../ships/hulls.ts';
import { DECK_EAR_M } from '../listener.ts';
import { eyeFor, FIELD_OF_VIEW, HEIGHT } from '../overworld/overworldCamera.ts';
import type { FightCaptain, FightOrders, FightVessel, FightView } from '../rules/fightRules.ts';
import { BAR_OVER_M } from '../ships/shipBars.ts';
import { panShot, type Shot } from './camera.ts';
import { IDLE, type InputFrame } from '../player/input.ts';
import { SeaCombat } from './seaCombat.ts';
import { pictureAt, shownScale } from './seaLaw.ts';
import { SeaRoom } from './seaRoom.ts';
import type { Snapshot } from '../network/roomConnection.ts';

const vessel: FightVessel = {
  ship: [5000, 6000, 0.4, 0, 0, 0, 0, 2],
  pose: [0.2, 0, 0, 0],
  hull: 240,
  max_hull: 240,
  sail: 96,
  max_sail: 96,
  crew: 0,
  max_crew: 0,
  state: 'afloat',
  fires: 0,
  guns: { left: [0, 0, 0, 0], progress: [1, 1, 1, 1], load: 'round', braced: false, barrels: 4 },
  boost: [0, 1],
};
const captain: FightCaptain = {
  ...vessel,
  id: 1,
  ship: [5400, 5500, 2, 0, 0, 0, 0, 2],
  name: 'Tithe Sloop',
  faction: 1,
  rank: 2,
  mode: 'engage',
  hostile: true,
  run_out: [],
};
const FIRST: FightView = {
  clock: 0,
  player: vessel,
  captain,
  balls: [],
  lay: null,
  events: [],
  over: null,
  fingerprint: '',
};
const ROOM = {
  orders: () => undefined,
  takeFight: () => null,
  boardable: () => false,
  coloursFly: () => false,
} as unknown as SeaRoom;
const MARKS = { drawInto: () => undefined } as unknown as MarkDrawer;
const WATERLINE = { lengthM: 18.6775, beamM: 5.5684, draughtM: 1.8 };
/** Each hull's own line, as if its mesh had come: its number at every station, so a footprint shows whose it holds. */
const LINES = { line: (hull: number) => new Float32Array(16).fill(hull + 1) };
/** The Sloop drawn 75 m long on the sea's view. */
const SEA_SCALE = 75 / WATERLINE.lengthM;

test("a fight's footprints each hold their own hull's line, the player's too, once its mesh has come", () => {
  // A Frigate's captain, drawn as the Brig until the Frigate's own model comes: its footprint is the hull drawn.
  const frigate = { ...FIRST, captain: { ...captain, hull_kind: 3 } };
  const fight = new SeaCombat(ROOM, frigate, MARKS, 0, (hull) => (hull === 3 ? 2 : hull));
  const lines = fight.hulls(3, LINES).map((hull) => hull.line?.[0]);
  assert.deepEqual(lines, [LINES.line(0)[0], LINES.line(2)[0]], "the player's Sloop's, then the captain's as drawn");
});

test('a fight draws every ship, its footprint, everyone aboard and each bar at the size the view shows it', () => {
  const fight = new SeaCombat(ROOM, FIRST, MARKS, 0);
  const ships = fight.ships(0.1, 0, 0, 3);
  assert.deepEqual(
    ships.map(({ place }) => [place.x, place.y, place.scale]),
    [
      [5000, 6000, 3],
      [5400, 5500, 3],
    ],
  );
  assert.deepEqual(
    fight.hulls(3, LINES).map((hull) => [hull.halfLength, hull.halfBeam]),
    Array.from({ length: 2 }, () => [(WATERLINE.lengthM / 2) * 3, (WATERLINE.beamM / 2) * 3]),
  );
  assert.deepEqual(
    ships.map(({ hull, look }) => [hull, look.side]),
    [
      [0, 'player'],
      [0, 'tithe'],
    ],
    "the player's Sloop as it is, the hostile's in the Grey Tithe's colours",
  );
  assert.equal(fight.ownAt(3)?.scale, 3);
  assert.deepEqual(fight.bars(3)[0]?.over, [5400, 5500, (0.2 + BAR_OVER_M) * 3]);
});

test('each captain keeps a plate of its own, keyed by its number in the fight, so a hit lowers its bar alone', () => {
  const struck = { ...captain, id: 2, hull: captain.max_hull / 2 };
  const third = { ...captain, id: 3, ship: [5600, 5500, 0, 0, 0, 0, 0, 0] };
  const view: FightView = { ...FIRST, captain, others: [struck, third] };
  const fight = new SeaCombat(ROOM, view, MARKS, 0);
  const bars = fight.bars(1);
  assert.deepEqual(
    bars.map((bar) => bar.key),
    [1, 2, 3],
  );
  assert.deepEqual(
    bars.map((bar) => bar.share),
    [1, 0.5, 1],
  );
  // The second gone from the fight, as the wire leaves it out: the third keeps its own plate.
  const after: FightView = { ...view, others: [third] };
  const later = new SeaCombat(ROOM, after, MARKS, 0).bars(1);
  assert.deepEqual(
    later.map((bar) => bar.key),
    [1, 3],
  );
});

test("a fight begun at the sea's view keeps the size it is drawn at, and eases to its true size as it comes down", () => {
  const fight = new SeaCombat(ROOM, FIRST, MARKS, 0);
  const place = [5000, 6000, 0] as const;
  const { eye } = eyeFor(place, 2.6, (30 * Math.PI) / 180, HEIGHT.lowest);
  const sea: Shot = { eye, yaw: 2.6, pitch: (30 * Math.PI) / 180, fov: FIELD_OF_VIEW, near: 2, far: 60_000 };
  const scaleAt = (near: Shot, share: number) => {
    const shown = panShot(sea, near, share);
    const picture = {
      seaM: pictureAt(sea, place),
      shownM: pictureAt(shown, place),
      nearM: pictureAt(near, place),
      share,
    };
    return shownScale(SEA_SCALE, picture);
  };
  const failed = (error: unknown) => {
    throw error;
  };
  let near = fight.frame(0, 0, sea.far, failed);
  assert.equal(fight.share, 0);
  assert.equal(scaleAt(near, fight.share), SEA_SCALE, 'as the sea drew it the frame before');
  let last = SEA_SCALE;
  for (let frame = 1; frame <= 20; frame++) {
    near = fight.frame(0.1, frame * 0.1, sea.far, failed);
    const scale = scaleAt(near, fight.share);
    assert.ok(scale <= last && scale >= 1, `${scale} times its size, after ${last}`);
    last = scale;
  }
  assert.equal(fight.share, 1, 'down at the fight');
  assert.equal(last, 1, 'its true size');
});

test("in a fight the player's footprint comes first, then the captains nearest it, and a sunk ship's goes", () => {
  const far = { ...captain, ship: [9000, 6000, 0, 3, 0, 0, 0, 2] as typeof captain.ship };
  const near = { ...captain, ship: [5100, 6000, 0, 0, 0, 0, 0, 2] as typeof captain.ship };
  const sunk = { ...captain, ship: [5050, 6000, 0, 0, 0, 0, 0, 2] as typeof captain.ship, state: 'sunk' as const };
  const fight = new SeaCombat(ROOM, { ...FIRST, captain: far, others: [sunk, near] }, MARKS, 0);
  const hulls = fight.hulls(4, LINES);
  assert.deepEqual(
    hulls.map((hull) => [hull.x, hull.way > 0, hull.scale]),
    [
      [5000, false, 4],
      [5100, false, 4],
      [9000, true, 4],
    ],
  );
});

test('a captain keeps its own harm when another leaves the fight and the view moves it up its list', async () => {
  const [north, south] = [
    { ...captain, ship: [5100, 5800, 0, 0, 0, 0, 0, 2], id: 5 },
    { ...captain, ship: [5300, 6200, 0, 0, 0, 0, 0, 2], id: 7 },
  ];
  const views: FightView[] = [
    // A ball through the hull of the captain the events name 7, the second of the others.
    {
      ...FIRST,
      others: [north, south],
      events: [{ kind: 'hit', ship: 7, by: 0, zone: 'hull', point: [5300, 6203, 1] }],
    },
    { ...FIRST, others: [south] },
  ];
  const room = { ...ROOM, takeFight: () => views.shift() ?? null } as unknown as SeaRoom;
  const fight = new SeaCombat(room, { ...FIRST, others: [north, south] }, MARKS, 0);
  const scarsOf = (x: number) =>
    fight.ships(0.1, 0, 0, 1).find(({ place }) => place.x === x)?.rig?.harm.scars.length ?? -1;
  for (let frame = 1; frame <= 6; frame++) {
    fight.frame(1 / 30, frame / 30, 1000, (error) => assert.fail(String(error)));
    await new Promise((settled) => setImmediate(settled));
  }
  assert.equal(views.length, 0, 'both views were taken');
  assert.equal(scarsOf(5300), 1, 'the one struck keeps its hole');
  assert.equal(scarsOf(5000), 0);
});

/** A fight whose room keeps every order sent, stepped `frames` frames of a thirtieth of a second from `from`. */
function ordered(view: FightView = FIRST) {
  const orders: FightOrders[] = [];
  const room = { ...ROOM, orders: (sent: FightOrders) => orders.push(sent) } as unknown as SeaRoom;
  const fight = new SeaCombat(room, view, MARKS, 0);
  let clock = 0;
  const frames = async (count: number) => {
    const shots: Shot[] = [];
    for (let frame = 0; frame < count; frame++) {
      clock += 1 / 30;
      shots.push(fight.frame(1 / 30, clock, 1000, (error) => assert.fail(String(error))));
      await new Promise((settled) => setImmediate(settled));
    }
    return shots;
  };
  return { fight, orders, frames, clock: () => clock };
}
const away = (shot: Shot, from: readonly number[]) =>
  Math.hypot(...shot.eye.map((value, axis) => value - (from[axis] ?? 0)));

test('a tap of Shift asks the room for one burst of speed, however long it is held', async () => {
  const { fight, orders, frames } = ordered();
  assert.equal(fight.key('shift', true), true, 'the fight takes Shift');
  fight.key('shift', true);
  await frames(4);
  assert.deepEqual(
    orders.map((sent) => sent.boost),
    [true, false, false, false],
    'held down and repeating, still one burst',
  );
  fight.key('shift', false);
  fight.key('shift', true);
  await frames(1);
  assert.equal(orders.at(-1)?.boost, true, 'let go and tapped again, another');
});

/** The player's ship as `fight` last drew it, as the aim sees it, and the eye for its battery on `side`. */
const batteryOf = (fight: SeaCombat, side: 'port' | 'starboard' | 'bow' | 'stern') => {
  const ship = fight.ownShip();
  return { ship, eye: batteryEye(ship, side, mouthsOf(ship, side, null), []) };
};

test('pressing aim eases the eye out to the battery the look bears on, not a cut from the orbit in one frame', async () => {
  const { fight, frames } = ordered();
  fight.drag(Math.PI / 2 / 0.005, 0);
  const [orbit] = await frames(1);
  fight.aim(true);
  const [first] = await frames(1);
  assert.ok(
    orbit && first && away(first, orbit.eye) < 10,
    `the first aimed frame moved ${orbit && first && away(first, orbit.eye)} m`,
  );
  const last = (await frames(30)).at(-1);
  const { eye } = batteryOf(fight, 'starboard');
  assert.ok(last && away(last, eye) < 0.5, `a second on it stands ${last && away(last, eye)} m off its battery`);
});

test('aiming, the eye rides the ship as the frame draws it: each answer the room brings moves both at once', async () => {
  let answers = 0;
  // Under way and heaving, a new answer each frame, as the room sends them.
  const room = {
    ...ROOM,
    takeFight: (): FightView => {
      answers += 1;
      const ship = [5000 + 0.2 * answers, 6000, 0.4, 12, 0, 0, 0, 2];
      return { ...FIRST, player: { ...vessel, ship, pose: [0.4 * Math.sin(answers), 0, 0, 0] } };
    },
  } as unknown as SeaRoom;
  const fight = new SeaCombat(room, FIRST, MARKS, 0);
  fight.aim(true);
  for (let frame = 0; frame < 90; frame++) {
    const shot = fight.frame(1 / 30, frame / 30, 1000, (error) => assert.fail(String(error)));
    await new Promise((settled) => setImmediate(settled));
    // Eased in by two seconds on; looking along the keel, over its bow guns.
    if (frame < 60) continue;
    const { ship, eye } = batteryOf(fight, 'bow');
    const station = toLocal(ship, eye);
    const local = toLocal(ship, [shot.eye[0], shot.eye[1], shot.eye[2]]);
    const apart = Math.hypot(...local.map((value, axis) => value - (station[axis] ?? 0)));
    assert.ok(apart < 1e-3, `frame ${frame}: the eye stands ${apart} m off its station on the ship drawn`);
  }
});

test("a sinking ship's guns are silent: aiming never moves its eye", async () => {
  const { fight, frames } = ordered({ ...FIRST, player: { ...vessel, state: 'sinking' } });
  const [orbit] = await frames(1);
  fight.aim(true);
  const shots = await frames(30);
  assert.ok(orbit && shots.every((shot) => away(shot, orbit.eye) < 1e-6));
});

test("while aiming the look may rise over the horizon to the longest throw; let go, it eases into the orbit's clamp", async () => {
  const { fight, orders, frames } = ordered();
  fight.aim(true);
  // Turned to look over its starboard side, and up past the horizon.
  fight.drag(Math.PI / 2 / 0.005, -1000);
  await frames(30);
  const range = orders.at(-1)?.aim?.range ?? 0;
  assert.ok(range >= 153.6, `the look reaches ${range} m`);
  fight.aim(false);
  fight.drag(0, -1000);
  const [first] = await frames(1);
  assert.ok(first && first.pitch < 0 && first.pitch > -0.35, `let go, it eases down, never snapping: ${first?.pitch}`);
  const settled = (await frames(60)).at(-1);
  assert.ok(settled && settled.pitch >= 0.05 - 1e-3, `and comes into the orbit's clamp: ${settled?.pitch} down`);
});

test('a held aim turns with the view, laying the battery its look bears on; a drag up lays it farther', async () => {
  const { fight, orders, frames } = ordered();
  const turn = (degrees: number) => fight.drag((degrees * Math.PI) / 180 / 0.005, 0);
  const heading = vessel.ship[2] ?? 0;
  const bearing = () => orders.at(-1)?.aim?.bearing ?? Number.NaN;
  fight.aim(true);
  await frames(30);
  assert.ok(Math.abs(bearing()) < 1e-6, `looking along the keel, the bow guns (${bearing()})`);
  turn(90);
  const [shot] = await frames(1);
  assert.ok(Math.abs(bearing() - 90) < 1e-6, `turned, the starboard broadside (${bearing()})`);
  assert.ok(shot && Math.abs(shot.yaw - (heading + Math.PI / 2)) < 1e-9, 'the view looks where the look does');
  await frames(30);
  const range = orders.at(-1)?.aim?.range ?? 0;
  fight.drag(0, -40);
  await frames(2);
  assert.ok((orders.at(-1)?.aim?.range ?? 0) > range + 5, 'a drag up lays it farther');
  turn(90);
  await frames(1);
  assert.ok(Math.abs(Math.abs(bearing()) - 180) < 1e-6, `astern, the fire barrels (${bearing()})`);
  fight.aim(false);
  await frames(1);
  assert.equal(orders.at(-1)?.fire, true, 'let go, the battery borne on fires');
});

test('a left click while aiming holds fire: let go after, nothing fires', async () => {
  const { fight, orders, frames } = ordered();
  fight.aim(true);
  await frames(10);
  fight.holdFire();
  fight.aim(false);
  await frames(2);
  assert.equal(fight.aimingNow, false);
  assert.ok(
    orders.every((order) => !order.fire),
    'never fired',
  );
});

test('turned round the ship while aiming, the eye slides from battery to battery, over the stern and the bow', async () => {
  const { fight, frames } = ordered();
  const [x = 0, y = 0, heading = 0] = vessel.ship;
  const along = (shot: Shot) => (shot.eye[0] - x) * Math.sin(heading) - (shot.eye[1] - y) * Math.cos(heading);
  const turn = (degrees: number) => fight.drag((degrees * Math.PI) / 180 / 0.005, 0);
  // No frame moves the eye more than a fifth of the way it goes: it eases, never cuts.
  const sliding = (from: Shot, shots: readonly Shot[]) => {
    const whole = away(shots.at(-1) ?? from, from.eye);
    return whole > 5 && shots.every((shot, index) => away(shot, (shots[index - 1] ?? from).eye) < whole / 5);
  };
  turn(90);
  fight.aim(true);
  const [abeam] = (await frames(60)).slice(-1);
  turn(90);
  const astern = await frames(60);
  assert.ok(abeam && sliding(abeam, astern), 'never a cut');
  const [last] = astern.slice(-1);
  assert.ok(last && along(last) < -8, `over its fire barrels (${last && along(last)} m along)`);
  turn(180);
  const ahead = await frames(60);
  assert.ok(sliding(last, ahead));
  const [first] = ahead.slice(-1);
  assert.ok(first && along(first) > 15, `over its bow guns, past its jib (${first && along(first)} m along)`);
});

test("the fight's camera, zoomed all the way in, stands back past its own ship's rig, easing there", async () => {
  const { fight, frames } = ordered();
  for (let notch = 0; notch < 10; notch++) fight.wheel(-100, notch);
  const [x = 0, y = 0] = vessel.ship;
  const [heave = 0] = vessel.pose;
  const deck = [x, y, heave + 6];
  const astern = (await frames(120)).at(-1);
  fight.drag(Math.PI / 0.005, 0);
  const [first] = await frames(1);
  const ahead = (await frames(60)).at(-1);
  assert.ok(astern && first && ahead);
  // Its jib's stay runs out 16 m forward of its middle: looking aft from ahead, the eye stands past its foot.
  assert.ok(away(ahead, deck) > 17, `from ahead ${away(ahead, deck)} m back`);
  assert.ok(away(astern, deck) < away(ahead, deck), 'from astern, nearer');
  assert.ok(away(first, deck) > away(astern, deck) + 1, 'out quickly as the look comes round');
});

test('a trackpad burst steps the load once; a notch after a quiet of 0.18 s steps it again', async () => {
  const { fight, orders, frames } = ordered();
  fight.aim(true);
  for (let event = 0; event < 12; event++) fight.wheel(4, 1 + event * 0.01);
  await frames(20);
  assert.equal(orders.filter((sent) => sent.load).length, 1);
  fight.wheel(4, 1.11 + 0.181);
  await frames(20);
  assert.equal(orders.filter((sent) => sent.load).length, 2);
});

test("out of the aim the wheel zooms the fight's camera by half again a notch, and never steps the load", async () => {
  const { fight, orders, frames } = ordered();
  const settled = async () => (await frames(120)).at(-1);
  const far = await settled();
  fight.wheel(-100, 1);
  const nearer = await settled();
  const [x = 0, y = 0] = vessel.ship;
  const [heave = 0] = vessel.pose;
  const deck = [x, y, heave + 6];
  assert.ok(far && nearer);
  assert.ok(Math.abs(away(far, deck) - 75) < 0.1 && Math.abs(away(nearer, deck) - 50) < 0.1, `${away(nearer, deck)} m`);
  fight.wheel(100, 2);
  fight.wheel(100, 2.01);
  const out = await settled();
  assert.ok(out && Math.abs(away(out, deck) - 75) < 0.1, 'no farther than the fight camera stands');
  for (let notch = 0; notch < 20; notch++) fight.wheel(-100, 3 + notch);
  const closest = await settled();
  // DFO's nearest is 11.4 m; looking forward from astern, the Sloop's boom swinging over its quarter keeps it farther.
  assert.ok(closest && away(closest, deck) >= 11.4 && away(closest, deck) < 15, `${closest && away(closest, deck)} m`);
  assert.equal(orders.filter((sent) => sent.load).length, 0);
});

test("swung fast round the ship at its nearest, the fight's camera never stands inside its hull or its sails' swing", async () => {
  const { fight, frames } = ordered();
  for (let notch = 0; notch < 20; notch++) fight.wheel(-100, 1 + notch);
  await frames(120);
  const [x = 0, y = 0, heading = 0] = vessel.ship;
  const [heave = 0] = vessel.pose;
  for (let frame = 0; frame < 90; frame++) {
    fight.drag(40, 0);
    const [shot] = await frames(1);
    const [east, south, up] = [(shot?.eye[0] ?? 0) - x, (shot?.eye[1] ?? 0) - y, (shot?.eye[2] ?? 0) - heave];
    const [along, out] = [
      east * Math.sin(heading) - south * Math.cos(heading),
      east * Math.cos(heading) + south * Math.sin(heading),
    ];
    const inside = sweptBoxes(SLOOP_HULL).some(
      ([low, high]) =>
        along > low[0] && along < high[0] && out > low[1] && out < high[1] && up > low[2] && up < high[2],
    );
    assert.ok(!inside, `frame ${frame}: ${along.toFixed(1)} ${out.toFixed(1)} ${up.toFixed(1)}`);
  }
});

test("its sounds are heard from the player's ship, or where they stand on a deck they boarded, never the camera", async () => {
  const muzzle = { kind: 'muzzle', ship: 1, point: [5300, 6000, 2], launch: [0, 300, 0] } as const;
  const room = { ...ROOM, takeFight: () => ({ ...FIRST, events: [muzzle] }) } as unknown as SeaRoom;
  const fight = new SeaCombat(room, FIRST, MARKS, 0);
  const heard: { cues: readonly string[]; ear: readonly number[] }[] = [];
  fight.playsCues = (cues, ear, from) =>
    heard.push({ cues: cues.map(({ cue }) => cue), ear: [ear[0] + from[0], ear[1] + from[1], ear[2]] });
  fight.frame(0.1, 1, 1000, () => undefined);
  await new Promise((resolve) => setTimeout(resolve, 0));
  fight.frame(0.05, 1.05, 1000, () => undefined);
  const camera = { fromEye: new Float32Array(16), eye: [4000, 5000, 400] as const };
  fight.draw({} as GPURenderPassEncoder, camera, 1.05);
  assert.deepEqual(heard[0]?.cues, ['ship.cannon'], "the captain's gun, once");
  assert.deepEqual(heard[0]?.ear, [fight.lying.x, fight.lying.y, DECK_EAR_M], 'from their own ship');
  fight.heardFrom = [5012, 6003];
  fight.draw({} as GPURenderPassEncoder, camera, 1.06);
  assert.deepEqual(heard.at(-1)?.ear, [5012, 6003, DECK_EAR_M], 'from where they stand on its deck');
});
test("each captain's plate is keyed by its own fight number, so plates in a fight of three never share a lift", () => {
  const second = { ...captain, ship: [5420, 5500, 2, 0, 0, 0, 0, 2], id: 5 };
  const third = { ...captain, ship: [5440, 5500, 2, 0, 0, 0, 0, 2], id: 3 };
  const fight = new SeaCombat(ROOM, { ...FIRST, others: [second, third] }, MARKS, 0);
  assert.deepEqual(
    fight.bars(1).map((bar) => bar.key),
    [1, 5, 3],
  );
});

test("its own gun's kick shakes the fight's eye, and it stands still again within a second", async () => {
  const fight = new SeaCombat(ROOM, FIRST, MARKS, 0);
  const still = fight.frame(0.1, 1, 1000, () => undefined);
  const muzzle = { kind: 'muzzle', ship: 0, point: [5000, 6002, 2], launch: [0, 300, 0] } as const;
  const room = { ...ROOM, takeFight: () => ({ ...FIRST, events: [muzzle] }) } as unknown as SeaRoom;
  const kicked = new SeaCombat(room, FIRST, MARKS, 0);
  kicked.frame(0.1, 1, 1000, () => undefined);
  await new Promise((resolve) => setTimeout(resolve, 0));
  kicked.frame(0.05, 1.05, 1000, () => undefined);
  kicked.draw({} as GPURenderPassEncoder, { fromEye: new Float32Array(16), eye: [5000, 6000, 10] }, 1.05);
  const shaken = kicked.frame(0.1, 1.2, 1000, () => undefined);
  const moved = (shot: Shot) => Math.hypot(...shot.eye.map((value, axis) => value - (still.eye[axis] ?? 0)));
  assert.ok(moved(shaken) > 0.005, `${moved(shaken)}`);
  assert.ok(moved(kicked.frame(0.1, 2.5, 1000, () => undefined)) < 1e-9);
});

test("the fight's readout: its plate and its abilities' bar, the card on the nearest captain, E to board one the room would take", () => {
  const display = (view: FightView, mayBoard = false) =>
    new SeaCombat({ ...ROOM, mayBoard } as SeaRoom, view, MARKS, 0).display(1);
  const model = display(FIRST);
  assert.ok(model, 'a fight on shows it');
  assert.equal(model.ship?.name, 'Your Sloop');
  assert.equal(model.ship?.abilities.find((ability) => ability.id === 'port')?.state, 'ready');
  assert.equal(model.card?.name, 'Tithe Sloop');
  assert.match(model.card?.sub ?? '', / - 640 m$/);
  const struck = { ...captain, ship: [5010, 6000, 2, 0, 0, 0, 0, 0], state: 'struck' } as const;
  assert.equal(display({ ...FIRST, captain: struck }, true)?.card?.boardKey, 'E', 'the room would take it');
  assert.equal(display({ ...FIRST, captain: struck })?.card?.boardKey, null, 'the room would not');
});

test("the pad's brace tapped braces for that tap alone, and held braces until it is let go", async () => {
  const { fight, orders, frames } = ordered();
  const pad = (pressed: boolean, released: boolean): InputFrame => ({
    ...IDLE,
    pressed: (id) => pressed && id === 'brace',
    released: (id) => released && id === 'brace',
  });
  fight.padFrame(pad(true, true), 1 / 30);
  await frames(1);
  assert.equal(orders.at(-1)?.brace, false, 'a tap comes up in the frame it went down');
  fight.padFrame(pad(true, false), 1 / 30);
  await frames(2);
  assert.equal(orders.at(-1)?.brace, true);
  fight.padFrame(pad(false, true), 1 / 30);
  await frames(1);
  assert.equal(orders.at(-1)?.brace, false);
});

/** A sea room on a link that does nothing, holding `FIRST` as the player's fight, and the hand its snapshots come
 *  by. */
async function roomInFight() {
  let hand: (snapshot: Snapshot) => void = () => undefined;
  const link = {
    player: 1,
    dressed: [],
    joins: 1,
    rejoining: false,
    lost: null,
    send: () => undefined,
    pump: () => undefined,
  };
  const room = await SeaRoom.join((snapshot) => ((hand = snapshot), link), [5000, 6000], 10);
  Object.assign(room, { fight: FIRST });
  const empty = {
    tick: 1n,
    players: [],
    ships: [],
    hostiles: [],
    fights: [],
    flotsam: [],
    kept: [],
    told: [],
    decks: [],
    islands: [],
    taken: [],
    friendlies: [],
    charted: [],
    chartMarks: [],
    plates: [],
  };
  return { room, nothingFought: () => hand(empty as unknown as Snapshot) };
}

/** Steps `fight` past the pan, a frame at a time, and says whether the view came back up. */
async function pannedUp(fight: SeaCombat): Promise<boolean> {
  for (let frame = 1; frame <= 60; frame++) {
    fight.frame(1 / 20, frame / 20, 1000, (error) => assert.fail(String(error)));
    await new Promise((settled) => setImmediate(settled));
  }
  return fight.done;
}

test('a fight whose sea room is let go, its link lost, ends: the view comes back up to the sea', async () => {
  const { room } = await roomInFight();
  const fight = new SeaCombat(room, FIRST, MARKS, 0);
  room.close();
  assert.ok(await pannedUp(fight));
});

test('a fight the room no longer lists, the link joined again with no frame between, ends too', async () => {
  const { room, nothingFought } = await roomInFight();
  const fight = new SeaCombat(room, FIRST, MARKS, 0);
  nothingFought();
  assert.ok(await pannedUp(fight));
});

test("each captain's ship carries its people as the fight leaves its men; the player's own and one boarded carry none", () => {
  const struck: FightCaptain = { ...captain, crew: 6, max_crew: 12, state: 'struck', run_out: ['port'] };
  const fight = new SeaCombat(ROOM, { ...FIRST, captain: struck }, MARKS, 0);
  const [own, theirs] = fight.ships(0.1, 0, 0, 1);
  assert.equal(own?.crew, undefined);
  assert.deepEqual(theirs?.crew, {
    key: 'fight-1',
    faction: 1,
    rank: 2,
    share: 0.5,
    state: 'struck',
    runOut: ['port'],
    below: false,
  });
  const atSea = new SeaCombat({ ...ROOM, boardable: () => true } as unknown as SeaRoom, FIRST, MARKS, 0);
  assert.equal(atSea.ships(0.1, 0, 0, 1)[1]?.crew?.below, true, 'a ship that may be boarded keeps its captain below');
  assert.equal(fight.ships(0.1, 0, 0, 1, 1)[1]?.crew, undefined, "boarded, its crew is the fight on foot's");
});
