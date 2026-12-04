import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SongPlayer } from './game/audio/music/songPlayer.ts';
import { warmNote } from './game/audio/music/synth.ts';
import { notesOf, valeMusic } from './game/audio/music/vale.ts';
import { type Instrument, VOICES } from './game/audio/music/voices.ts';
import { soundAway } from './thread/audioAway.ts';
import type { AudioOp } from './thread/audioOps.ts';

test("the synthesiser's music plays through the worker's audio stand-ins, made ahead and then played", async () => {
  const sent: AudioOp[] = [];
  soundAway((ops) => sent.push(...ops));
  const audio = new AudioContext();
  const song = valeMusic().scrivener.phases[0];
  assert.ok(song, 'the Scrivener has a first phase');
  for (const { name, hz } of notesOf([song])) if (name) warmNote(audio, VOICES[name as Instrument], hz);
  let now = 0;
  const player = new SongPlayer(audio, audio.createGain(), { timed: false, clock: () => now });
  player.play(song, 0);
  for (now = 0; now < 8; now += 0.1) player.pump(now);
  await new Promise((done) => setTimeout(done, 0));
  const made = new Set(sent.flatMap((sentOp) => (sentOp[0] === 'make' ? [sentOp[2]] : [])));
  const waves = sent.filter((sentOp) => sentOp[0] === 'call' && sentOp[2] === 'setPeriodicWave').length;
  assert.ok(made.has('createOscillator') && waves > 0, `the notes reached the page: ${[...made].join(', ')}`);
});
