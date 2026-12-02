// A dungeon's ambiences, as Skyrim's ruins sound: one for each style, its own air low under everything and its own
// room, the rock, the water and the dead placed round the listener. Three drives move them as the listener goes:
// `deep`, from the top storey (0.2) to five down (1), brings the drone, the wind from below and the far voices up;
// `dread`, in a room of dread, its whispers, moans and bones; `lit`, a torch burning near, its fire. Underground no
// hour or weather reaches. Data only: ambience.ts plays them as it plays the world's.

import { space, rock } from './breachScapes.ts';
import type { DungeonKey } from './law.ts';
import { type BedLayer, type Scape, type Voice, bed } from './scapes.ts';

/** The drone and the wind from below, rising the deeper the storey; a torch's fire where one burns near. */
const UNDER: readonly BedLayer[] = [
  bed('breach.drone', 0.55, { breath: 0.5, drive: 'deep' }),
  bed('breach.void', 0.35, { breath: 0.45, drive: 'deep' }),
  bed('dungeon.torch', 0.3, { breath: 0.15, drive: 'lit' }),
];

/** The rock and the water: a drop falling near, stones trickling, rubble and the rock groaning far off. */
const DRIP = (perMinute: number) => rock('amb.breach.drip', perMinute, [2, 14], [-1.6, 5], [0.15, 0.4], { near: 2 });
const STONES = (perMinute: number) => rock('amb.breach.stones', perMinute, [6, 30], [-1, 6]);
const DUST = (perMinute: number) => rock('amb.dungeon.dust', perMinute, [3, 12], [2, 5], [0.15, 0.35], { near: 3 });
const RUBBLE = (perMinute: number) =>
  rock('amb.dungeon.rubble', perMinute, [20, 60], [-4, 6], [0.3, 0.55], { near: 10, drive: 'deep' });
const GROAN = (perMinute: number) =>
  rock('amb.breach.groan', perMinute, [20, 60], [-14, -3], [0.4, 0.7], {
    near: 12,
    pitch: [0.85, 1.05],
    drive: 'deep',
  });
/** What was made: timbers settling, a chain stirring, metal far off, a heavy door shutting down the halls. */
const CREAK = (perMinute: number) => rock('amb.breach.creak', perMinute, [4, 22], [-0.5, 4]);
const CHAIN = (perMinute: number) => rock('amb.breach.chain', perMinute, [6, 25], [0, 6]);
const METAL = (perMinute: number) => rock('amb.dungeon.metal', perMinute, [25, 70], [-2, 4], [0.25, 0.5], { near: 12 });
const DOOR = (perMinute: number) =>
  rock('amb.dungeon.door', perMinute, [35, 90], [-3, 3], [0.3, 0.55], { near: 20, pitch: [0.92, 1.04] });
/** What lives or walks there: rats in the dark, steps of no one seen, and in a room of dread or deep down the dead. */
const RATS = (perMinute: number) => rock('amb.dungeon.rats', perMinute, [4, 20], [-1.7, 0], [0.2, 0.45], { near: 3 });
const STEPS = (perMinute: number) =>
  rock('amb.dungeon.steps', perMinute, [25, 60], [-8, 8], [0.2, 0.4], { near: 15, drive: 'deep' });
const MOAN = (perMinute: number) =>
  rock('amb.dungeon.moan', perMinute, [25, 70], [-10, 4], [0.25, 0.5], {
    near: 15,
    pitch: [0.88, 1.05],
    drive: 'deep',
  });
const WHISPER = (perMinute: number) =>
  rock('amb.breach.whisper', perMinute, [10, 35], [-1, 3], [0.2, 0.4], {
    near: 8,
    pitch: [0.95, 1.05],
    drive: 'dread',
  });
const BONES = (perMinute: number) =>
  rock('amb.dungeon.bones', perMinute, [4, 18], [-1.7, -1], [0.25, 0.5], { near: 3, drive: 'dread' });
const DREAD_MOAN = (perMinute: number) =>
  rock('amb.dungeon.moan', perMinute, [12, 35], [-3, 3], [0.3, 0.55], { near: 10, drive: 'dread' });

/** A story mission's dig (`dungeonHeard.ts`), laid only there (its own ambiences, `.dig`): the wind round the mouth's
 *  split stone dying out going in; water running deeper down; the hum from the pit, standing at it and low under
 *  everything near it; the props' timbers creaking; the picks of the next post's diggers, iron on rock, heard from
 *  their room ahead until a fight begins or the listener comes in; and ice cracking and ringing in the cold by the
 *  dig. */
const DIG_BEDS: readonly BedLayer[] = [
  bed('breach.hollow', 0.8, { breath: 0.45, gust: 0.5, drive: 'mouth' }),
  bed('dungeon.stream', 0.35, { breath: 0.3, drive: ['tithe', 'deep'] }),
  bed('spire.hum', 1.1, { breath: 0.5, at: 'pit', drive: 'hum' }),
  bed('breach.drone', 0.45, { breath: 0.4, drive: 'hum' }),
];
const DIG_VOICES: readonly Voice[] = [
  rock('amb.breach.creak', 2.2, [3, 16], [1.5, 4], [0.3, 0.55], { drive: 'tithe', pitch: [0.8, 1.0] }),
  {
    ...rock('amb.social.anvil', 9, [0, 3], [-0.6, 0.4], [0.35, 0.6], { near: 6, pitch: [0.62, 0.78], drive: 'picks' }),
    at: 'picks',
  },
  { ...rock('amb.dungeon.metal', 2, [0, 4], [-0.5, 1], [0.25, 0.45], { near: 8, drive: 'picks' }), at: 'picks' },
  rock('amb.ice.ping', 2.5, [2, 10], [0, 3], [0.15, 0.35], { near: 3, drive: 'hum' }),
  rock('amb.ice.crack', 0.8, [4, 18], [-1, 3], [0.2, 0.4], { near: 6, pitch: [0.85, 1], drive: 'hum' }),
];
/** A style's ambience with the dig's beds and voices over it, its level and its room its style's: every dig bed is
 *  driven, so none counts toward it. */
