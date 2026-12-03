// The player's own Tempest orbs heard and thrust as the page looses them, with the room's word reaching the page a
// round trip late (`ownOrbs.ts`): the orb's cue at the raised hand and the hover's thrust on the tick the page
// foresees each leave, each orb heard once however the room's word on it comes.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { SPELLS } from '../network/artMessages.ts';
import { recorded } from '../soundSamples.ts';
import { TICK, swordsman } from './animaRoomForTests.ts';
import { thrustAge } from './ownOrbs.ts';
import { spellCues } from './worldCues.ts';
import { WorldSounds } from './worldSounds.ts';

const MODULE = new URL('../../../target/wasm32-unknown-unknown/release/room_wasm.wasm', import.meta.url);
const compiled = new WebAssembly.Module(
  await readFile(MODULE).catch(() => {
    throw new Error('room_wasm.wasm is not built: run `npm run wasm` first');
  }),
);

/** A page's sound faked to list each cue it plays. */
function fakeSound(played: string[]) {
  const param = () => ({ value: 0 });
  const place = () => ({ positionX: param(), positionY: param(), positionZ: param() });
  const listener = { ...place(), forwardX: param(), forwardY: param(), forwardZ: param(), upX: param(), upY: param() };
  const gain = () => ({
    gain: {
      setValueAtTime: () => undefined,
      linearRampToValueAtTime: () => undefined,
      setTargetAtTime: () => undefined,
    },
    connect: () => undefined,
    disconnect: () => undefined,
  });
  const audio = {
    listener: { ...listener, upZ: param() },
    currentTime: 10,
    createPanner: () => ({ ...place(), connect: () => undefined, disconnect: () => undefined }),
    createGain: gain,
  } as unknown as AudioContext;
  const play = (_audio: AudioContext, _out: AudioNode, id: string) => {
    played.push(id);
    return { stop: () => undefined, addEventListener: () => undefined } as unknown as AudioBufferSourceNode;
  };
  return { output: { audio, out: {} as AudioNode }, play };
}

/** A Tempest cast with the room's word 24 ticks late, heard and thrust tick by tick: the predicted tick each orb's cue
 *  was heard at, the thrust's age at each predicted tick, and the tick the room loosed each of its orbs at. */
function tempestHeard() {
  const { fighting, tick } = swordsman(compiled, 1, { foe: false });
  const played: string[] = [];
  const { output, play } = fakeSound(played);
  const sounds = new WorldSounds(() => output, play);
  const [orbCue] = spellCues(SPELLS.orb, recorded);
  const cues: number[] = [];
  const thrust = new Map<number, number | null>();
  const loosed = new Map<number, number>();
  fighting.cast({ spell: SPELLS.tempest, aim: null });
  for (let count = 0; count < 200; count += 1) {
    tick();
    const own = fighting.own;
    const feet = [own?.x ?? 0, own?.y ?? 0, own?.z ?? 0] as const;
    const before = played.length;
    sounds.frame({
      seconds: TICK,
      quiet: false,
      fight: fighting,
      events: [],
      shots: { fired: [], struck: [] },
      eye: [feet[0], feet[1] + 3, feet[2] + 2],
      yaw: 0,
      walker: { feet, walked: 0, drawn: false, mounted: false, look: 0, pulled: false },
      others: new Map(),
      foes: new Map(),
      ground: { blocks: [] },
      landed: [],
      boxesTaken: null,
    });
    const predicted = fighting.roomTick + fighting.ticksAhead;
    for (const id of played.slice(before)) if (id === orbCue) cues.push(predicted);
    thrust.set(predicted, thrustAge(fighting));
    for (const spell of fighting.spells.spells.values())
      if (spell.kind === SPELLS.orb && !loosed.has(spell.id)) loosed.set(spell.id, fighting.roomTick - spell.age);
  }
  return { cues, thrust, loosed: [...loosed.values()], heard: fighting.roomTick };
}

test('each own orb is heard once, within a tick of the room loosing it, and the thrust starts with it', () => {
  const { cues, thrust, loosed, heard } = tempestHeard();
  assert.ok(loosed.length >= 4, `the room loosed ${loosed.length}`);
  for (const loosedAt of loosed) {
    const near = cues.filter((cue) => cue >= loosedAt && cue <= loosedAt + 1);
    assert.equal(near.length, 1, `the orb the room loosed at ${loosedAt} heard at ${cues.join(', ')}`);
    // The thrust counts from the room's own loosing tick, from the tick it is heard.
    const when = near[0] ?? Number.NaN;
    assert.equal(thrust.get(when), when - loosedAt, `the thrust at ${when} for the orb loosed at ${loosedAt}`);
  }
  // Every cue heard by a tick the room has since spoken of is one of its orbs': none heard twice.
  assert.equal(cues.filter((cue) => cue <= heard).length, loosed.length, `cues ${cues.join(', ')}`);
});
