import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { FightCaptain, ShipState } from '../rules/fightRules.ts';
import { shipsMarked } from '../plus/compass.ts';
import { stripOf } from './hints.ts';
import type { Hud } from './hud.ts';
import type { Sea } from './sea.ts';
import type { SeaFrame } from './seaFrame.ts';
import { hideSeaHud, openSeaOf, seaPlace, type SeaHudState, seaShipMarks, showSeaHud } from './seaHud.ts';
import type { WaterNamed } from './seaHostiles.ts';
import type { Point2 } from '../overworld/ground.ts';

/** The roads as a sea display with no quest walked reads them. */
const ROADS = {
  quests: { guide: () => ({ at: null, notes: [] }), tracked: null },
  chart: { nodes: [], layouts: [] },
  past: true,
};
import { seaFightQuest } from './seaPanel.ts';

const captain = (x: number, y: number, state: ShipState, hostile: boolean): FightCaptain =>
  ({
    ship: [x, y, 0],
    pose: [0, 0, 0],
    state,
    hostile,
    faction: hostile ? 1 : 0,
    run_out: [],
  }) as unknown as FightCaptain;

test('out of a fight the compass marks every other player’s ship in bone and every hostile one in red', () => {
  const others = [{ player: 4, x: 10, y: -20, heading: 0, pace: 1, hull: 0, dress: [], name: [], emblem: 0 }];
  const hostiles = [
    { id: 7, x: -300, y: 40, heading: 1, faction: 1, rank: 3 },
    { id: 8, x: 9_000, y: 0, heading: 1, faction: 1, rank: 2, sight: 25_920 },
  ];
  assert.deepEqual(seaShipMarks(null, { others, hostiles }), [
    { x: 10, y: -20, kind: 'ship' },
    { x: -300, y: 40, kind: 'hostile', rangeM: 5_000, dark: true },
    { x: 9_000, y: 0, kind: 'hostile', rangeM: 25_920, dark: true },
  ]);
  assert.deepEqual(seaShipMarks(null, null), [], 'out of a room, none');
});

test('in a fight it marks its captains: red while it would take the player, grey once it gives up, none going down', () => {
  const captains = [
    captain(100, 0, 'afloat', true),
    captain(0, 100, 'afloat', false),
    captain(50, 50, 'struck', true),
    captain(70, 70, 'sinking', true),
    captain(80, 80, 'sunk', true),
  ];
  const hostiles = [{ id: 7, x: -300, y: 40, heading: 1, faction: 1, rank: 3 }];
  assert.deepEqual(seaShipMarks(captains, { others: [], hostiles }), [
    { x: 100, y: 0, kind: 'hostile', dark: true },
    { x: 0, y: 100, kind: 'ship', dark: false },
    { x: 50, y: 50, kind: 'struck', dark: true },
  ]);
});

test('in a fight a captain with a battery run out at the player’s ship is lit on the compass, as its warning names it', () => {
  const running = (x: number, side: 'port' | 'starboard') =>
    ({ ...captain(x, 0, 'afloat', true), run_out: [side] }) as FightCaptain;
  const marks = seaShipMarks(
    [running(200, 'port'), running(-200, 'port'), captain(0, 100, 'afloat', true)],
    null,
    [0, 0, 0],
  );
  assert.deepEqual(
    marks.map((mark) => mark.kind),
    ['firing', 'hostile', 'hostile'],
    'its port side bears on the player from the east, not from the west',
  );
  assert.equal(seaShipMarks([running(200, 'port')], null)[0]?.kind, 'hostile', 'with no ship of the player’s, none');
});

