// The story's music, frame by frame: each beat says what its moment asks of the game's music director (a song of the
// story's own in a mood's layers, a silence, or the fight it plays heard as the game hears any), and the story hands
// that to the director, which plays it on its bar lines as it plays the game's.
import type { Boss, HeardFoe, Hearing, Mood } from '../audio/music/directorLaw.ts';
import type { StorySong } from '../audio/music/storyScore.ts';

/** The story heard as a place with nothing in it: the music is the story's word alone. */
const STILL: Hearing = {
  place: { kind: 'sea' },
  dead: false,
  health: 1,
  struck: false,
  kills: 0,
  foes: [],
  sea: null,
  sky: null,
};

/** The story's `song` in the layers of `mood`. */
export const sung = (song: StorySong, mood: Mood): Hearing => ({ ...STILL, story: { kind: 'song', song, mood } });

/** Silence: cut at once (the crash, and the black after it), or what was playing let ring out; under a reel, which
 *  plays its own score (`reel`). */
export const hushed = (cut = false, reel = false): Hearing => ({
  ...STILL,
  story: reel ? { kind: 'silence', cut, reel } : { kind: 'silence', cut },
});

/** A fight the story plays, heard as the game hears one; on foot at sea playing `score`'s first part, at no less than
 *  `least`. With no hearing yet, nothing in it but the mood. */
export const fought = (hearing: Hearing | null, score: Boss | null, least: Mood): Hearing => ({
  ...(hearing ?? STILL),
  story: { kind: 'fight', score, least },
});

/** The wreck's fight as the music hears it from the foot's `heard`: no foe of `thule`'s rank or over but him, once he
 *  is `heard`; the player dead only once the fight is `beaten`, so his score's end plays then. A death before him is
 *  not heard: the player rises at the last checkpoint in seconds, and the Boarding plays on. */
export function heardOnWreck(
  heard: Hearing,
  thule: HeardFoe,
  { thuleHeard, beaten }: { readonly thuleHeard: boolean; readonly beaten: boolean },
): Hearing {
  const foes = heard.foes.filter((foe) => foe.rank < thule.rank);
  return { ...heard, dead: beaten, foes: thuleHeard ? [...foes, thule] : foes };
}
