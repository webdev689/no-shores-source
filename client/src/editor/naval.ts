import type { FightCaptain, FightEvent, FightLay, FightLook, FightView, SideName } from '../rules/fightRules.ts';
import type { ShadowMap } from '../shadow.ts';
import type { LandView } from '../rules/landRules.ts';
import { type AimDrawn, type AimView, aimViewOf } from '../ships/aimView.ts';
import type { Mark, Splash } from '../ships/effects.ts';
import { fightDisplay } from '../ships/fightDisplay.ts';
import { barrelMarks } from '../ships/fireBarrels.ts';
import { type Cue, type FeelShip, FightFeel } from '../ships/fightFeel.ts';
import type { MarkView } from '../ships/markView.ts';
import { factionSide } from '../ships/dress.ts';
import { HULL_LINES } from '../ships/hullLines.ts';
import { hullOfCaptain, hullSails, hullWaterline, plateOverM, SLOOP_HULL } from '../ships/hulls.ts';
import { SailRig, windOff } from '../ships/sails.ts';
import { barOver, type ShipBar } from '../ships/shipBars.ts';
import type { DrawnShip } from '../ships/shipModels.ts';
import type { ShipCamera } from '../ships/shipView.ts';
import type { HullMask } from '../water/hullMask.ts';
import type { Afloat } from './afloat.ts';
import { AimCamera, type AimShip } from './aimCamera.ts';
import type { Box } from './shipClear.ts';
import { type FightInput, type FightSource, Fighting, sideReady } from './fighting.ts';
import { cameraOf, type Orbit, PITCH_LIMITS } from './orbit.ts';
import { sailsAt, type Sailing } from './sailing.ts';

/** Where a ship's numbers hold its rung (crates/sailing/src/floats.rs). */
export const SHIP_RUNG = 7;
/** A ball is drawn this many times its size, to be seen. */
const BALL_DRAWN = 2;
/** An arc whose ball is still aloft past its life is drawn this far (seconds). */
const ARC_LONGEST_S = 4;
const BALL = [0.12, 0.12, 0.12] as const;
/** An arc is drawn through this many points of its flight, and a landing's ring is never smaller than this
 *  (metres); a fire barrel's fall through this many, its ring this wide. */
export const ARC_POINTS = 18;
const LEAST_RING_M = 1.6;
export const FALL_POINTS = 8;
const BARREL_RING_M = 2;
/** The panel keeps a fight's last lines this long after it ends (seconds). */
const FAREWELL_S = 4;

/** A captain's fight round the ship in the World Editor: calling it and sending it off (F), stepping the fight in
 *  its helm's place, the aim's look and camera, its captain's ship in its hull and colours, and drawing the balls,
 *  the lay and the effects. */
/** What draws the marks: the ship layer's mark view, whose device draws the aim too, or a test's. */
export type MarkDrawer = Pick<MarkView, 'drawInto'> & Partial<Pick<MarkView, 'gpu'>>;
/** The player's ship as a fight steers it: it takes each answer, and says where it is drawn. */
export type FightingShip = Pick<Sailing, 'adopt' | 'place'>;
/** Where a fight is drawn from: the window's corner, or the world's own (0, 0) in the game. */
export type Window = Pick<LandView, 'leftM' | 'topM'>;
/** A ship as the aim sees it: where it is drawn. */
export type Aboard = Pick<Afloat, 'place'>;