test('the place line names the water the ship is in as the helm does, managing it too', () => {
  const waterWords = 'The Lantern Sea, Overlook’s home waters';
  const here = (helmView: boolean, managing: boolean) =>
    ({ boarding: { words: null }, view: { helmView }, aboard: { walking: false, managing }, waterWords }) as never;
  const state = { landing: false, island: 'Saltmere', region: 'The Pale Expanse' };
  const shown = { landfall: null } as never;
  assert.deepEqual(seaPlace(here(true, false), shown, state), ['At the helm', waterWords]);
  assert.deepEqual(seaPlace(here(false, true), shown, state), ['Managing the Sloop', waterWords]);
  const nowhere = {
    boarding: { words: null },
    view: { helmView: false },
    aboard: { walking: false, managing: true },
  } as never;
  assert.deepEqual(seaPlace(nowhere, shown, state), ['Managing the Sloop', 'The Pale Expanse']);
});

test("in a fight the readout stands over the sea: the ship's plate, rose, card and tally; on a struck ship's deck it goes", () => {
  const readouts: unknown[] = [];
  const hud = new Proxy(
    {},
    {
      get: (_target, key) =>
        key === 'tasks'
          ? { show: () => undefined }
          : key === 'seaFight'
            ? (model: unknown) => readouts.push(model)
            : () => undefined,
    },
  );
  const model = { ship: null, card: null, tally: null, warn: null };
  const fight = {
    messages: () => [],
    readout: () => ({ left: 1, men: 0 }),
    captains: [],
    vessel: { ship: [0, 0, 0] },
    aimingNow: false,
    view: { lay: null, captain: { name: 'Tithe Brig' } },
    display: () => model,
  };
  const sea = (deck: unknown) =>
    ({
      view: { helmView: false },
      aboard: { walking: false, managing: false, active: false, atWheel: false, where: {} },
      boarding: { words: deck },
      waterWords: null,
      fight,
      sighted: null,
    }) as unknown as Sea;
  const shown = { shot: { eye: [0, 0, 10], yaw: 0, pitch: 0.3, fov: 1 }, marks: [], bars: [], focus: [0, 0], note: '' };
  const state = { ...ROADS, landing: false, onSea: true, region: 'The sea', clock: 0, friendly: [], notices: [] };
  const show = (deck: unknown) =>
    showSeaHud(hud as unknown as Hud, sea(deck), shown as unknown as SeaFrame, state as unknown as SeaHudState);
  show(null);
  show({ place: 'Its deck', line: 'Fighting', hints: { title: '', hints: [] } });
  assert.deepEqual(readouts, [model, null]);
});

test("in a fight the hints are the fight's keys alone, as on foot, and the sea's word and the fight's messages are notices", () => {
  const said: Record<string, unknown[]> = { strip: [], notices: [] };
  const tasks: unknown[] = [];
  const hud = new Proxy(
    {},
    {
      get: (_target, key: string) => {
        if (key === 'tasks') return { show: (quest: unknown) => tasks.push(quest) };
        return key in said ? (value: unknown) => said[key]?.push(value) : () => undefined;
      },
    },
  );
  const view = { lay: null, captain: { name: 'Tithe Brig' }, others: [] };
  const messages = () => ['The Tithe Brig surrenders!'];
  const readout = () => ({ left: 2, men: 9, load: 'chain' as const });
  const fight = {
    messages,
    readout,
    captains: [],
    vessel: { ship: [0, 0, 0] },
    aimingNow: false,
    view,
    display: () => null,
  };
  const sea = {
    view: { helmView: false },
    aboard: { walking: false, managing: false, active: false, atWheel: false, where: {} },
    boarding: { words: null },
    waterWords: null,
    fight,
    sighted: null,
  } as unknown as Sea;
  const shown = { shot: { eye: [0, 0, 10], yaw: 0, pitch: 0.3, fov: 1 }, marks: [], bars: [], focus: [0, 0], note: '' };
  const notices = ['The Tithe Schooner joined the fight.'];
  const state = { ...ROADS, landing: false, onSea: true, region: 'The sea', clock: 0, friendly: [], notices };
  showSeaHud(hud as unknown as Hud, sea, shown as unknown as SeaFrame, state as unknown as SeaHudState);
  assert.deepEqual(said['strip'], [stripOf('fight')]);
  assert.deepEqual(said['notices'], [['The Tithe Schooner joined the fight.', 'The Tithe Brig surrenders!']]);
  // The tracker holds the fight's task: the ships left, their men and the shot loaded.
  assert.deepEqual(tasks, [seaFightQuest('Sea fight', { left: 2, men: 9, load: 'chain' })]);
});

