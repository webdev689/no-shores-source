// What is heard under each of a reel's plates, by its picture: beds held under the whole plate and calls over them,
// each placed left or right. Every sound is a Freesound recording the owner picked for the world, the sea or the
// story (content/audio/freesound.json), or one made by the game's own synthesis (madeSounds.ts) where none was
// picked. A bed may grow over its plate or fall away (the changed ruin's wind giving way to a hush and a hum).

import type { Made } from './madeSounds.ts';

/** A picked recording, by its cue, or a sound the game makes. */
export type ScapeSound = { readonly cue: string } | { readonly made: Made };

/** How a voice's level moves across its plate: held, rising in from a quarter of the way, or falling away. */
export type ScapeShape = 'held' | 'grows' | 'fades';

export interface ScapeBed {
  readonly kind: 'bed';
  readonly sound: ScapeSound;
  /** Its level, 1 a bed at the beds' share (`SCAPE_BED_SHARE`), and where it stands, -1 left to 1 right. */
  readonly gain: number;
  readonly pan: number;
  readonly shape?: ScapeShape;
}

export interface ScapeCall {
  readonly kind: 'call';
  readonly sound: ScapeSound;
  readonly gain: number;
  /** Where each call may sound, from and to, -1 left to 1 right: drawn anew for each. */
  readonly pan: readonly [number, number];
  /** Its gaps, seconds, drawn between the two; or the moments it sounds once each, as shares of its plate. */
  readonly every?: readonly [number, number];
  readonly at?: readonly number[];
  readonly shape?: ScapeShape;
}

export type ScapeVoice = ScapeBed | ScapeCall;

const cue = (id: string): ScapeSound => ({ cue: id });
const made = (sound: Made): ScapeSound => ({ made: sound });
const bed = (sound: ScapeSound, gain: number, pan: number, shape?: ScapeShape): ScapeBed => ({
  kind: 'bed',
  sound,
  gain,
  pan,
  ...(shape && { shape }),
});
const calls = (
  sound: ScapeSound,
  gain: number,
  pan: readonly [number, number],
  when: { every: readonly [number, number] } | { at: readonly number[] },
  shape?: ScapeShape,
): ScapeCall => ({ kind: 'call', sound, gain, pan, ...when, ...(shape && { shape }) });