export class Naval {
  private fight: Fighting | null = null;
  private calling = false;
  /** Each call's own number: a captain answering a call since ended or made again is not taken up. */
  private call = 0;
  private adopted: FightView | null = null;
  private feel = new FightFeel(1);
  /** The player's own ship's rig, whose harm the fight draws on it: the scene's, once its model has come. */
  ownRig: SailRig | null = null;
  /** Where the player's own ship was drawn at the last step, and the wind's bearing the sails were last stepped in. */
  private own: FightingShip | null = null;
  private windBearing = 0;
  /** The answer the last fight to end by itself ended on, until another begins. */
  private ended: FightView | null = null;
  /** The fight's events the last step took, for whatever else hears them (the sea's sounds). */
  heard: readonly FightEvent[] = [];
  private readonly marks: MarkDrawer;
  /** What draws the aim over the water (`drawAimOver`), where the marks' device can; and the eye it is laid from. */
  private readonly aimView: AimView | null;
  private readonly aimEye = new AimCamera();
  /** The look the aim laid at its last frame, while it lays one; and the battery the view looks over. */
  private aimed: FightLook | null = null;
  private looking: SideName | null = null;
  /** The hull a ship is drawn as: its own once its model has come. */
  private readonly shown: (hull: number) => number;
  private farewell: { readonly lines: string[]; readonly said: string[]; readonly until: number } | null = null;
  /** Its captain's rig, for the hull they sail. */
  private rig: { readonly hull: number; readonly rig: SailRig } | null = null;

  constructor(marks: MarkDrawer, shown: (hull: number) => number = (hull) => hull) {
    this.marks = marks;
    this.aimView = marks.gpu ? aimViewOf(marks.gpu) : null;
    this.shown = shown;
  }

  /** Whether a fight is on: the fight steps it, not its own helm. */
  get fighting(): boolean {
    return this.fight !== null;
  }

  /** The fight's last answer: while one is on, else the one a fight ended on, so its end is never missed. */
  get view(): FightView | null {
    return this.fight?.view ?? this.ended;
  }

  /** Whether a fight is on or being called: either way its own helm stands. */
  get busy(): boolean {
    return this.fight !== null || this.calling;
  }

  /** F: calls a Grey Tithe captain round it, or sends the one called off. */
  toggle(source: FightSource | null, id: string, sailing: Sailing, time: number, fail: (error: unknown) => void): void {
    if (this.fight) {
      this.end();
      return;
    }
    if (this.calling || !source) return;
    this.calling = true;
    const call = ++this.call;
    const seed = crypto.getRandomValues(new Uint32Array(1))[0] ?? 1;
    // Its own helm stands while it is called: the fight begins from its numbers once its last step has answered.
    sailing
      .whenStill()
      .then(() =>
        call === this.call ? Fighting.begin(source, id, sailing.floats(), seed, time, sailing.hullKind) : 'sent off',
      )
      .then((fighting) => {
        if (call !== this.call) return;
        this.calling = false;
        if (fighting === 'sent off') return;
        if (typeof fighting === 'string') fail(new Error(fighting));
        // A new fight's effects are its own: one that ended by itself left its feel, a burst under way among it.
        else [this.fight, this.ended, this.feel] = [fighting, null, new FightFeel(1)];
      })
      .catch((error: unknown) => {
        if (call !== this.call) return;
        this.calling = false;
        fail(error);
      });
  }

  /** Takes up a fight begun elsewhere: the sea room's. */
  join(fighting: Fighting): void {
    this.end();
    [this.fight, this.ended] = [fighting, null];
  }

  /** Ends the fight, if one is on or called. */
  end(): void {
    const fighting = this.fight;
    [this.fight, this.calling, this.adopted] = [null, false, null];
    this.feel = new FightFeel(1);
    // The fight's harm on it goes with it.
    this.ownRig?.mend();
    this.rig = null;
    this.call++;
    fighting?.end().catch(() => undefined);
  }

  /** Steps the fight for a frame: it takes its answer, its events become effects. Answers the water's pushes. */
  step(
    seconds: number,
    input: FightInput,
    time: number,
    sailing: FightingShip,
    view: Window,
    fail: (error: unknown) => void,
  ): Splash[] {
    const fighting = this.fight;
    if (!fighting) return [];
    fighting.advance(seconds, input, time, fail);
    const answer = fighting.view;
    if (answer !== this.adopted) {
      this.adopted = answer;
      sailing.adopt(fighting.player);
    }
    this.own = sailing;
    const toWindow = (point: readonly [number, number, number]) =>
      [point[0] - view.leftM, point[1] - view.topM, point[2]] as const;
    this.heard = fighting.takeEvents();
    const splashes = this.feel.frame({
      events: this.heard,
      ships: this.feelShips(answer),
      balls: answer.balls,
      now: time,
      seconds,
      windBearing: this.windBearing,
      toWindow,
    });
    if (answer.over) {
      this.ownRig?.mend();
      this.farewell = { lines: fighting.lines(time), said: fighting.messages(time), until: time + FAREWELL_S };
      [this.fight, this.adopted, this.ended] = [null, null, answer];
      fighting.end().catch(() => undefined);
    }
    return splashes;
  }