test("on land the sea's own pieces go: the ships' plates, the sight, the readout, Manage's panel and the wheel", () => {
  const said: Record<string, unknown[]> = {};
  const hud = new Proxy(
    {},
    {
      get: (_target, key) =>
        key === 'tasks'
          ? { show: (...args: unknown[]) => void (said['tasks'] = args) }
          : (...args: unknown[]) => void (said[String(key)] = args),
    },
  );
  hideSeaHud(hud as unknown as Hud);
  assert.equal(said['tasks'], undefined, "the tracker is left to the land, which shows the roads' quest there");
  assert.deepEqual(said['shipBars']?.[0], [], "no ship's plate stands over the land");
  assert.deepEqual(said['seaPlayers']?.[0], [], "no other player's ship's mark either");
  assert.equal(said['seaFight']?.[0], null);
  assert.equal(said['shipPanel']?.[0], null);
  assert.equal(said['wheelOffer']?.[0], null);
  assert.equal(said['sight']?.[0], false, 'no sight on land');
});

test('a travel the room ends at once, as a fight met does, lifts its veil the next frame and leaves it alone after', () => {
  const veils: unknown[] = [];
  const hud = new Proxy(
    {},
    {
      get: (_target, key) =>
        key === 'tasks'
          ? { show: () => undefined }
          : key === 'veil'
            ? (text: unknown) => veils.push(text)
            : () => undefined,
    },
  );
  const sea = (travelling: unknown) =>
    ({
      view: { helmView: false },
      aboard: { walking: false, managing: false, active: false, atWheel: false, where: {} },
      boarding: { words: null },
      fight: null,
      sighted: null,
      travelling,
      passage: { sailing: false, speed: 0 },
    }) as unknown as Sea;
  const shown = { shot: { eye: [0, 0, 10], yaw: 0, pitch: 0.3, fov: 1 }, marks: [], bars: [], focus: [0, 0], note: '' };
  const state = { ...ROADS, landing: false, onSea: true, region: 'The sea', clock: 0, friendly: [], notices: [] };
  for (const travelling of [{ fade: { veil: 'Sailing for The Elmwater' } }, null, null])
    showSeaHud(hud as unknown as Hud, sea(travelling), shown as unknown as SeaFrame, state as unknown as SeaHudState);
  assert.deepEqual(veils, ['Sailing for The Elmwater', null]);
});

test("the compass gives the ship's way in knots: a voyage's as it sails, none at rest, a fight's on the fight's clock", () => {
  const knots: unknown[] = [];
  const hud = new Proxy(
    {},
    {
      get: (_target, key) =>
        key === 'tasks'
          ? { show: () => undefined }
          : key === 'compass'
            ? (view: { knots?: number } | null) => knots.push(view?.knots)
            : () => undefined,
    },
  );
  const fight = { messages: () => [], readout: () => ({ left: 1, men: 4, load: 'round' }), captains: [] };
  let fightClock = 0;
  const fightView = {
    lay: null,
    get clock() {
      return fightClock;
    },
  };
  const sea = (sailing: boolean, fighting: boolean) =>
    ({
      view: { helmView: false },
      aboard: { walking: false, managing: false, active: false, atWheel: false, where: {} },
      boarding: { words: null },
      waterWords: null,
      fight: fighting
        ? { ...fight, vessel: { ship: [0, 0, 0] }, aimingNow: false, view: fightView, display: () => null }
        : null,
      sighted: null,
      passage: { sailing, speed: 9 },
    }) as unknown as Sea;
  const frame = (x: number) => ({
    shot: { eye: [0, 0, 10], yaw: 0, pitch: 0.3, fov: 1 },
    marks: [],
    bars: [],
    focus: [x, 0],
  });
  const state = (clock: number) => ({
    ...ROADS,
    landing: false,
    onSea: true,
    region: 'The sea',
    clock,
    friendly: [],
    notices: [],
  });
  const show = (here: Sea, x: number, clock: number) =>
    showSeaHud(hud as unknown as Hud, here, frame(x) as unknown as SeaFrame, state(clock) as unknown as SeaHudState);
  show(sea(true, false), 0, 0);
  show(sea(false, false), 0, 0);
  const fighting = sea(true, true);
  // A 240 Hz display, the fight's steps reaching it three at a time: 0.3 m in 0.05 s of the fight, 6 m/s, every 12th.
  let x = 0;
  for (let frame = 0; frame <= 720; frame += 1) {
    if (frame % 12 === 0) [fightClock, x] = [fightClock + 0.05, x + 0.3];
    show(fighting, x, frame / 240);
  }
  assert.deepEqual(
    [knots[0], knots[1], knots.at(-1)],
    [17, 0, 12],
    '9 m/s on the voyage, then 6 m/s measured in the fight, however its steps bunch',
  );
});