const withDig = (scape: Scape): Scape => ({
  ...scape,
  beds: [...scape.beds, ...DIG_BEDS],
  voices: [...scape.voices, ...DIG_VOICES],
});

/** Every style's voices of dread, heard only in a room of dread. */
const DREAD: readonly Voice[] = [WHISPER(1.2), BONES(0.8), DREAD_MOAN(0.3)];

const CAVERNS = space(
  'The caverns: the cave air, water running out of sight',
  { seconds: 2.6, corner: 2500, echoes: [0.15, 0.28], send: 0.2 },
  [bed('breach.cave', 1, { breath: 0.3 }), bed('dungeon.stream', 0.5, { breath: 0.3 }), ...UNDER],
  [DRIP(5), STONES(1.2), RUBBLE(0.5), RATS(0.5), GROAN(0.4), STEPS(0.2), MOAN(0.2), ...DREAD],
);
const MINES = space(
  'The mines: close rock, its timbers settling',
  { seconds: 1.3, corner: 3200, echoes: [0.06, 0.12], send: 0.12 },
  [bed('dungeon.mine', 1, { breath: 0.35 }), bed('breach.cave', 0.3, { breath: 0.3 }), ...UNDER],
  [CREAK(1.8), DUST(1.2), DRIP(2), STONES(1), RUBBLE(0.6), METAL(0.4), RATS(0.6), GROAN(0.4), ...DREAD],
);
/** A derelict's hold: close timber working in the swell, the hull creaking and groaning round the listener, the sea
 *  slapping its planks outside and water slopping in its flooded bilge below; rats in its dark. */
const HOLD = space(
  "The hold: a wreck's timbers working in the swell, water slopping below",
  { seconds: 1.1, corner: 3400, echoes: [0.05, 0.1], send: 0.1 },
  [bed('deck.timbers', 0.8, { breath: 0.4 }), bed('breach.pool', 0.45, { breath: 0.35 }), ...UNDER],
  [
    rock('amb.sea.hull.creak', 3, [2, 14], [-1, 3], [0.3, 0.55], { pitch: [0.8, 1] }),
    rock('amb.sea.hull.slap', 2.4, [1.5, 6], [-1.8, -0.8], [0.25, 0.5], { near: 2 }),
    rock('amb.breach.groan', 0.8, [6, 24], [-3, 1], [0.35, 0.6], { near: 6, pitch: [0.6, 0.78], drive: 'deep' }),
    CREAK(2),
    DRIP(2.5),
    RATS(1.2),
    CHAIN(0.4),
    METAL(0.3),
    DOOR(0.25),
    STEPS(0.2),
    ...DREAD,
  ],
);

export const DUNGEON_SCAPES: Readonly<Record<DungeonKey, Scape>> = {
  'dungeon.crypt': space(
    'A crypt: still, hollow stone round the dead',
    { seconds: 2.4, corner: 2500, echoes: [0.13, 0.24], send: 0.18 },
    [bed('dungeon.crypt', 1, { breath: 0.3 }), bed('breach.cave', 0.3, { breath: 0.3 }), ...UNDER],
    [DRIP(2), DUST(1.2), STONES(0.6), CHAIN(0.4), DOOR(0.2), MOAN(0.4), STEPS(0.2), GROAN(0.2), ...DREAD],
  ),
  'dungeon.halls': space(
    "The halls: a great stone hall's air, a cold draught through it",
    { seconds: 3.2, corner: 2600, echoes: [0.18, 0.31], send: 0.22 },
    [bed('breach.hall', 0.9, { breath: 0.3 }), bed('breach.streets', 0.3, { breath: 0.4 }), ...UNDER],
    [DRIP(1.5), STONES(0.8), CHAIN(0.6), METAL(0.4), DOOR(0.35), RUBBLE(0.3), STEPS(0.3), GROAN(0.2), ...DREAD],
  ),
  'dungeon.cells': space(
    "The cells: damp stone, the gaol's low draught",
    { seconds: 1.5, corner: 3000, echoes: [0.08, 0.15], send: 0.14 },
    [bed('dungeon.cells', 1, { breath: 0.35 }), bed('breach.cave', 0.3, { breath: 0.3 }), ...UNDER],
    [DRIP(3), RATS(1.2), CHAIN(1), METAL(0.5), DOOR(0.4), STEPS(0.3), MOAN(0.3), GROAN(0.2), ...DREAD],
  ),
  'dungeon.sanctum': space(
    "The sanctum: an empty temple's air",
    { seconds: 4.2, corner: 2200, echoes: [], send: 0.24 },
    [bed('breach.chapel', 0.9, { breath: 0.3 }), bed('breach.cave', 0.25, { breath: 0.3 }), ...UNDER],
    [DRIP(1.2), DUST(1), STONES(0.6), DOOR(0.25), STEPS(0.25), MOAN(0.3), RUBBLE(0.25), GROAN(0.2), ...DREAD],
  ),
  'dungeon.caverns': CAVERNS,
  'dungeon.mines': MINES,
  'dungeon.hold': HOLD,
  'dungeon.caverns.dig': withDig(CAVERNS),
  'dungeon.mines.dig': withDig(MINES),
};
