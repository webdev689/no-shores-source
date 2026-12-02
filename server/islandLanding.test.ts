import assert from 'node:assert/strict';
import { test } from 'node:test';
import { landOn } from './islandLanding.ts';

/** A room aboard a derelict's hold (or on an island) whose sea answers `landed` for every account. */
function landingWith(name: string, landed: number | null) {
  const [held, lands, gone]: [boolean[], string[], string[]] = [[], [], []];
  const landing = {
    name,
    ashore: new Set<number>(),
    room: {
      hold: (_player: number, hold: boolean) => held.push(hold) > 0,
      land: (account: string) => lands.push(account) > 0,
    },
    guard: <T>(call: () => T) => call(),
    letGo: (_player: number, _code: number, reason: string) => void gone.push(reason),
  };
  const seas = {
    getByName: () => ({
      landed: () => (landed === null ? Promise.reject(new Error('no answer')) : Promise.resolve(landed)),
    }),
  };
  return { landing, seas, held, lands, gone };
}

const ISLAND = { id: 2 ** 31, seed: '9', sea: 'sea' };

test("a derelict's hold plays an account the sea says lies by it, and lets go one it does not", async () => {
  const boarded = landingWith('sea-derelict-continent-4-0a1b2c3d', 3);
  await landOn(boarded.seas, ISLAND, 1, 'alongside', boarded.landing);
  assert.deepEqual([[...boarded.landing.ashore], boarded.held, boarded.lands], [[1], [false], ['alongside']]);
  const away = landingWith('sea-derelict-continent-4-0a1b2c3d', 0);
  await landOn(away.seas, ISLAND, 1, 'elsewhere', away.landing);
  assert.deepEqual(away.gone, ['your ship does not lie by this derelict']);
  const island = landingWith('isle-7-00000000000000ff', 0);
  await landOn(island.seas, { ...ISLAND, id: 7 }, 1, 'elsewhere', island.landing);
  assert.deepEqual(island.gone, ['your ship does not lie at this island']);
  const silent = landingWith('sea-derelict-continent-4-0a1b2c3d', null);
  await landOn(silent.seas, ISLAND, 1, 'alongside', silent.landing);
  assert.deepEqual(silent.gone, ['the sea did not answer'], 'a hold plays no one the sea has not answered for');
});
