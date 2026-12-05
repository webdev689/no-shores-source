// The rod on foot, as the page plays it: E offers a cast where the room would take one (a node of water within reach,
// or the sea where the look meets it), the line is played ahead of the room input by input (`linePrediction.ts`), and
// the room's word on each line sets it and tells how it ended. The room decides every catch
// (crates/room/src/gather/fishing.rs); what a fish landed pays comes in the feed as any gather's does.
import type { HeardSound } from '../../combat/worldSounds.ts';
import { type LinesHeard, WEAPON_CAUGHT } from '../../network/anglerMessages.ts';
import type { GearNode } from '../../network/gearMessages.ts';
import type { Angling, FishingRules, RodTick } from '../../rules/fishingRules.ts';
import type { Node } from '../../ui/node.ts';
import { ribbon } from '../../combat/tracers.ts';
import { rodHeld, rodTip } from '../../firstperson/rodFrames.ts';
import type { ToolHeld } from '../../firstperson/toolPictures.ts';
import type { Cards } from '../../player/cards.ts';
import type { Dress } from '../../player/dressing.ts';
import { NODE_REACH_M, type Use } from '../footGear.ts';
import { answerText } from '../../player/gear.ts';
import { reachesStanding } from '../reach.ts';
import { type ForgeMoves, ROD_PHASES, skillMove } from '../skillMoves.ts';
import { type ActView, type LineBeat, actView, lineBeats } from './fishAct.ts';
import { CAST, REEL, STRIKE, WEAPON_WORDS, endWords } from './fishWords.ts';
import { caughtNotice } from './fishNews.ts';
import { type Notice, OBTAINED } from '../obtained.ts';
import {
  type RibbonPoint,
  castOf,
  figureTip,
  floatOf,
  floatRibbons,
  linePoints,
  lineRibbon,
  sagOf,
} from './fishWorld.ts';
import { LinePrediction } from './linePrediction.ts';
import { floatCap } from './rodSkins.ts';
import { meterNode } from './reelMeter.ts';
import { SKILLS } from '../skills/nodeShapes.ts';

type Point = readonly [number, number, number];

/** The rod's buttons in an input (crates/room/src/gather/fishing.rs `ROD_HELD`, `ROD_PUT_AWAY`). */
export const ROD_HELD = 1;
export const ROD_PUT_AWAY = 2;
/** Fishing's number among the life skills, as a node names its skill. */
const FISHING = SKILLS.indexOf('fishing');
/** How long a line's end is told, seconds; and how long after a line is put away the room's answer to its cast is
 *  still heard as the cast's, a line on dry ground being put away as it is answered. */
const TOLD_S = 3;
const CAST_HEARD_S = 1;
/** The cue (content/audio/freesound.json) each beat of a line plays, silent until the owner picks its recording; null
 *  for none. */
export const LINE_SOUNDS: Readonly<Record<LineBeat, string | null>> = {
  cast: 'skill.fish.cast',
  plop: 'skill.fish.plop',
  nibble: 'skill.fish.nibble',
  bite: 'skill.fish.bite',
  reel: 'skill.fish.reel',
  splash: 'skill.fish.splash',
  landed: 'skill.fish.landed',
  snap: 'skill.fish.snap',
};

/** Where the player stands this frame, as the page judges a cast: their feet, whether they may use E at all, ride or
 *  have a menu open, whether they stand on a sea island's ground or in a social space or a home, the room's word on
 *  their gear (the nodes they may gather, those their bag is full for, the rod's skin worn, how many asks it has
 *  answered and its last answer), and whether E is held. */
export interface AnglerHere {
  readonly feet: Point;
  readonly able: boolean;
  readonly mounted: boolean;
  readonly menu: boolean;
  readonly island: boolean;
  readonly social: boolean;
  readonly gear: {
    readonly nodes: readonly GearNode[];
    readonly full?: readonly number[];
    readonly rodSkin?: number;
    readonly answered?: number;
    readonly answer?: number;
  } | null;
  readonly held: boolean;
}

/** What the forge draws for `dress`, as `skillMove` asks it. */
export const movesOf = (forge: Pick<Cards, 'drawsWhole' | 'frames'>, dress: Dress): ForgeMoves => ({
  drawsWhole: (anim) => forge.drawsWhole(dress, anim),
  frames: (anim) => forge.frames(dress.body, anim),
});

