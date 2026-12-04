// What the page plays of the place the player stands in, a frame at a time, beside the fight: an Elite Dungeon's
// encounters (`encounterFrame.ts`), a Breach's gate or its run (`breachView.ts`), what brings foes
// (`arrivalsView.ts`) and a boss's ring (`bossRingView.ts`). The banner and the compass's places go to the fight's
// display, the props to the event props' drawer, the sounds to the world's sounds and the stings to the music.
import type { EventProp } from '../city/eventProps.ts';
import { EVENT } from '../combat/cues.ts';
import type { Marked } from '../combat/marksOver.ts';
import type { PlaceShown } from '../combat/banner.ts';
import type { HeardSound } from '../combat/worldSounds.ts';
import { type ArrivalsFight, ArrivalsView } from './arrivalsView.ts';
import type { Ring } from './bossRingLook.ts';
import { BossRingView } from './bossRingView.ts';
import type { GearAsk } from '../network/gearMessages.ts';
import type { FightEvent } from '../network/messages.ts';
import { EncounterCues } from './encounterCues.ts';
import type { Shot } from './camera.ts';
import { play } from './uiSounds.ts';
import { type BreachOn, type BreachParts, BreachView, withBreach } from './breachView.ts';
import type { StandingAgain } from './footRevive.ts';
import type { Use } from './footGear.ts';
import { type EncounterHere, encounterFrame } from './encounterFrame.ts';

type Point = readonly [number, number, number];

/** A gap between frames this long, seconds, is a hidden tab come back: the moments kept meanwhile are not played. */
const STALE_S = 2;

/** Where the bodies that matter stand this frame, as drawn: the player (their number, feet, and the eye with its yaw
 *  and pitch), and any fighter by number. */
export interface PlaceBodies {
  readonly player: number;
  readonly shot: Pick<Shot, 'eye' | 'yaw' | 'pitch'>;
  readonly feet: Point;
  readonly where: (id: number) => Point | null;
}

/** What a frame of the place gives the page. */
export interface PlaceFrame {
  readonly shown: PlaceShown | null;
  readonly props: EventProp[];
  /** Each sound heard where it happens, at its own pitch where it has one (a Breach's bell's note). */
  readonly sounds: readonly HeardSound[];
  readonly sting: 'cadence' | 'victory' | 'defeat' | null;
  /** The interface's cue for a moment the player hears alone (played as the frame is worked out): a seal set back, a
   *  chest of theirs opened. */
  readonly chime: 'refused' | 'open' | null;
}

/** The place the player stands in on the page: what each frame shows, and what E does there. */
export class PlaceView {
  private last: number | null = null;
  private readonly heard = new EncounterCues();
  /** A Breach's gate in this place, or its run; none in any other place. */
  private readonly breach: BreachView | null;
  /** The wall's seconds: a hidden tab is told by them, since the frame clock moves at most a tenth of a second a
   *  frame. */
  private readonly now: () => number;
  /** The airships and crowns bringing foes. */
  private readonly arrivals = new ArrivalsView();
  private readonly ring = new BossRingView();

  /** The place, with a Breach as `breach` makes it, where given; `now` reads the wall's seconds. */
  constructor(breach: BreachParts | null = null, now: () => number = () => performance.now() / 1000) {
    this.now = now;
    this.breach = breach ? new BreachView(breach) : null;
  }

  /** One frame at `clock` (the page's seconds): the room's `events` since the last, the bodies as drawn, the land's
   *  height, the marks laid into `marks`, an Elite Dungeon's encounters, a Breach's word where the room gives one,
   *  what brings foes and a boss's ring. */
  frame(
    events: readonly FightEvent[],
    bodies: PlaceBodies,
    clock: number,
    marks: number[],
    floor: (x: number, y: number) => number,
    {
      quiet = false,
      encounter = null,
      breach = null,
      arrivals = null,
      ring = null,
    }: {
      quiet?: boolean;
      encounter?: EncounterHere | null;
      breach?: BreachOn | null;
      arrivals?: ArrivalsFight | null;
      ring?: Ring | null;
    } = {},
  ): PlaceFrame {
    const wall = this.now();
    // Back from a hidden tab, what was heard meanwhile is long over.
    const stale = this.last !== null && wall - this.last > STALE_S;
    this.last = wall;
    const heardNow = stale ? [] : events;
    const props: EventProp[] = [];
    // What brings foes, the Tithe's airships and the Lattice's crowns, wherever the room has them (`arrivalsView.ts`).
    const brought = arrivals && this.arrivals.frame(arrivals, clock, marks, bodies.shot.eye, floor);
    if (brought) props.push(...brought.props);
    // A boss's ring, rising round its fight and sinking as it ends (`bossRingView.ts`).
    props.push(...this.ring.frame(ring, wall, marks, bodies.shot.eye, floor));
    const loud = !stale && !quiet;
    const setBack = events.some((each) => each.kind === EVENT.runeWrong || each.kind === EVENT.relicDrained);
    const opened = events.some((each) => each.kind === EVENT.chestOpened && each.striker === bodies.player);
    const chime = !loud ? null : setBack ? 'refused' : opened ? 'open' : null;
    if (chime) play(chime);
    const sealed = encounter && encounterFrame(encounter, heardNow, bodies, clock, marks, this.heard);
    if (loud) sealed?.ui.forEach(play);
    const { feet, where, shot } = bodies;
    const breached = breach && this.breach?.frame(breach, heardNow, feet, where, clock, marks, shot.eye);
    if (breached) props.push(...breached.props);
    const sounds = stale ? [] : [...(sealed?.sounds ?? []), ...(breached?.sounds ?? []), ...(brought?.sounds ?? [])];
    return {
      shown: withBreach(sealed?.shown ?? null, breached ?? null),
      props,
      sounds,
      sting: stale ? null : (sealed?.sting ?? breached?.sting ?? null),
      chime,
    };
  }

  /** How the player stands again if they fall where they stand, where a Breach's room says (`breachFall`). */
  get fall(): StandingAgain | null {
    return this.breach?.fall() ?? null;
  }

  /** What E does at the player's feet before a fallen ally's revive (`BreachView.urgent`), and whom a revive may stand
   *  where a Breach's rules say (`BreachView.mayRevive`). */
  urgent(feet: Point, ask: (asked: GearAsk) => void): Use | null {
    return this.breach?.urgent(feet, ask) ?? null;
  }
  readonly mayRevive = (fallen: number): boolean => this.breach?.mayRevive(fallen) ?? true;

  /** The glass over what E does in a Breach (`BreachView.glass`); none outside one. */
  readonly glass = (): Marked[] => this.breach?.glass() ?? [];

  /** What E does at the player's feet in a Breach. */
  use(feet: Point, ask: (asked: GearAsk) => void): Use | null {
    return this.breach?.use(feet, ask) ?? null;
  }
}
