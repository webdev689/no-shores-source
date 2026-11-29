// What the Drowned Vale's measured figures were measured on: every Vale song's tracks, kit, level, press and notes,
// every instrument of the synthesiser's own, and the code that builds and measures them (its comments left out),
// hashed (FNV-1a) into one number. A change to any of them changes it, so figures measured before the change no longer
// pass for the music as it is.

import { readFileSync } from 'node:fs';
import { VOICES } from '../../client/src/game/audio/music/voices.ts';
import { valeMusic } from '../../client/src/game/audio/music/vale.ts';
import { MUSIC_GAIN } from '../../client/src/game/audio/music/songPlayer.ts';
import type { Song } from '../../client/src/game/audio/music/score.ts';

/** The code the figures come from: the engine, the player, the drums, the bank's pitches, kit and levels, the moods'
 *  layers, the arranger's takes, and the render that measures them. */
const CODE = [
  '../../client/src/game/audio/music/synth.ts',
  '../../client/src/game/audio/music/songPlayer.ts',
  '../../client/src/game/audio/music/drumVoice.ts',
  '../../client/src/game/audio/music/fmBank.ts',
  '../../client/src/game/audio/music/directorLaw.ts',
  '../../client/src/game/audio/music/form.ts',
  './render.mjs',
];

/** A song as plain data: its maps as lists. */
const plain = (song: Song) => ({
  ...song,
  kit: { ...song.kit, drums: [...song.kit.drums], synths: [...(song.kit.synths ?? [])] },
});

/** A file's code without its comment lines, so rewording a comment needs no measuring again. */
const codeOf = (path: string): string =>
  readFileSync(new URL(path, import.meta.url), 'utf8')
    .split('\n')
    .filter((line) => !/^\s*(\/\/|\/\*\*|\*)/.test(line))
    .join('\n');

/** The fingerprint of the Vale's music as it stands. */
export function fingerprint(): string {
  const music = valeMusic();
  const songs = [
    ...Object.values(music.fights).flatMap((fight) => [fight.song, fight.cadence, fight.victory, fight.defeat]),
    ...music.calm,
    ...[music.scrivener, music.steward].flatMap((boss) => [
      ...boss.phases,
      boss.last,
      boss.wake,
      boss.fallen,
      boss.defeat,
    ]),
  ];
  const text = JSON.stringify({ voices: VOICES, gain: MUSIC_GAIN, songs: songs.map(plain), code: CODE.map(codeOf) });
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193) >>> 0;
  return hash.toString(16).padStart(8, '0');
}
