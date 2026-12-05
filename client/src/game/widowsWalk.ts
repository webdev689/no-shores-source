// Widow's Walk at Grey Point Light as the page shows it (crates/room/src/widows_walk.rs), from the marks of the light's
// lamp and its warning fires. The door at the light's foot stands shut by day and
// open while the lamp burns or the Long Wait is fought, the lamp burning in the gallery; each fire stands as a
// woodpile, burning once lit, its kindling heard there; near the light, the mission's banner tells the fires lit of
// three and what comes, and slides in afresh as the Long Wait begins, is won or is lost.
import type { Banner, BannerBeat } from '../combat/banner.ts';
import type { HeardSound } from '../combat/worldSounds.ts';
import type { EventProp } from '../city/eventProps.ts';
import { LIGHT_DOOR } from '../city/doorModule.ts';
import type { Block } from '../rules/movementRules.ts';
import type { PlaceFrame } from './placeView.ts';

type Point = readonly [number, number, number];

/** A mark of the light: what it is (`WALK_MARK`), its number, where it is, its health 0 to 1 and its state. Used by
 *  Widow's Walk alone. */
export interface WalkMark {
  readonly kind: number;
  readonly id: number;
  readonly at: Point;
  readonly health: number;
  readonly state: number;
}

/** The marks the room gives it, the lamp's state (the mission's phase), a fire's state, and the fires that lose the
 *  night (widows_walk.rs `LAMP`, `WARNING_FIRE`, `Phase`, `COLD`, `LIT`, `FIRES_LOSE`). */
export const WALK_MARK = { lamp: 9, fire: 10 } as const;
export const WALK_PHASE = { dark: 0, burning: 1, waiting: 2, reeve: 3, won: 4, lost: 5 } as const;
export const FIRE = { cold: 1, lit: 2 } as const;
export const FIRES_LOSE = 3;
/** How near the light the mission's banner shows, metres: its fires stand 32 m out. */
export const NEAR_LIGHT_M = 45;
/** The lamp as drawn (`light-lamp`): its foot on the gallery's floor, under its mark by this much, and how high its
 *  light stands and how far it reaches, metres. */
const LAMP = { underM: 1.2, burns: [1.0, 40] as const } as const;
/** A warning fire burns this high over its woodpile's foot, its light reaching this far, metres. */
const FIRE_BURNS = [0.8, 12] as const;
/** The door's hinge from the light's middle, metres: its opening's north jamb where the room keeps the leaf's box
 *  (`LIGHT_DOOR`); shut, the leaf runs south across the opening, and open it swings out to the west along that jamb,
 *  standing out of the arch toward the way up to it, where it is seen open. */
const DOOR_HINGE = [LIGHT_DOOR.at[0] + LIGHT_DOOR.leafOut, LIGHT_DOOR.at[1] - LIGHT_DOOR.across / 2] as const;
const DOOR_SHUT = Math.PI / 2;
const DOOR_OPEN = Math.PI;
/** What is heard as a fire is lit. */
export const KINDLED_CUE = 'amb.dungeon.torch';

const PHASES_BURNING: readonly number[] = [WALK_PHASE.burning, WALK_PHASE.waiting, WALK_PHASE.reeve];

const burnt = (module: string, foot: Point, more: Partial<EventProp> = {}): EventProp => ({
  module,
  at: foot,
  turn: 0,
  scale: 1,
  rise: 1,
  lid: 0,
  glow: 1,
  ...more,
});

/** The lamp's mark among the event's, if the room is at the light. */
export function lampOf(marks: readonly WalkMark[]): WalkMark | null {
  return marks.find((mark) => mark.kind === WALK_MARK.lamp) ?? null;
}

/** The fires lit. */
export function litOf(marks: readonly WalkMark[]): number {
  return marks.filter((mark) => mark.kind === WALK_MARK.fire && mark.state === FIRE.lit).length;
}

/** The props of the light's mission: its door, its lamp while it burns, and each fire. */
export function walkProps(marks: readonly WalkMark[], floor: (x: number, y: number) => number): EventProp[] {
  const lamp = lampOf(marks);
  if (!lamp) return [];
  const burning = PHASES_BURNING.includes(lamp.state);
  const hinge = [lamp.at[0] + DOOR_HINGE[0], lamp.at[1] + DOOR_HINGE[1]] as const;
  const open = lamp.state !== WALK_PHASE.dark;
  const props = [
    burnt('light-door', [hinge[0], hinge[1], floor(hinge[0], hinge[1])], { turn: open ? DOOR_OPEN : DOOR_SHUT }),
  ];
  if (burning) {
    const foot: Point = [lamp.at[0], lamp.at[1], lamp.at[2] - LAMP.underM];
    props.push(burnt('light-lamp', foot, { burns: LAMP.burns }));
  }
  for (const mark of marks.filter((each) => each.kind === WALK_MARK.fire)) {
    const lit = mark.state === FIRE.lit;
    props.push(
      burnt('woodpile', mark.at, { turn: mark.id * 1.3, glow: lit ? 1 : 0, ...(lit ? { burns: FIRE_BURNS } : {}) }),
    );
  }
  return props;
}