/** The deed a line shows, its ring's share (null for none), for the prompt; none while it flies and waits. */
export function lineDeed(view: ActView): { readonly words: string; readonly held: number | null } | null {
  if (view.phase === 'wind') return { words: CAST, held: view.wind };
  if (view.phase === 'tug') return { words: STRIKE, held: null };
  if (view.phase === 'haul') return { words: REEL, held: view.fill };
  return null;
}

/** A node of water within reach of `feet` that the player may still fish, as the room finds the first: its foot (its
 *  water) on their level with nothing solid between but the water's own (`reach.ts`). */
export function waterNodeAt(feet: Point, nodes: readonly GearNode[], full: readonly number[]): GearNode | null {
  const near = (node: GearNode) =>
    Math.hypot(node.x - feet[0], node.y - feet[1]) <= NODE_REACH_M && reachesStanding(feet, [node.x, node.y, node.z]);
  return nodes.find((node) => node.skill === FISHING && near(node) && !full.includes(node.index)) ?? null;
}

/** Whether the player may cast at all where they stand: E free, on foot, no menu open. */
const free = (here: AnglerHere): boolean => here.able && !here.mounted && !here.menu;

/** Where lines off decks lie: each angler's deck-frame point laid into the world (none where their ship is not drawn),
 *  and the sea's face in their deck's frame. */
export interface LinesPlaced {
  at(player: number, point: Point): Point | null;
  sea(player: number): number;
}

/** The rod as the walker holds it (`Walker.rod`). */
export interface Rod {
  readonly tool: ToolHeld;
  readonly move: { readonly anim: string; readonly progress: number } | null;
}

export class FootFishing implements Angling {
  readonly line: LinePrediction;
  /** Whether Use is held for the rod this frame, and at the last input; where the player stood last frame, the node
   *  of water within reach then, and whether the look met the sea at the last input. */
  private rodHeld = false;
  private wasHeld = false;
  private here: AnglerHere | null = null;
  private pond: GearNode | null = null;
  private sea = false;
  /** The room's word on every line, the player's number, where the player stood as they cast, the nodes they may fish,
   *  the lines whose end has been told and what is being told until when. */
  private lines: LinesHeard = { anglers: [], acknowledged: 0 };
  private player = -1;
  private castFrom: Point = [0, 0, 0];
  /** The node of water the player's line was cast into, as the page judged it; null for the sea. */
  private castNode: number | null = null;
  private nodes: readonly GearNode[] = [];
  /** Every node of water told in this room, by its number: a line into one fished out for this player still lands on
   *  its water. */
  private readonly ponds = new Map<number, GearNode>();
  /** The dice of the player's last line whose end was told. */
  private toldOf = '';
  private told: { readonly words: string; readonly until: number } | null = null;
  /** The room's count of answers when the player last cast, until it answers or the line ends: a cast it refuses, or
   *  a line it puts away on dry ground, is answered (`gather/fishing.rs`), the answer heard up to `CAST_HEARD_S` after
   *  the line put away is told. Until when it is watched for, and the clock last heard. */
  private castAnswered: number | null = null;
  private castUntil = Infinity;
  private clock = 0;
  /** Each line as last drawn, by its angler, and what the lines sounded since: the cast and a line lost at the rod's
   *  tip, the rest at the float. */
  private readonly views = new Map<number, ActView>();
  sounds: HeardSound[] = [];

  private readonly rules: Pick<FishingRules, 'fishStep' | 'seaAhead'>;

  /** Tells the player of a fish landed (`OBTAINED`'s notice). */
  private readonly notify: (notice: Notice) => void;

  constructor(
    rules: Pick<FishingRules, 'fishStep' | 'seaAhead'>,
    notify: (notice: Notice) => void = (notice) => OBTAINED.notify(notice),
  ) {
    this.rules = rules;
    this.notify = notify;
    this.line = new LinePrediction(rules);
  }

  /** Whether the player's line is out, which puts their weapon away. */
  get out(): boolean {
    return this.line.out;
  }

