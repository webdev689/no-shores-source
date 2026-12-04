import { builtFile } from '../../../server/builtForTests.ts';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import type { Body } from '../rules/movementRules.ts';
import { startMovementRules } from '../rules/movementRules.ts';
import type { Cards } from '../player/cards.ts';
import { IDLE } from '../player/input.ts';
import type { Walker } from '../player/walker.ts';
import { SLOOP_DECK } from '../ships/deck.ts';
import { Aboard, CABIN_REACH_M, type HelmRoom } from './aboard.ts';
import { dwellingTrips } from './decor/dwellingTrips.ts';
import type { Playing } from './gameFrame.ts';
import { helmControls } from './helmControls.ts';
import type { Hud } from './hud.ts';
import type { Sea } from './sea.ts';
import type { SeaFrame } from './seaFrame.ts';
import { type SeaHudState, showSeaHud } from './seaHud.ts';

Object.assign(globalThis, { document: { exitPointerLock: () => undefined } });
const built = (name: string) =>
  readFile(builtFile(new URL(`../../../target/wasm32-unknown-unknown/release/${name}`, import.meta.url)));
const rules = await startMovementRules(await built('movement_wasm.wasm'));

/** The player come up from the cabin onto the Sloop's real walk, the room's word taken, the view all the way down. */
function atTheDoors() {
  const room: HelmRoom & { onDeck: { acknowledged: number; body: Body } | null } = {
    onDeck: null,
    words: 0,
    walk: () => undefined,
    leaveHelm: () => undefined,
    takeHelm: () => undefined,
    gearSent: null,
  };
  const walker = { player: { view: 'third' }, frame: () => undefined } as unknown as Walker;
  const aboard = new Aboard({ movement: rules, walker, forge: {} as Cards }, SLOOP_DECK);
  aboard.leaveHelm(room, true);
  room.onDeck = { acknowledged: 0, body: walker.player.body };
  for (let frame = 0; frame < 120; frame++) aboard.step(1 / 60, frame / 60, IDLE, false, room);
  const stepAway = (metres: number) => {
    const [x, y] = SLOOP_DECK.cabin;
    walker.player = { ...walker.player, body: { ...rules.standing(x, y + metres) } };
  };
  return { aboard, stepAway };
}

/** What the sea's HUD offers by the wheel, and what E does, for her `aboard` with a voyage `sailing` or not. */
function offered(aboard: Aboard, sailing: boolean) {
  let offer: string | null = 'unset';
  const hud = new Proxy(
    {},
    {
      get: (_target, key) =>
        key === 'tasks'
          ? { show: () => undefined }
          : key === 'wheelOffer'
            ? (said: string | null) => void (offer = said)
            : () => undefined,
    },
  );
  const sea = {
    view: { helmView: false },
    aboard,
    passage: { sailing },
    boarding: { words: null },
    waterWords: null,
    fight: null,
    sighted: null,
  } as unknown as Sea;
  const shown = { shot: { eye: [0, 0, 10], yaw: 0, pitch: 0.3, fov: 1 }, marks: [], bars: [], focus: [0, 0], note: '' };
  const roads = {
    quests: { guide: () => ({ at: null, notes: [] }), tracked: null },
    chart: { nodes: [], layouts: [] },
    past: true,
    build: () => null,
  };
  const state = { ...roads, landing: false, onSea: true, region: 'The sea', clock: 0, friendly: [], notices: [] };
  showSeaHud(hud as unknown as Hud, sea, shown as unknown as SeaFrame, state as unknown as SeaHudState);
  const into: string[] = [];
  dwellingTrips({
    travel: (happening) => void into.push(happening.kind),
    intoDwelling: () => Promise.resolve(),
    ontoPatrol: () => Promise.resolve(),
    ontoSea: () => Promise.resolve(),
  });
  const playing = { flow: { mode: 'sea' }, sea: { ...sea, takeHelm: () => into.push('helm') } } as unknown as Playing;
  const game = { mark: () => undefined, groundAt: () => null, passages: { map: () => null, mouths: () => [] } };
  helmControls(playing, { lock: () => undefined }, game).takeHelm();
  return { offer, into };
}

test("her cabin is offered and E opens it only at rest, within reach of its doors on her deck's real walk", () => {
  const { aboard, stepAway } = atTheDoors();
  assert.equal(aboard.atCabin, true, 'stood at the doors');
  assert.deepEqual(offered(aboard, false), { offer: 'Enter cabin', into: ['enter'] }, 'at rest');
  assert.deepEqual(offered(aboard, true), { offer: null, into: ['helm'] }, 'under way, neither');
  stepAway(CABIN_REACH_M + 0.1);
  assert.deepEqual(offered(aboard, false), { offer: null, into: ['helm'] }, 'beyond reach, neither');
});
