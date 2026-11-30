import assert from 'node:assert/strict';
import { test } from 'node:test';
import { WhistleSounds } from './whistleSounds.ts';

/** An audio context that counts the whistles played: one panner each. */
function counting(): { readonly played: () => number; readonly live: () => { audio: AudioContext; out: AudioNode } } {
  let panners = 0;
  const param = { value: 0, setValueAtTime: () => param, exponentialRampToValueAtTime: () => param };
  const node = { connect: (next: unknown) => next, disconnect: () => undefined };
  const audio = {
    currentTime: 0,
    createPanner: () => {
      panners++;
      return { ...node, positionX: { value: 0 }, positionY: { value: 0 }, positionZ: { value: 0 } };
    },
    createGain: () => ({ ...node, gain: param }),
    createOscillator: () => ({ ...node, frequency: param, start: () => 0, stop: () => 0, addEventListener: () => 0 }),
  } as unknown as AudioContext;
  return { played: () => panners, live: () => ({ audio, out: node as unknown as AudioNode }) };
}

test('a whistle is heard within 90 m of the ear, the player’s own and another’s as it begins, none farther', () => {
  const { played, live } = counting();
  const sounds = new WhistleSounds(live);
  const ear = [0, 0, 1.6] as const;
  sounds.frame([0, 0, 0], [], { ear, quiet: false });
  assert.equal(played(), 1, 'their own');
  const near = { id: 2, at: [60, 0, 0] as const };
  const far = { id: 3, at: [300, 0, 0] as const };
  sounds.frame(null, [near, far], { ear, quiet: false });
  assert.equal(played(), 2, 'one within earshot, none from 300 m');
  sounds.frame(null, [near, far], { ear, quiet: false });
  assert.equal(played(), 2, 'each heard once as it begins');
  sounds.frame([0, 0, 0], [], { ear, quiet: true });
  assert.equal(played(), 2, 'nothing while quiet');
});