test('a friendly ship the room keeps at sea keeps its friendly mark on the compass', () => {
  const friendlies = [{ traffic: 2_605, x: 300, y: -40, heading: 0, hull: 1 }];
  assert.deepEqual(seaShipMarks(null, { others: [], hostiles: [], friendlies }), [
    { x: 300, y: -40, kind: 'friendly', dark: false },
  ]);
});

test('by night the compass marks a ship only as far as the player can see her: a dark one only close', () => {
  const night = (rangeM: number, lit: boolean) => Math.min(rangeM, lit ? 650 : 220);
  const marks = [
    { x: 600, y: 0, kind: 'friendly' as const },
    { x: 700, y: 0, kind: 'ship' as const },
    { x: 200, y: 0, kind: 'hostile' as const, dark: true },
    { x: 0, y: 300, kind: 'hostile' as const, dark: true },
  ];
  assert.deepEqual(
    shipsMarked(marks, [0, 0], night).map((mark) => mark.x),
    [600, 200],
  );
  assert.equal(shipsMarked(marks, [0, 0], (rangeM) => rangeM).length, 4, 'by day each within its range');
});

test("other players' ships wear their marks out of a fight, and none while the view is down at the helm, where the map covers it", () => {
  const shownPlayers: unknown[] = [];
  const hud = new Proxy(
    {},
    {
      get: (_target, key) =>
        key === 'tasks'
          ? { show: () => undefined }
          : key === 'seaPlayers'
            ? (players: unknown) => shownPlayers.push(players)
            : () => undefined,
    },
  );
  const sea = (helmView: boolean) =>
    ({
      view: { helmView },
      aboard: { walking: false, managing: false, active: false, atWheel: false, where: {} },
      boarding: { words: null },
      waterWords: null,
      fight: null,
      sighted: null,
      passage: { sailing: false, speed: 0 },
    }) as unknown as Sea;
  const players = [{ id: 2 }];
  const shown = { shot: { eye: [0, 0, 10], yaw: 0, pitch: 0.3, fov: 1 }, marks: [], bars: [], players, focus: [0, 0] };
  const state = { ...ROADS, landing: false, onSea: true, region: 'The sea', clock: 0, friendly: [], notices: [] };
  for (const helmView of [false, true])
    showSeaHud(hud as unknown as Hud, sea(helmView), shown as unknown as SeaFrame, state as unknown as SeaHudState);
  assert.deepEqual(shownPlayers, [players, []]);
});

