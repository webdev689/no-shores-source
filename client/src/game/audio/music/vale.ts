// The Drowned Vale's music, built once when it is first wanted: some 47,000 notes, about a tenth of a second, so no
// game that never nears the Breach builds it, and one that does builds it as the Breach's plan loads (`warmVale`),
// before the gate's fight can start.

import { PERCUSSION_CHANNEL, drumOf, noteToHz } from './fmBank.ts';
import type { Song } from './score.ts';
import { valeBosses } from './valeBosses.ts';
import { valeCalm } from './valeCalm.ts';
import { valeFights } from './valeScore.ts';

let built: ReturnType<typeof build> | null = null;
const build = () => ({ fights: valeFights(), calm: valeCalm(), ...valeBosses() });

/** The Drowned Vale's scores: its fights, its calm pieces and its two bosses'. */
export const valeMusic = (): ReturnType<typeof build> => (built ??= build());

/** Builds the Vale's scores away from the frame that asks for them first. */
export function warmVale(): void {
  if (!built) setTimeout(valeMusic, 0);
}

/** Whether the Vale's scores are built yet. */
export const valeBuilt = (): boolean => built !== null;

/** Every Vale song: its fights and their endings, its calm pieces, its bosses' phases, wakes, falls and ends. */
export function valeSongs(): Song[] {
  const music = valeMusic();
  return [
    ...Object.values(music.fights).flatMap((fight) => [fight.song, fight.cadence, fight.victory, fight.defeat]),
    ...music.calm,
    ...[music.scrivener, music.steward].flatMap((boss) => [...boss.phases, boss.last, boss.wake, boss.fallen]),
    music.scrivener.defeat,
    music.steward.defeat,
  ];
}

/** Each note of `songs` as its instrument plays it: the voice's name, its pitch, how long held, a drum's shape. */
export function* notesOf(songs: readonly Song[]) {
  for (const song of songs)
    for (const note of song.notes) {
      if (note.channel === PERCUSSION_CHANNEL) {
        const name = song.kit.synths?.get(note.note);
        const shape = { ...drumOf(note.note), ...song.kit.drums.get(note.note) };
        const drum = { attack: shape.attack, decay: shape.decay };
        yield { song, name, hz: shape.hz, held: drum.attack + drum.decay, drum };
      } else {
        const name = song.tracks.find((track) => track.channel === note.channel)?.synth;
        yield { song, name, hz: noteToHz(note.note), held: note.duration * song.secondsPerTick, drum: undefined };
      }
    }
}