  /** The sounds the fight has called for since last taken. */
  takeCues(): Cue[] {
    return this.feel.takeCues();
  }

  /** The fight's ships as its feel sees them, by number: by default the player's ship and their captain's in the hull
   *  they sail; the sea's fight gives its own, every captain in it with its rig. */
  shipsOf: ((answer: FightView) => Map<number, FeelShip>) | null = null;

  private feelShips(answer: FightView): Map<number, FeelShip> {
    if (this.shipsOf) return this.shipsOf(answer);
    const hull = this.shown(hullOfCaptain(answer.captain));
    if (this.rig?.hull !== hull) this.rig = { hull, rig: new SailRig(hullSails(hull)) };
    return new Map([
      [
        0,
        {
          vessel: answer.player,
          rig: this.ownRig,
          hull: this.shown(answer.player.hull_kind ?? SLOOP_HULL),
          side: 'player' as const,
        },
      ],
      [1, { vessel: answer.captain, rig: this.rig.rig, hull, side: factionSide(answer.captain.faction) }],
    ]);
  }

  /** The look the aim camera laid at its last frame (`aimCamera`), while it lays one. */
  look(): FightLook | null {
    return this.aimed;
  }

  /** The camera `seconds` on (`easedAimOf`): eased to the battery the look bears on while `aiming` and its guns can
   *  speak, and home again; the look it lays while aiming, or as a release fires, is kept for the next step
   *  (`look`). */
  aimCamera(orbit: Orbit, sailing: Aboard, view: Window, scene: AimScene, seconds: number): Orbit {
    const answer = this.fight?.view;
    const speaks = scene.aiming && answer?.player.state === 'afloat';
    const others = answer ? captainShips(answer, this.shown) : [];
    const guns = answer?.player.hull_kind ?? SLOOP_HULL;
    const { shown, canvas } = scene;
    const how = { shown, aiming: scene.aiming || scene.fired, speaks, hull: this.shown(guns), guns, canvas };
    const aimed = easedAimOf(this.aimEye, orbit, sailing, view, how, answer?.lay ?? null, others, seconds);
    [this.aimed, this.looking] = [aimed.look, aimed.side];
    return aimed.orbit;
  }

  /** Its footprint on the water while it floats, at its hull's waterline and in its own line. */
  hull(view: Window): HullMask | null {
    const captain = this.fight?.view.captain;
    if (!captain || captain.state === 'sinking' || captain.state === 'sunk') return null;
    const [x = 0, y = 0, heading = 0, ahead = 0, abeam = 0] = captain.ship;
    const hull = this.shown(hullOfCaptain(captain));
    const waterline = hullWaterline(hull);
    return {
      id: `captain ${captain.id}`,
      x: x - view.leftM,
      y: y - view.topM,
      heading,
      halfLength: waterline.lengthM / 2,
      halfBeam: waterline.beamM / 2,
      way: Math.hypot(ahead, abeam),
      line: HULL_LINES.line(hull),
    };
  }

  /** Its captain's bar over its hull's masthead, heights as drawn, while one is on. */
  bars(view: Window, shown: number): ShipBar[] {
    const captain = this.fight?.view.captain;
    const over = captain && plateOverM(this.shown(hullOfCaptain(captain)));
    const bar = captain && barOver({ ...captain, maxHull: captain.max_hull }, view, shown, over);
    return bar ? [bar] : [];
  }