  /** Each input's part (`Fighting.angling`), its look `yaw` and `pitch` (radians) as the room takes them: a press of
   *  Use for the rod casts where the room would take it, a line out steps on, and the input carries the rod's buttons.
   *  A menu open puts the line away. */
  tick(sequence: number, yaw: number, pitch: number, swing: boolean): RodTick {
    const here = this.here;
    this.sea = !!here && free(here) && !here.social && this.rules.seaAhead(here.feet, yaw, pitch, here.island);
    const held = this.rodHeld;
    const pressed = held && !this.wasHeld;
    this.wasHeld = held;
    if (!this.line.out && pressed && (this.pond || this.sea)) {
      this.line.cast(sequence, swing, yaw);
      this.castNode = this.pond?.index ?? null;
      [this.castAnswered, this.castUntil] = [here?.gear?.answered ?? null, Infinity];
    } else if (this.line.out) this.line.step(sequence, held, swing, yaw);
    const away = here?.menu && this.line.out ? ROD_PUT_AWAY : 0;
    return { rod: (held ? ROD_HELD : 0) | away, out: this.line.out };
  }

  /** The room's word on the lines, once each word: the player's own sets the page's. */
  heard(lines: LinesHeard, player: number, clock: number): void {
    this.clock = clock;
    if (lines === this.lines && player === this.player) return;
    [this.lines, this.player] = [lines, player];
    const own = lines.anglers.find((angler) => angler.player === player) ?? null;
    this.line.heard(own?.act ?? null, lines.acknowledged);
    // The act's own dice differ for every cast and stay as they were once it ends: its end is told once.
    const view = own && actView(own.act);
    const key = own ? `${own.act[45]}:${own.act[46]}` : '';
    const fresh = own !== null && view?.phase === 'done' && this.toldOf !== key;
    const words = fresh && view ? endWords(view.ending) : null;
    if (fresh) this.toldOf = key;
    if (fresh) this.castUntil = view?.ending === 'putAway' ? clock + CAST_HEARD_S : clock;
    if (words) this.told = { words, until: clock + TOLD_S };
    // What came up is told once: a weapon as a line lost is, a fish as the obtained notice.
    const caught = fresh && own && view?.ending === 'landed' ? own.caught : null;
    if (caught === WEAPON_CAUGHT) this.told = { words: WEAPON_WORDS, until: clock + TOLD_S };
    else if (caught !== null && own) this.notify(caughtNotice(caught, own));
  }

  /** One frame: the Use E offers: the line's while it is out (its words empty while it flies and waits), else `other`
   *  (anything else within reach), else a cast where one is taken (the look's sea as at the last input). E held holds
   *  the rod while its Use is the one offered. */
  frame(here: AnglerHere, other: Use | null): Use | null {
    this.here = here;
    this.refusedHeard(here);
    const nodes = here.gear?.nodes ?? [];
    if (nodes !== this.nodes) for (const node of nodes) if (node.skill === FISHING) this.ponds.set(node.index, node);
    this.nodes = nodes;
    const pond = free(here) ? waterNodeAt(here.feet, this.nodes, here.gear?.full ?? []) : null;
    this.pond = pond;
    if (!this.line.out) this.castFrom = here.feet;
    const act = this.line.act;
    const rod = this.line.out || (!other && (!!pond || (this.sea && free(here))));
    this.rodHeld = rod && here.held;
    if (!rod) return other;
    const deed = this.line.out && act ? lineDeed(actView(act)) : { words: CAST, held: null };
    const where = pond ? { at: [pond.x, pond.y] as const } : {};
    // A bite is struck by a press, so a phone's cap says Hold for the cast and the reel only.
    const holds = deed?.words !== STRIKE;
    return { words: deed?.words ?? '', run: () => undefined, holds, ...where, ...this.ringOf(deed) };
  }

  /** The room's answer to the player's last cast, told in its words (as the deck's are) when it refuses: once, and
   *  only before a menu opens, whose asks have answers of their own. */
  private refusedHeard(here: AnglerHere): void {
    const answered = here.gear?.answered;
    if (here.menu || answered === undefined || this.clock > this.castUntil) this.castAnswered = null;
    if (this.castAnswered === null || answered === this.castAnswered) return;
    const answer = here.gear?.answer ?? 0;
    if (answer !== 0) this.told = { words: answerText(answer), until: this.clock + TOLD_S };
    this.castAnswered = null;
  }

  /** The prompt's ring for a deed: its share, where it has one. */
  private ringOf(deed: { readonly held: number | null } | null): { readonly held?: number } {
    return deed?.held === null || deed?.held === undefined ? {} : { held: deed.held };
  }

  /** What the player is told of their line now, at `clock` seconds: how one lost ended, for a while. */
  said(clock: number): string[] {
    return this.told && clock < this.told.until ? [this.told.words] : [];
  }