test("in the Harbourmaster's hulk's fight the tracker keeps the quest; in any other fight, the fight's own task", () => {
  const shownTasks: unknown[] = [];
  const hud = new Proxy(
    {},
    { get: (_target, key) => (key === 'tasks' ? { show: (task: unknown) => shownTasks.push(task) } : () => undefined) },
  );
  const fight = {
    messages: () => [],
    readout: () => ({ left: 1, men: 0, load: 'round' as const }),
    captains: [],
    vessel: { ship: [0, 0, 0] },
    aimingNow: false,
    view: { lay: null, captain: { name: 'Tithe Sloop' } },
    display: () => null,
  };
  const sea = (hulk: boolean) =>
    ({
      view: { helmView: false },
      aboard: { walking: false, managing: false, active: false, atWheel: false, where: {} },
      boarding: { words: null },
      waterWords: null,
      fight,
      sighted: { others: [], hostiles: [], hulk },
    }) as unknown as Sea;
  const lesson = { title: 'A House of Your Own', task: 'Learn the helm', steps: [] };
  const roads = { ...ROADS, quests: { ...ROADS.quests, tracked: lesson } };
  const shown = { shot: { eye: [0, 0, 10], yaw: 0, pitch: 0.3, fov: 1 }, marks: [], bars: [], focus: [0, 0], note: '' };
  const state = { ...roads, landing: false, onSea: true, region: 'The sea', clock: 0, friendly: [], notices: [] };
  for (const hulk of [true, false])
    showSeaHud(hud as unknown as Hud, sea(hulk), shown as unknown as SeaFrame, state as unknown as SeaHudState);
  assert.equal(shownTasks[0], lesson, 'the lesson in the hulk’s fight');
  assert.deepEqual(
    shownTasks[1],
    seaFightQuest('Sea fight', { left: 1, men: 0, load: 'round' }),
    'a Tithe ship met meanwhile shows its own task',
  );
});

test('the open sea is asked of the water where the ship lies now, though home waters end inside the square it was found in', () => {
  // Home waters end 7.5 km north of the line y = 0: one kilometre's square holds both sides of their edge.
  const waterAt = (point: Point2): WaterNamed => ({
    island: 'continent-1',
    name: 'The Lantern Sea',
    holder: point[1] > -7_500 ? 'home' : 'grey-tithe',
    levels: [1, 4],
  });
  const sea = { waterAt, passage: { locked: { at: () => false } } } as unknown as Sea;
  assert.deepEqual(openSeaOf(sea, [500, -7_400]), [500, -8_400], 'in home waters: the open sea ahead');
  assert.equal(openSeaOf(sea, [500, -7_600]), null, 'sailed out in the same square: nothing to point at');
  assert.deepEqual(openSeaOf(sea, [500, -7_400]), [500, -8_400], 'back in: the way out again');
  const fresh = { waterAt, passage: { locked: { at: () => false } } } as unknown as Sea;
  assert.equal(openSeaOf(fresh, [500, -7_600]), null);
  assert.ok(openSeaOf(fresh, [500, -7_450]), 'found out first, then in home waters in the same square');
});

test('the word that the strike is near stands beside the voyage’s own, at anchor as under way', () => {
  const notes: unknown[] = [];
  const hud = new Proxy(
    {},
    {
      get: (_target, key) =>
        key === 'tasks'
          ? { show: () => undefined }
          : key === 'note'
            ? (text: unknown) => notes.push(text)
            : () => undefined,
    },
  );
  const strike = { at: [0, -5_000], state: 'waiting', fleet: 0, flagship: 1, turnMinutes: 60 };
  const sea = {
    view: { helmView: false },
    aboard: { walking: false, managing: false, active: false, atWheel: false, where: {} },
    boarding: { words: null },
    waterWords: null,
    fight: null,
    passage: { sailing: false, speed: 0 },
    sighted: { strike, event: null, flotsam: [], hostiles: [], others: [], friendlies: [] },
  } as unknown as Sea;
  const shown = {
    shot: { eye: [0, 0, 10], yaw: 0, pitch: 0.3, fov: 1 },
    marks: [],
    bars: [],
    focus: [0, 0],
    note: 'At anchor',
  };
  const state = { ...ROADS, landing: false, onSea: true, region: 'The sea', clock: 0, friendly: [], notices: [] };
  showSeaHud(hud as unknown as Hud, sea, shown as unknown as SeaFrame, state as unknown as SeaHudState);
  assert.deepEqual(notes, ['At anchor · The Tithe’s flagship is near · 5.0 km']);
});