  /** The panel's lines: the fight's, or a fight's last for a while after it ends. */
  lines(now: number): string[] {
    if (this.fight) return this.fight.lines(now);
    if (this.farewell && this.farewell.until > now) return this.farewell.lines;
    return this.calling ? ['Calling a captain…'] : [];
  }

  /** The fight's messages standing at `now` (`Fighting.messages`), or a fight's last for a while after it ends. */
  messages(now: number): string[] {
    if (this.fight) return this.fight.messages(now);
    return this.farewell && this.farewell.until > now ? this.farewell.said : [];
  }

  /** The fight's readout at `now` (`fightDisplay`): its plate and its abilities' bar (the battery the look bears on,
   *  `looking`, lit), the card on the nearest captain with `board`'s key while it can be boarded, and its last volley's
   *  tally; none out of a fight. */
  display(
    now: number,
    board: Parameters<typeof fightDisplay>[3],
    looking: SideName | null = this.looking,
  ): ReturnType<typeof fightDisplay> | null {
    return this.fight ? fightDisplay(this.fight.view, this.feel, now, board, this.fight.own, looking) : null;
  }

  /** Puts `text` on the fight's panel at `now`, as its own words are. */
  say(text: string, now: number): void {
    this.fight?.say(text, now);
  }

  /** Its captain's ship while it floats, heights as drawn: in its hull and its faction's colours, its sails stepped
   *  `seconds` on in the wind blowing toward `bearing`, set as its rung says. */
  ships(
    view: Window,
    shown: number,
    wind: { readonly bearing: number; readonly seconds: number },
    now: number,
  ): DrawnShip[] {
    this.windBearing = wind.bearing;
    const answer = this.fight?.view;
    const ship = answer && this.feelShips(answer).get(1);
    if (!ship?.rig || !FightFeel.afloat(ship, now)) return [];
    const [, , heading = 0, ahead = 0] = ship.vessel.ship;
    const sails = sailsAt(ship.vessel.ship[SHIP_RUNG] ?? 0);
    ship.rig.step(wind.seconds, { offDeg: windOff(heading, wind.bearing), ...sails, way: ahead }, now);
    const place = captainPlace(ship, view, shown);
    return [{ hull: ship.hull, place, rig: ship.rig, look: { side: ship.side } }];
  }

  /** Draws the balls aloft and the effects (the lay is `drawAimOver`'s), heights as drawn: each effect and ball
   *  `scale` times its size, as the ships are drawn, and the holes in the hulls where `scarred` says each ship is
   *  drawn (by default the player's ship and their captain's); what floats on the drawn swell (`sea.water`, its height
   *  at a window point) where the page has one, all in the sun's shadows when a map is given. */
  draw(
    pass: GPURenderPassEncoder,
    view: Window,
    shown: number,
    camera: ShipCamera,
    now: number,
    scale = 1,
    scarred: Parameters<FightFeel['scars']>[0] | null = null,
    sea: { readonly water?: (x: number, y: number) => number; readonly shadow?: ShadowMap } = {},
  ): void {
    const answer = this.fight?.view;
    const marks: Mark[] = [];
    if (answer) {
      const ships = this.feelShips(answer);
      const [own, captain] = [ships.get(0), ships.get(1)];
      marks.push(
        ...this.feel.scars(
          scarred ?? [
            own && this.own ? { ship: own, place: this.own.place(view, shown) } : null,
            captain && FightFeel.afloat(captain, now)
              ? { ship: captain, place: captainPlace(captain, view, shown) }
              : null,
          ],
        ),
      );
      for (const [ballX, ballY, ballZ, radius] of answer.balls)
        marks.push({
          x: ballX - view.leftM,
          y: ballY - view.topM,
          z: ballZ * shown,
          radius: radius * BALL_DRAWN * scale,
          colour: BALL,
        });
      marks.push(...barrelMarks(answer.barrels ?? [], view, shown, now, sea.water ?? null, scale));
    }
    // The balls first: past the most marks a frame draws, the effects' last puffs wait.
    const floated = this.feel.marks(now, scale, sea.water ?? null, camera.eye);
    marks.push(...floated.map((mark) => ({ ...mark, z: mark.z * shown })));
    this.marks.drawInto(pass, marks, camera, sea.shadow);
  }

