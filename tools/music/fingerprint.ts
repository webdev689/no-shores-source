// What the Drowned Vale's measured figures were measured on: every Vale song's tracks, kit, level, press and notes,
// and every instrument of the synthesiser's own, hashed (FNV-1a) into one number. A change to any of them changes it,
// so figures measured before the change no longer pass for the music as it is.

import { VOICES } from '../../client/src/game/audio/music/voices.ts';
import { valeMusic } from '../../client/src/game/audio/music/vale.ts';
import { MUSIC_GAIN } from '../../client/src/game/audio/music/songPlayer.ts';
import type { Song } from '../../client/src/game/audio/music/score.ts';

/** A song as plain data: its maps as lists. */
const plain = (song: Song) => ({
  ...song,
  kit: { ...song.kit, drums: [...song.kit.drums], synths: [...(song.kit.synths ?? [])] },
});

/** The fingerprint of the Vale's music as it stands. */
export function fingerprint(): string {
  const music = valeMusic();
  const songs = [
    ...Object.values(music.fights).flatMap((fight) => [fight.song, fight.cadence, fight.victory, fight.defeat]),
    ...music.calm,
    ...[music.scrivener, music.steward].flatMap((boss) => [...boss.phases, boss.last, boss.wake, boss.fallen]),
  ];
  const text = JSON.stringify({ voices: VOICES, gain: MUSIC_GAIN, songs: songs.map(plain) });
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193) >>> 0;
  return hash.toString(16).padStart(8, '0');
}