/** The mission's banner, in its own short words: none while the lamp burns unclaimed or the light is dark. */
export function walkBanner(marks: readonly WalkMark[]): Banner | null {
  const lamp = lampOf(marks);
  if (
    !lamp ||
    !([WALK_PHASE.waiting, WALK_PHASE.reeve, WALK_PHASE.won, WALK_PHASE.lost] as number[]).includes(lamp.state)
  )
    return null;
  const lit = litOf(marks);
  // The fires lit fill it red, as a clock running out: a fuller bar is the night nearer lost.
  const bar = { share: Math.min(1, lit / FIRES_LOSE), label: `Fires lit ${lit} / ${FIRES_LOSE}`, danger: true };
  const shared = { title: 'The Long Wait', place: 'Grey Point Light', clock: '', heroic: null, bonus: null };
  if (lamp.state === WALK_PHASE.won)
    return {
      ...shared,
      tone: 'won',
      kicker: 'Mission complete',
      objective: "Widow's Walk lies against the rail",
      bar: null,
    };
  if (lamp.state === WALK_PHASE.lost)
    return {
      ...shared,
      tone: 'failed',
      kicker: 'Mission failed',
      objective: lit >= FIRES_LOSE ? 'Three fires lit · The night is lost' : 'The night is lost',
      bar,
    };
  const objective =
    lamp.state === WALK_PHASE.reeve
      ? 'The Tithe Reeve lands · Down him on the gallery'
      : `Down the signal-men before they light their fires · ${lamp.id} to come`;
  return { ...shared, tone: 'running', kicker: 'Mission', objective, bar };
}

/** The mission as each frame shows it, over the zone's event's frame: its props always, and near the light its
 *  banner in place of the event's, each fire's kindling heard, and the beat its banner slides in for. */
export class WalkView {
  private phase: number = WALK_PHASE.dark;
  private lit: Set<number> | null = null;

  over(
    frame: PlaceFrame,
    marks: readonly WalkMark[],
    feet: Point,
    floor: (x: number, y: number) => number,
  ): PlaceFrame {
    const lamp = lampOf(marks);
    const props = [...frame.props, ...walkProps(marks, floor)];
    const sounds: HeardSound[] = [];
    const lit = new Set(
      marks.filter((mark) => mark.kind === WALK_MARK.fire && mark.state === FIRE.lit).map((mark) => mark.id),
    );
    for (const mark of marks)
      // A fire already lit as the page first sees the light was not heard lit.
      if (this.lit && mark.kind === WALK_MARK.fire && lit.has(mark.id) && !this.lit.has(mark.id))
        sounds.push({ cue: KINDLED_CUE, at: mark.at });
    this.lit = lit;
    const phase = lamp?.state ?? WALK_PHASE.dark;
    const beat: BannerBeat | null =
      phase === this.phase
        ? null
        : phase === WALK_PHASE.waiting
          ? 'begun'
          : phase === WALK_PHASE.reeve
            ? 'stage'
            : phase === WALK_PHASE.won
              ? 'won'
              : phase === WALK_PHASE.lost
                ? 'failed'
                : null;
    this.phase = phase;
    const near = lamp !== null && Math.hypot(feet[0] - lamp.at[0], feet[1] - lamp.at[1]) <= NEAR_LIGHT_M;
    const banner = near ? walkBanner(marks) : null;
    if (!banner) return { ...frame, props, sounds: [...frame.sounds, ...sounds] };
    const shown = frame.shown ?? { banner: null, beat: null, places: [] };
    return {
      ...frame,
      props,
      sounds: [...frame.sounds, ...sounds],
      shown: { ...shown, banner, beat: beat ?? shown.beat },
    };
  }
}

/** The door's leaf as the page's movement and fight keep it, as the room does (widows_walk.rs `keep_door`): found
 *  among the node's boxes by its place the first time the lamp is seen, taken out while the light is lit by night
 *  and stood again at the end by day, in place, `changed` told each time; the zone's course (`SpireCourse`) lays
 *  them again for the movement and the fight. */
export function doorKeeper(boxes: readonly Block[], changed: (blocks: readonly Block[]) => void = () => undefined) {
  const blocks = [...boxes];
  let leaf: Block | null = null;
  let shut = true;
  return {
    blocks: blocks as readonly Block[],
    keep(marks: readonly WalkMark[]): void {
      const lamp = lampOf(marks);
      if (!lamp) return;
      const place = [lamp.at[0] + LIGHT_DOOR.at[0] + LIGHT_DOOR.leafOut, lamp.at[1] + LIGHT_DOOR.at[1]];
      leaf ??=
        blocks.find(
          (block) =>
            Math.hypot(
              (block.minX + block.maxX) / 2 - (place[0] ?? 0),
              (block.minY + block.maxY) / 2 - (place[1] ?? 0),
            ) < 0.1 && Math.abs(block.maxY - block.minY - LIGHT_DOOR.across) < 0.1,
        ) ?? null;
      const want = lamp.state === WALK_PHASE.dark;
      if (!leaf || want === shut) return;
      if (want) blocks.push(leaf);
      else blocks.splice(blocks.indexOf(leaf), 1);
      shut = want;
      changed(blocks);
    },
  };
}