  /** Draws the lay's aim (`aimOf`) over a finished picture, after the water, hidden where `depth` stands nearer;
   *  heights as drawn. */
  drawAimOver(
    encoder: GPUCommandEncoder,
    target: GPUTextureView,
    depth: GPUTexture,
    view: Window,
    shown: number,
    camera: ShipCamera,
    now: number,
  ): void {
    const answer = this.fight?.view;
    const aim = answer && aimOf(answer.lay, answer.player, view, shown);
    if (aim) this.aimView?.drawOver(encoder, target, depth, aim, camera, now);
  }
}

/** Where its captain's ship is drawn in the window, heights as drawn. */
function captainPlace(ship: FeelShip, view: Window, shown: number) {
  const [x = 0, y = 0, heading = 0] = ship.vessel.ship;
  const [heave = 0, pitch = 0, roll = 0] = ship.vessel.pose;
  return { x: x - view.leftM, y: y - view.topM, z: heave * shown, heading, pitch, roll };
}

/** A ship of `hull` as the aim lays from it: where and how it is drawn. */
function aimShipOf(ship: Aboard, view: Window, hull: number): AimShip {
  const place = ship.place(view, 1);
  const { heading, pitch, roll } = place;
  return { x: place.x + view.leftM, y: place.y + view.topM, heading, heave: place.z, pitch, roll, hull };
}

/** Every captain afloat in a fight as the aim sees it, in the hull each is drawn as. */
function captainShips(answer: FightView, shown: (hull: number) => number): AimShip[] {
  const captains: readonly FightCaptain[] = [answer.captain, ...(answer.others ?? [])];
  return captains
    .filter((captain) => captain.state !== 'sunk')
    .map((captain) => {
      const [x = 0, y = 0, heading = 0] = captain.ship;
      const [heave = 0, pitch = 0, roll = 0] = captain.pose;
      return { x, y, heading, heave, pitch, roll, hull: shown(hullOfCaptain(captain)) };
    });
}

/** What an editor's scene tells its aim each frame: heights drawn `shown` times their own; whether the aim is held;
 *  whether a release fires this frame (a quick click fires where the look already is, as DFO's does); and the own
 *  ship's canvas as it stands. */
export interface AimScene {
  readonly shown: number;
  readonly aiming: boolean;
  readonly fired: boolean;
  readonly canvas: readonly Box[];
}

/** What the aim is given from its scene: heights drawn `shown` times their own; whether it lays a look; whether
 *  the ship's guns can speak (afloat, the aim held), so the eye goes out; and the hull it is drawn as. */
export interface AimHow {
  readonly shown: number;
  readonly aiming: boolean;
  readonly speaks: boolean;
  readonly hull: number;
  /** The hull whose guns the rules fire, where the drawn hull is another; and its canvas as it stands. */
  readonly guns?: number;
  readonly canvas?: readonly Box[];
}

/** The aim camera while laying from a ship (`AimCamera`), as DFO's: `orbit`'s eye eased to the battery the look
 *  bears on while the aim is held and its guns can speak, and home again once let go; the view still looks along the
 *  orbit's own yaw and pitch. Answers the orbit drawn, the look laid from the eye drawn while aiming (`aimLook`), and
 *  the battery the look bears on, aimed or not. `others` are the ships about it, `lay` the rules' last answer. */
