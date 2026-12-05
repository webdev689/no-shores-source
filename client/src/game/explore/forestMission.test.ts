import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { startForestDoors } from '../../rules/forestRules.ts';
import { MISSIONS, inForest, missionRoom } from '../missions.ts';
import { thereOf } from '../postMoments.ts';
import type { NodeInfo } from '../worldData.ts';
import { missionBlock } from './forestMission.ts';

const built = new URL('../../../../target/wasm32-unknown-unknown/release/room_wasm.wasm', import.meta.url);
const doors = startForestDoors(new WebAssembly.Module(readFileSync(built)));
const UNDERBOUGH = { id: 'underbough', name: 'Underbough', continent: 'continent-1' } as NodeInfo;

test('each house’s second mission loads on its block of the forest, its fights’ and boss’s places shown as its run’s', () => {
  const houses = MISSIONS.filter((mission) => inForest(mission.id));
  assert.deepEqual(
    houses.map((mission) => mission.id),
    ['stormcallers-2', 'lamplighters-2', 'veiled-2'],
  );
  for (const mission of houses) {
    const room = `${missionRoom(mission)}--run-k3j4h5g6`;
    const block = missionBlock(doors, mission, room, UNDERBOUGH);
    assert.ok(block, `${mission.id} is laid`);
    const { run, tract, heights } = block;
    assert.deepEqual([run.mission, run.room, run.zone.id, run.land.id], [mission.id, room, 'underbough', room]);
    assert.equal(tract.stop.kind, 'stand', 'one kind of block for every house');
    assert.ok(heights.length > 5 && tract.placements.length > 500, 'its ground and its trees, drawn as a block’s');
    const names = [...mission.fights.map((fight) => fight.place), mission.boss.place];
    assert.deepEqual(
      run.land.places?.map((place) => place.name),
      names,
      'its places in the way’s order',
    );
    const boss = run.land.places?.at(-1);
    const there = thereOf({ layout: null, places: run.land.places }, mission.boss.place);
    assert.ok(boss && there?.([boss.at[0], boss.at[1], 0]), 'the boss’s moments know his place');
  }
  const under = MISSIONS.find((mission) => mission.id === 'stormcallers-1');
  assert.ok(under && missionBlock(doors, under, 'run', UNDERBOUGH) === null, 'none under ground');
  const [first, ...others] = houses.map((mission) => doors.mission(mission.id)?.places.map((place) => place.at));
  for (const other of others) assert.deepEqual(other, first, 'the one place, laid once, every house’s');
});