  /** The reel meter over the crosshair for the player's line, or none. */
  meter(): Node | null {
    return meterNode(this.line.out && this.line.act ? actView(this.line.act) : null);
  }

  /** The rod in the player's hands while their line is out: the first person's tool, and the figure's move by the
   *  line's state where the forge draws it whole for them (`skillMoves.ts`); none otherwise. */
  held(moves: ForgeMoves): Rod | null {
    const act = this.line.act;
    if (!this.line.out || !act) return null;
    const view = actView(act);
    const phase = ROD_PHASES.find((each) => each === view.phase) ?? 'idle';
    const shown = skillMove({ skill: 'fishing', phase }, moves);
    // The walker plays a move by its progress: the middle of the frame keeps it there.
    const move = shown && { anim: shown.move, progress: (shown.frame + 0.5) / Math.max(1, moves.frames(shown.move)) };
    return { tool: rodHeld(view), move };
  }

  /** Every line near as ribbons of marks seen from `eye`, at `now` seconds, and what each sounded since (`sounds`):
   *  each line from its rod's tip, and its float, on the sea at 0 m or on the water of the node it went into, at its
   *  height (`ground` the height there for a node no longer told). In the first person the player's own is tied where
   *  `tipAt` carries the tip the hand shows into the world (a point on the design screen, as a muzzle is); else at the
   *  figure's. Before the room's word it goes where the page cast it. Off a deck `placed` lays each line's points,
   *  in its deck's frame, into the world, `tipAt` giving the tip in that frame; a line it cannot lay is not drawn. */
  marks(
    eye: Point,
    now: number,
    ground: (x: number, y: number) => number | null,
    tipAt: ((design: readonly [number, number]) => Point) | null = null,
    placed: LinesPlaced | null = null,
  ): number[] {
    const marks: number[] = [];
    const others = this.lines.anglers.filter((angler) => angler.player !== this.player);
    const own = this.lines.anglers.find((angler) => angler.player === this.player);
    const node = own ? own.node : this.castNode;
    // Before the room's word the player's own float is drawn in the skin they wear.
    const ownLine = this.line.act && {
      act: this.line.act,
      from: own?.from ?? this.castFrom,
      node,
      player: this.player,
      skin: own?.skin ?? this.here?.gear?.rodSkin ?? 0,
    };
    const seen = new Map<number, ActView>();
    this.sounds = [];
    for (const line of [...(ownLine ? [ownLine] : []), ...others]) {
      const view = actView(line.act);
      seen.set(line.player, view);
      const tip = line === ownLine && tipAt ? tipAt(rodTip(view)) : figureTip(line.from, view.castYaw);
      const pond = line.node === null ? null : this.ponds.get(line.node);
      const thrown = castOf(line.from, view.castYaw, view.throwM);
      const [x, y] = pond ? [pond.x, pond.y] : [thrown.at[0], thrown.at[1]];
      const surface = line.node === null ? (placed?.sea(line.player) ?? 0) : (pond?.z ?? ground(x, y) ?? line.from[2]);
      const cast = { ...thrown, at: [x, y, surface] as const };
      const float = floatOf(view, tip, cast, now);
      // Off a deck each point of a line is in its deck's frame, laid into the world as that ship lies.
      const toWorld = (point: Point) => (placed ? placed.at(line.player, point) : point);
      for (const beat of lineBeats(this.views.get(line.player) ?? null, view)) {
        const cue = LINE_SOUNDS[beat];
        const heardAt = toWorld(beat === 'cast' || beat === 'snap' ? tip : (float?.at ?? cast.at));
        if (cue && heardAt) this.sounds.push({ cue, at: heardAt });
      }
      if (!float) continue;
      const length = Math.hypot(float.at[0] - tip[0], float.at[1] - tip[1], float.at[2] - tip[2]);
      const ribbons = [
        lineRibbon(linePoints(tip, float.at, sagOf(view, length))),
        ...floatRibbons(float, floatCap(line.skin)),
      ];
      for (const piece of ribbons) {
        const laid = piece.map((point) => ({ ...point, at: toWorld(point.at) }));
        if (laid.every((point): point is RibbonPoint => point.at !== null)) ribbon(marks, eye, laid);
      }
    }
    this.views.clear();
    for (const [player, view] of seen) this.views.set(player, view);
    return marks;
  }
}