export function easedAimOf(
  camera: AimCamera,
  orbit: Orbit,
  ship: Aboard,
  view: Window,
  how: AimHow,
  lay: FightLay | null,
  others: readonly AimShip[],
  seconds: number,
): { readonly orbit: Orbit; readonly look: FightLook | null; readonly side: SideName } {
  const lying = { ...aimShipOf(ship, view, how.hull), guns: how.guns, canvas: how.canvas };
  // A look over the horizon would put the orbit's own eye under the water: home stands where the lowest look has it.
  const level = { ...orbit, pitch: Math.max(orbit.pitch, PITCH_LIMITS.lowest) };
  const [eastM, southM, upM] = cameraOf(level).eye;
  const home = [eastM + view.leftM, southM + view.topM, upM / how.shown] as const;
  const { yaw, pitch } = orbit;
  const ask = { home, ship: lying, yaw, pitch, aiming: how.aiming, speaks: how.speaks, lay, others };
  const { eye, look, side } = camera.frame(ask, seconds);
  if (eye === home && level.pitch === orbit.pitch) return { orbit, look, side };
  const ahead = 3;
  const flat = Math.cos(orbit.pitch) * ahead;
  const drawn = {
    ...orbit,
    targetX: eye[0] - view.leftM + Math.sin(orbit.yaw) * flat,
    targetY: eye[1] - view.topM - Math.cos(orbit.yaw) * flat,
    targetZ: (eye[2] - Math.sin(orbit.pitch) * ahead) * how.shown,
    distance: ahead,
  };
  return { orbit: drawn, look, side };
}

/** A fire barrel's fall from its mouth to where it lands on the sea (a barrel lay's launch: the mouth, then the
 *  landing), in `FALL_POINTS` points: out in a straight line, its height falling with the square of the way out. */
export function fallArc(launch: readonly number[]): (readonly [number, number, number])[] {
  const [x = 0, y = 0, z = 0, toX = x, toY = y, toZ = z] = launch;
  return Array.from({ length: FALL_POINTS }, (_unused, index) => {
    const share = index / (FALL_POINTS - 1);
    return [x + (toX - x) * share, y + (toY - y) * share, z + (toZ - z) * share * share] as const;
  });
}

/** What the aim shows of a lay, as DFO draws it: each gun's unscattered flight in `ARC_POINTS` points to where it
 *  strikes a ship or the sea (`ARC_LONGEST_S` of it while still aloft), a ring where a ball falls on the sea and
 *  strikes nothing, where one strikes, the ring's radius (never under DFO's least), and its tone: grey while the
 *  battery cannot fire (loading, braced, its guns silent, its barrels gone), red while it can and would strike, else
 *  brass. The fire barrels' lay is each barrel's fall (`fallArc`) and a ring where it lands, never red. */
export function aimOf(
  lay: FightLay | null,
  player: Parameters<typeof sideReady>[0],
  view: Window,
  shown: number,
): AimDrawn | null {
  if (!lay) return null;
  const placed = ([x, y, z]: readonly number[]) =>
    [(x ?? 0) - view.leftM, (y ?? 0) - view.topM, (z ?? 0) * shown] as const;
  const ready = sideReady(player, lay.side);
  if (lay.side === 'stern')
    return {
      arcs: lay.launches.map((launch) => fallArc(launch).map(placed)),
      zone: lay.launches.map((launch) => placed(launch.slice(3))),
      strikes: [],
      radius: BARREL_RING_M,
      tone: ready ? 'laid' : 'idle',
    };
  const arcs = lay.launches.map(([x = 0, y = 0, z = 0, east = 0, south = 0, up = 0], index) => {
    const last = lay.ends[index]?.time ?? ARC_LONGEST_S;
    return Array.from({ length: ARC_POINTS }, (_unused, point) => {
      const time = (last * point) / (ARC_POINTS - 1);
      return placed([x + east * time, y + south * time, z + up * time - (9.81 * time * time) / 2]);
    });
  });
  const ends = lay.ends.flatMap((end) => (end ? [end] : []));
  return {
    arcs,
    zone: ends.filter((end) => end.water && !end.strike).map((end) => placed(end.point)),
    strikes: ends.flatMap((end) => (end.strike ? [placed(end.strike)] : [])),
    radius: Math.max(LEAST_RING_M, lay.radius),
    tone: !ready ? 'idle' : lay.on_target ? 'hot' : 'laid',
  };
}