/** Each picture's sounds. */
export const REEL_SCAPES: Readonly<Record<string, readonly ScapeVoice[]>> = {
  // The old chart on a dark table: a room's quiet, the candle near on the left, paper moved now and then, the
  // room's old timbers settling far off on the right.
  expanse: [
    bed(made('room'), 1, 0),
    bed(made('candle'), 0.7, -0.35),
    calls(made('paper'), 0.8, [-0.4, 0.4], { every: [6, 11] }),
    calls(cue('amb.breach.creak'), 0.4, [0.5, 0.85], { every: [7, 12] }),
  ],
  // The harbour: water at the quay on the left, the rigging and its blocks on the right, gulls over it all, a bell,
  // the crowd's voices far off.
  coast: [
    bed(cue('amb.shore.lap'), 1, -0.35),
    bed(cue('amb.sea.rigging'), 0.6, 0.45),
    bed(cue('amb.social.crowd'), 0.45, 0.25),
    bed(cue('amb.sea.wind'), 0.35, 0),
    calls(cue('amb.sea.gull'), 0.9, [-0.85, 0.85], { every: [3.5, 8] }),
    calls(cue('amb.sea.block.knock'), 0.8, [0.2, 0.85], { every: [2.5, 6] }),
    calls(cue('amb.social.halyard'), 0.6, [0.35, 0.9], { every: [4, 8] }),
    calls(cue('amb.sea.rope.creak'), 0.6, [-0.7, 0], { every: [5, 10] }),
    calls(cue('amb.social.bell'), 0.7, [-0.7, -0.5], { at: [0.42] }),
  ],
  // The burning port over a ship's rail: its roar, timbers giving way in it, a bell far off, the sea below.
  burned: [
    bed(cue('story.fire'), 1, 0.1),
    bed(cue('amb.sea.swell'), 0.6, -0.45),
    bed(cue('amb.sea.wind'), 0.4, 0),
    calls(cue('sea.ship.break'), 0.8, [-0.6, 0.7], { every: [4.5, 8] }),
    calls(cue('amb.dungeon.rubble'), 0.7, [-0.5, 0.6], { every: [5, 9] }),
    calls(cue('amb.breach.bell.far'), 0.6, [0.6, 0.85], { every: [5, 9] }),
  ],
  // The changed ruin: a cold wind down the street, falling to a hush; under it a low hum grows, and the crystal rings
  // faintly; a crow, early, before the hush.
  changed: [
    bed(cue('amb.breach.streets'), 1, 0, 'fades'),
    bed(cue('amb.breach.drone'), 0.8, 0, 'grows'),
    bed(made('hum'), 0.7, 0, 'grows'),
    calls(cue('amb.breach.crystal'), 0.6, [-0.6, 0.6], { every: [4, 8] }, 'grows'),
    calls(cue('amb.woodland.crow'), 0.5, [0.45, 0.9], { at: [0.12] }),
  ],
  // Saltmere's chart under the lamp: the room, the lamp's flame on the right, a quill, the dividers set down.
  charts: [
    bed(made('room'), 1, 0),
    bed(made('candle'), 0.6, 0.4),
    calls(made('quill'), 0.8, [0.05, 0.35], { every: [4, 8] }),
    calls(made('dividers'), 0.8, [-0.35, -0.1], { at: [0.33, 0.68] }),
    calls(made('paper'), 0.6, [-0.4, 0.2], { every: [8, 12] }),
  ],
  // The Grey Tithe out of the fog: the fog's wind, the sea, hulls creaking all round, oars in their stroke, one bell,
  // and no voice.
  tithe: [
    bed(cue('amb.land.moan'), 0.6, 0),
    bed(cue('amb.sea.swell'), 0.8, -0.2),
    bed(cue('story.creak'), 0.6, 0.2),
    calls(cue('amb.sea.hull.creak'), 0.8, [-0.85, 0.85], { every: [2.5, 5] }),
    calls(made('oars'), 0.7, [0.25, 0.55], { every: [2.8, 3.2] }),
    calls(cue('amb.sea.hull.slap'), 0.6, [-0.6, 0.3], { every: [4, 8] }),
    calls(cue('amb.social.bell'), 0.6, [0.4, 0.6], { at: [0.5] }),
  ],
  // The ledger in a dark room: a quill scratching on, coins let fall, the candle.
  ledger: [
    bed(made('room'), 1, 0),
    bed(made('candle'), 0.7, -0.4),
    calls(made('quill'), 0.9, [0.1, 0.3], { every: [1.6, 3] }),
    calls(made('coins'), 0.7, [-0.25, 0.15], { at: [0.38, 0.72] }),
    calls(made('paper'), 0.5, [-0.3, 0.3], { every: [9, 12] }),
  ],
  // The two ports side by side: the desert's wind and a far call on the left, ice and a cold sea on the right.
  ports: [
    bed(cue('amb.desert.sand'), 0.6, -0.6),
    bed(cue('amb.tundra.snow'), 0.5, 0.6),
    bed(cue('amb.sea.swell'), 0.5, 0.55),
    calls(made('farCall'), 0.7, [-0.9, -0.55], { every: [5, 9] }),
    calls(cue('amb.sand.gust'), 0.6, [-0.9, -0.3], { every: [5, 9] }),
    calls(cue('amb.ice.crack'), 0.6, [0.45, 0.9], { every: [5, 9] }),
    calls(cue('amb.ice.ping'), 0.5, [0.35, 0.9], { every: [7, 11] }),
  ],
  // Thule's orders by a lamp in the dig: the mine's air and its low hum, water dripping, the lamp near on the left,
  // the paper unfolded and opened, dust falling now and then.
  orders: [
    bed(cue('amb.dungeon.mine'), 0.6, 0.3),
    bed(made('hum'), 0.5, -0.1, 'grows'),
    bed(made('candle'), 0.6, -0.45),
    calls(cue('amb.breach.drip'), 0.5, [0.3, 0.8], { every: [3, 6] }),
    calls(made('paper'), 0.8, [-0.1, 0.2], { at: [0.12, 0.26] }),
    calls(cue('amb.dungeon.dust'), 0.45, [-0.6, 0.6], { every: [5, 8] }),
  ],
  // Overlook from the water at night: the sea, the beacon's fire high and far, a ship's bell coming in.
  overlook: [
    bed(cue('amb.shore.surf'), 0.7, -0.3),
    bed(cue('amb.sea.swell'), 0.7, 0.2),
    bed(cue('story.fire'), 0.3, 0.35),
    bed(cue('amb.sea.wind'), 0.3, 0),
    calls(cue('amb.social.bell'), 0.6, [0.15, 0.55], { at: [0.4, 0.6] }),
    calls(cue('amb.sea.hull.creak'), 0.5, [-0.4, 0.4], { every: [5, 9] }),
  ],
};

/** Every recording a scape names, to fetch ahead. */
export function scapeCues(pictures: readonly string[]): string[] {
  const named = pictures.flatMap((picture) => REEL_SCAPES[picture] ?? []).map((voice) => voice.sound);
  return [...new Set(named.flatMap((sound) => ('cue' in sound ? [sound.cue] : [])))];
}
