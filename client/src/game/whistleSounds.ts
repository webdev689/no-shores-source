// The whistle for a horse, made from the page's own oscillators (the owner's "Made by the game"): two rising notes, a
// short one and a longer one with a little warble, heard where its player stands; the player hears their own as it
// begins, and every other player's within earshot as the room shows them whistling.

import { audioPoint } from '../listener.ts';

/** Where the sounds play: a page's audio context and the node they go into (null: none may sound yet). */
type Output = { readonly audio: AudioContext; readonly out: AudioNode } | null;
type Point = readonly [number, number, number];

/** A whistle is as loud as it is this close (metres), fading by distance beyond; none is heard farther than the
 *  most. */
const NEAR_M = 10;
const MOST_M = 90;
/** How loud a note is at its nearest. */
const PEAK = 0.14;
/** Each note: when it begins and how long it lasts (seconds), and the pitch it rises from and to (hertz). */
const NOTES = [
  { at: 0, seconds: 0.3, from: 1250, to: 1650 },
  { at: 0.4, seconds: 0.55, from: 1500, to: 2400 },
] as const;
/** The second note's warble: how fast, and how far either way as a share of its pitch. */
const WARBLE_HZ = 6;
const WARBLE_SHARE = 0.015;

/** Plays one whistle at `place` (world east, south, up as the listener's x, z, y), fading by distance as the world's
 *  sounds do. */
export function playWhistle({ audio, out }: NonNullable<Output>, place: Point): void {
  const begin = audio.currentTime;
  const panner = audio.createPanner();
  panner.panningModel = 'equalpower';
  panner.distanceModel = 'inverse';
  panner.refDistance = NEAR_M;
  panner.maxDistance = MOST_M;
  [panner.positionX.value, panner.positionY.value, panner.positionZ.value] = audioPoint(audio, place);
  panner.connect(out);
  NOTES.forEach((note, index) => {
    const [start, end] = [begin + note.at, begin + note.at + note.seconds];
    const gain = audio.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(PEAK, start + 0.03);
    gain.gain.setValueAtTime(PEAK, end - 0.06);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);
    const voice = audio.createOscillator();
    voice.frequency.setValueAtTime(note.from, start);
    voice.frequency.exponentialRampToValueAtTime(note.to, end - 0.04);
    if (index === NOTES.length - 1) {
      const warble = audio.createOscillator();
      const depth = audio.createGain();
      warble.frequency.setValueAtTime(WARBLE_HZ, start);
      depth.gain.setValueAtTime(note.to * WARBLE_SHARE, start);
      warble.connect(depth).connect(voice.frequency);
      warble.start(start);
      warble.stop(end);
      voice.addEventListener('ended', () => panner.disconnect());
    }
    voice.connect(gain).connect(panner);
    voice.start(start);
    voice.stop(end);
  });
}

/** The whistles heard: the player's own as it begins, and another player's as the room first shows them whistling. */
export class WhistleSounds {
  private readonly live: () => Output;
  /** The players the room showed whistling last frame. */
  private whistling = new Set<number>();

  constructor(live: () => Output) {
    this.live = live;
  }

  /** One frame heard at `ear`: `own` where the player's own whistle began this frame (null for none), and each other
   *  player the room shows whistling now with where they stand; none farther than `MOST_M`, and nothing while
   *  `quiet`. */
  frame(
    own: Point | null,
    others: readonly { readonly id: number; readonly at: Point }[],
    { ear, quiet }: { readonly ear: Point; readonly quiet: boolean },
  ): void {
    const output = quiet ? null : this.live();
    const now = new Set(others.map((other) => other.id));
    const heard = (spot: Point) => Math.hypot(spot[0] - ear[0], spot[1] - ear[1], spot[2] - ear[2]) <= MOST_M;
    if (output) {
      if (own && heard(own)) playWhistle(output, own);
      for (const other of others) if (!this.whistling.has(other.id) && heard(other.at)) playWhistle(output, other.at);
    }
    this.whistling = now;
  }
}
