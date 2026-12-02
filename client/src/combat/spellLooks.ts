// Every spell in the room drawn as the marks are, in its Art's element: Storm's in Volt, Divine's in Blaze, Shadow's
// in Cosmic. Each is glided between the room's snapshots as the figures are, drawn through its start, its life and
// its end (`spellDrawers.ts`), leaves what it lands with (`spellLands.ts`), and an Anima has its moment
// (`animaMoment.ts`). The statuses that show on the world are drawn here too: motes off the Linked, and Volt crackling
// on a Charged foe; the Hasted are lit on their own figures (`player/cardLooks.ts`). All of it is laid at the figures
// as drawn, the ground first, then what stands far to near.
import arts from '../../../content/arts/arts.json' with { type: 'json' };
import type { GlowLook } from '../elementGlow.ts';
import type { FightEvent } from '../network/messages.ts';
import { Glides } from '../player/glide.ts';
import type { Statuses } from '../rules/fighters.ts';
import { type ForgePoints, shownHands } from '../player/forgeHands.ts';
import { LASH_HALF_CONE, LASH_REACH_M, crackOf, cracking } from '../player/animaPoses.ts';
import type { DrawnFigure } from './attackFeel.ts';
import { seenFighter } from './seenFighters.ts';
import { AnimaMoments, type AnimaScreen, QUIET, animaOf } from './animaMoment.ts';
import { chainMarks, chainVerdict } from './chainLooks.ts';
import { EVENT, HOW } from './cues.ts';
import { HealLights, type HealScreen, QUIET_HEAL } from './healLight.ts';
import { liftIn } from './hover.ts';
import { SPELLS } from '../network/artMessages.ts';
import type { Fighting } from './fighting.ts';
import { motionReduced } from '../plus/kit.ts';
import type { Sparks } from './sparks.ts';
import { DRAWERS, type Kept, TRAILED, TRAIL_S, ended, landed } from './spellDrawers.ts';
import type { KeptSpell } from './spellEffects.ts';
import { Lands } from './spellLands.ts';
import { Tails, risingMotes } from './spellLines.ts';
import {
  BLAZE,
  CHEST_M,
  type Frame,
  type Point,
  type SeenFoe,
  type SeenPlayer,
  TICK_S,
  VOLT,
  apartFrom,
  onBody,
} from './spellPlaces.ts';
import { GLINTS, Laid, STAR, billboard } from './spellPixels.ts';

/** A Breach's bell and its Watchers, by their foe numbers (foes' `roster.rs` BELL and IDOL): the room's spells pass
 *  them by (`arts_pass_by`). */
export const BREACH_BELL = 46;
export const BREACH_WATCHER = 41;
/** How far up or down a lash's crack reaches a foe (metres), as the room's spells do (`SPELL_HEIGHT`). */
const CRACK_HEIGHT_M = 2;
/** The sparks a Charged foe throws a second. */
const CRACKLE_SPARKS = 24;
/** Past this long with no new snapshot (seconds), the room's word has stopped (the link lost, or sent away): its
 *  spells are drawn no longer. */
const STALE_S = 0.25;
/** An Anima first seen this young (ticks) was cast just now: its moment plays. Older, a player came upon it. */
const RELEASE_FRESH_TICKS = 12;

/** Where the page draws each figure: the foes' and the other players', by the room's number; and, where the page
 *  knows them, each player's figure as drawn (`figures`, the player's own among them), the eye's right across the
 *  ground that every card is turned along, and each body's forge points as they have come, from which the spells
 *  read the drawn hands (`forgeHands.ts`). */
export interface Drawn {
  readonly foes: ReadonlyMap<number, { readonly x: number; readonly y: number; readonly z: number }>;
  readonly others: ReadonlyMap<number, { readonly x: number; readonly y: number; readonly z: number }>;
  readonly figures?: ReadonlyMap<number, DrawnFigure>;
  readonly right?: readonly [number, number];
  readonly points?: (body: string) => ForgePoints | undefined;
}

/** The element an Art glows in, by its number; none for one unknown. */
export function elementOfArt(art: number | undefined): GlowLook {
  const element = arts.arts.find((one) => one.id === art)?.element;
  return element === 1 || element === 2 || element === 3 ? element : 0;
}

/** Every player in the fight at `clock`, seen from `eye`: the player's own fighter as the page predicts it, the
 *  others where `drawn` has their figures (as the room sent them, with none), each with what they are doing, how high
 *  a Tempest holds them, and their drawn hands where the page knows them and an Anima is drawn from them, laid in
 *  `hands`. */
function playersOf(
  fight: Fighting,
  drawn: Drawn | null,
  clock: number,
  eye: Point,
  hands: Map<number, [[number, number, number], [number, number, number]]>,
): SeenPlayer[] {
  const own = fight.own;
  const lift = (id: number) => liftIn(fight, id, clock);
  // Only an Anima out is drawn from the hands: no one else's are read.
  const handsOf = (id: number, statuses: Statuses | undefined) => {
    const shown = drawn?.figures?.get(id)?.shown;
    if (!shown || !drawn?.right || !animaOut(statuses)) return null;
    let into = hands.get(id);
    if (!into)
      hands.set(
        id,
        (into = [
          [0, 0, 0],
          [0, 0, 0],
        ]),
      );
    return shownHands(drawn.points?.(shown.body), shown, eye, drawn.right, into);
  };
  const seen: SeenPlayer[] = own
    ? [
        {
          id: fight.player,
          feet: [own.x, own.y, own.z],
          aim: own.aim,
          statuses: own.statuses,
          action: own.action,
          lift: lift(fight.player),
          hands: handsOf(fight.player, own.statuses),
          anim: drawn?.figures?.get(fight.player)?.shown?.anim,
        },
      ]
    : [];
  for (const [id, other] of fight.others) {
    const { x, y, z } = drawn?.others.get(id) ?? other.body;
    const { statuses, action } = other.fighter
      ? seenFighter(other.fighter)
      : { statuses: undefined, action: undefined };
    const anim = drawn?.figures?.get(id)?.shown?.anim;
    seen.push({
      id,
      feet: [x, y, z],
      aim: other.body.facing,
      statuses,
      action,
      lift: lift(id),
      hands: handsOf(id, statuses),
      anim,
    });
  }
  return seen;
}

/** The living foe nearest `caster`'s aim within a lash's reach, height and cone, among those the room's crack strikes
 *  (room's `crack`: foes, not the players' side, none its spells pass by), the first by number of two alike, as the
 *  room's is; none for a crack that strikes none. */
function crackStrikes(fight: Fighting, caster: SeenPlayer, foes: readonly SeenFoe[]): number | null {
  let struck: number | null = null;
  let nearest = Infinity;
  const ring = fight.bossRing;
  const inRing = (x: number, y: number) => !!ring && Math.hypot(x - ring[0], y - ring[1]) <= ring[2];
  for (const foe of foes) {
    const [east, south] = [foe.feet[0] - caster.feet[0], foe.feet[1] - caster.feet[1]];
    const kept = fight.foes.get(foe.id);
    const view = kept?.view;
    const across = Math.hypot(east, south) > LASH_REACH_M || Math.abs(foe.feet[2] - caster.feet[2]) > CRACK_HEIGHT_M;
    if (across || !kept || !view || view.side !== 'foes' || view.action.kind === 'dead') continue;
    // Those the room's spells pass by: a deck's crew who gave up, a Breach's bells and Watchers, and any across a
    // boss's ring from the caster.
    const passed = fight.inBreach && (kept.type === BREACH_BELL || kept.type === BREACH_WATCHER);
    if (
      passed ||
      fight.spared.has(foe.id) ||
      inRing(foe.feet[0], foe.feet[1]) !== inRing(caster.feet[0], caster.feet[1])
    )
      continue;
    const turn = Math.atan2(east, -south) - caster.aim;
    const off = Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn)));
    // The room meets its foes by number and keeps the first of two alike.
    const nearer = off < nearest || (off === nearest && struck !== null && foe.id < struck);
    if (off <= LASH_HALF_CONE && nearer) [struck, nearest] = [foe.id, off];
  }
  return struck;
}

/** Every foe in the fight but those still arriving, which no spell meets until they land, where `drawn` has its
 *  figure (as the room sent it, with none). */
function foesOf(fight: Fighting, drawn: Drawn | null): SeenFoe[] {
  return [...fight.foes.values()].flatMap((kept) => {
    if (kept.arrival) return [];
    const { x, y, z } = drawn?.foes.get(kept.id) ?? kept.view;
    return [{ id: kept.id, feet: [x, y, z] }];
  });
}

/** Player `id`'s statuses as the fight last had them: the player's own as predicted, another's as the room sent. */
function statusesIn(fight: Fighting, id: number): Statuses | undefined {
  const fighter = fight.others.get(id)?.fighter;
  return id === fight.player ? fight.own?.statuses : fighter ? seenFighter(fighter).statuses : undefined;
}

/** Whether player `id` is Veiled: their figure is drawn faint and shimmering. */
export function veiledIn(fight: Fighting, id: number): boolean {
  return (statusesIn(fight, id)?.veiled ?? 0) > 0;
}

/** Whether player `id` is Hasted: their figure is lit round its edge in Volt. */
export function hastedIn(fight: Fighting, id: number): boolean {
  return (statusesIn(fight, id)?.haste ?? 0) > 0;
}

/** Whether `statuses` hold an Anima in the hands, drawn from them: Tempest or the Shadow Lashes. */
const animaOut = (statuses: Statuses | undefined): boolean =>
  (statuses?.tempest ?? 0) > 0 || (statuses?.lashes ?? 0) > 0;

/** Whether player `id` holds an Anima in their hands: only then are their drawn hands read (`forgeHands.ts`). */
export const handsHeldIn = (fight: Fighting, id: number): boolean => animaOut(statusesIn(fight, id));

/** The element player `id`'s cast glows in: the Art of the last spell of theirs the room sent; none before one. */
export const castLookOf = (fight: Fighting, id: number): GlowLook => elementOfArt(fight.spells.arts.get(id));

/** A Charged foe crackling where its feet stand: Volt's sparks thrown off it. Its arcs are its card's own, inside
 *  its figure (player/cardLooks.ts). */
function crackle(frame: Frame, feet: Point): void {
  const thrown = Math.floor(CRACKLE_SPARKS * frame.seconds + frame.random());
  for (let spark = 0; spark < thrown; spark++)
    frame.sparks.burst(onBody(feet, frame.eye, frame.random(), frame.random()), [0, 0], 1, VOLT, 0.5);
}

/** Something to draw this frame, and how far from the eye it stands: what stands is laid far to near. */
interface Job {
  readonly far: number;
  readonly run: () => void;
}

/** A spell drawn: as the room last sent it, where it was last drawn, and what its drawer keeps of it. */
interface Shown {
  spell: KeptSpell;
  place: Point;
  readonly kept: Kept;
}

/**
 * Draws every spell in a fight, frame by frame, as mark vertices: each one glided between the room's snapshots as
 * the figures are, through its start, its life and its end, with what it leaves as it lands. The fight's sparks carry
 * the embers, motes and sparks it throws.
 */
export class SpellLooks {
  private readonly sparks: Sparks;
  private readonly random: () => number;
  private readonly shown = new Map<number, Shown>();
  private readonly glides = new Glides();
  private readonly trails = new Tails();
  private readonly lands = new Lands();
  private readonly anima = new AnimaMoments();
  private readonly heals = new HealLights();
  private readonly hits: FightEvent[] = [];
  /** Each caster's lash's foe and their newest crack's age, made again each frame in place. */
  private readonly cracks = new Map<number, number>();
  private readonly crackAges = new Map<number, number>();
  /** Each player's drawn hands, laid in place each frame. */
  private readonly hands = new Map<number, [[number, number, number], [number, number, number]]>();
  private readonly chains: FightEvent[] = [];
  /** The room tick of the last snapshot drawn from, and the seconds since it came. */
  private tick = Number.NaN;
  private since = 0;
  /** The vertices laid each frame: on the ground, and standing, laid after them in the answer. */
  private readonly ground = new Laid();
  private readonly standing = new Laid();

  constructor(sparks: Sparks, random: () => number = Math.random) {
    this.sparks = sparks;
    this.random = random;
  }

  /** The player's own screen as their Anima's release takes it: its edge frame and the view's push in. */
  get screen(): AnimaScreen {
    return this.since > STALE_S ? QUIET : this.anima.screen;
  }

  /** The player's own screen as their heal takes it through their own eyes: its edge and the motes rising there. */
  get healScreen(): HealScreen {
    return this.since > STALE_S ? QUIET_HEAL : this.heals.screen;
  }

  /** Takes a frame's fight events: each spell that lands on a foe marks where it lands, and each Atheric's leap or
   *  burst where it went, the next frame drawn; each drink's heal lights its drinker. */
  struck(events: readonly FightEvent[]): void {
    this.heals.heard(events);
    for (const event of events) {
      if (event.how === HOW.spell && event.kind === EVENT.hit && this.hits.length < 64) this.hits.push(event);
      if (chainVerdict(event) && this.chains.length < 64) this.chains.push(event);
    }
  }

  /** The marks of every spell in `fight`, and of the statuses that show, seen from `eye`: `seconds` the frame's (none
   *  while the fight waits) and `clock` the page's, each figure where `drawn` has it, and the first person's fists
   *  where `ownHands` lays them in the world (left, then right) while it shows them. The answer is the looks' own and
   *  holds until the next call. */
  marks(
    fight: Fighting,
    eye: Point,
    seconds: number,
    clock: number,
    drawn: Drawn | null = null,
    ownHands: readonly [Point | null, Point | null] | null = null,
  ): number[] {
    if (fight.roomTick !== this.tick) [this.tick, this.since] = [fight.roomTick, 0];
    else this.since += seconds;
    const { ground, standing } = this;
    ground.clear();
    standing.clear();
    if (this.since > STALE_S) {
      this.lands.clear();
      this.hits.length = 0;
      this.chains.length = 0;
      this.heals.clear();
      return ground.laid();
    }
    for (const id of this.hands.keys()) if (id !== fight.player && !fight.others.has(id)) this.hands.delete(id);
    const [players, foes] = [playersOf(fight, drawn, clock, eye, this.hands), foesOf(fight, drawn)];
    const frame: Frame = {
      ground,
      out: standing,
      eye,
      seconds,
      clock,
      sparks: this.sparks,
      random: this.random,
      players,
      foes,
      own: fight.player,
      ownHands,
      cracks: this.cracksOf(fight, players, foes),
    };
    const jobs: Job[] = [];
    this.spells(fight, frame, jobs);
    this.statuses(fight, frame, jobs);
    this.heals.frame(frame, jobs, motionReduced());
    const own = players.find((player) => player.id === fight.player);
    this.anima.frame(frame, fight.castSent, own?.feet ?? null);
    this.lands.jobs(frame, jobs);
    jobs.sort((first, second) => second.far - first.far);
    for (const job of jobs) job.run();
    ground.append(standing);
    return ground.laid();
  }

  /** The foe each caster's lash cracks out to, by the caster's number: another's newest crack's struck foe nearest its
   *  aim, as the room sent it; the player's own, at once where their predicted crack strikes (`crackStrikes`), the
   *  room's word taking over only once it is of this crack, never an earlier one's. One that strikes none has none. */
  private cracksOf(fight: Fighting, players: readonly SeenPlayer[], foes: readonly SeenFoe[]): Map<number, number> {
    const { cracks, crackAges } = this;
    cracks.clear();
    crackAges.clear();
    for (const spell of fight.spells.spells.values()) {
      const was = crackAges.get(spell.caster);
      if (spell.kind !== SPELLS.crack || (was !== undefined && spell.age >= was)) continue;
      crackAges.set(spell.caster, spell.age);
      if (spell.seeks === null) cracks.delete(spell.caster);
      else cracks.set(spell.caster, spell.seeks);
    }
    const own = players.find((player) => player.id === fight.player);
    const action = own?.action;
    if (!own || action?.kind !== 'attack' || !crackOf(action) || !cracking(own.statuses?.lashes, action)) return cracks;
    // The room's crack is this one's only if it is no older than this crack's blow: an older one is the last crack's.
    const roomAge = crackAges.get(own.id);
    if (roomAge !== undefined && roomAge <= action.elapsed - action.strike + 1) return cracks;
    const struck = crackStrikes(fight, own, foes);
    if (struck === null) cracks.delete(own.id);
    else cracks.set(own.id, struck);
    return cracks;
  }

  /** Every spell's job this frame, each glided to its place; an Anima's moment as it is first seen, the mark each
   *  leaves the frame after it goes, and the marks of the spells that landed. */
  private spells(fight: Fighting, frame: Frame, jobs: Job[]): void {
    const { lands } = this;
    const present = new Set<number>();
    const frameTicks = frame.seconds / TICK_S;
    for (const spell of fight.spells.spells.values()) {
      present.add(spell.id);
      const place = this.glides.follow(spell.id, spell.at, fight.roomTick, frameTicks);
      const caster = frame.players.find((player) => player.id === spell.caster);
      let shown = this.shown.get(spell.id);
      const first = !shown;
      if (!shown) {
        shown = {
          spell,
          place,
          kept: { aim: caster?.aim ?? 0, heading: caster?.aim ?? 0, mark: null, markAt: 0, marked: 0, over: false },
        };
        this.shown.set(spell.id, shown);
        if (animaOf(spell.kind) && spell.age <= RELEASE_FRESH_TICKS) {
          const feet = caster?.feet ?? ([spell.at[0], spell.at[1], spell.at[2] - CHEST_M] as const);
          this.anima.release(frame, lands, spell.kind, spell.caster, feet, caster?.aim ?? 0);
        }
      }
      [shown.spell, shown.place] = [spell, place];
      const trail = TRAILED.has(spell.kind) ? this.trails.add(spell.id, place, frame.clock, TRAIL_S) : [];
      const where = { at: place, first, trail, kept: shown.kept };
      const draw = DRAWERS[spell.kind];
      if (draw) jobs.push({ far: apartFrom(frame.eye, place), run: () => draw(frame, spell, where, lands) });
    }
    const kinds = new Map<number, Set<number>>();
    const cast = (spell: KeptSpell) => {
      const own = kinds.get(spell.caster) ?? new Set<number>();
      kinds.set(spell.caster, own.add(spell.kind));
    };
    for (const [id, shown] of this.shown) {
      if (this.hits.length > 0) cast(shown.spell);
      if (present.has(id)) continue;
      ended(frame, shown.spell, shown.place, shown.kept, lands);
      this.shown.delete(id);
    }
    this.glides.keep(present);
    this.trails.keep(present);
    for (const hit of this.hits) {
      const foe = frame.foes.find((one) => one.id === hit.defender);
      const look = castLookOf(fight, hit.striker);
      if (foe && look) landed(frame, kinds.get(hit.striker) ?? new Set(), foe.feet, look, lands);
    }
    this.hits.length = 0;
    chainMarks(frame, this.chains, lands);
    this.chains.length = 0;
  }

  /** The jobs of the statuses that show on the world: motes off the Linked, where they hover, a Charged foe's
   *  crackle. */
  private statuses(fight: Fighting, frame: Frame, jobs: Job[]): void {
    for (const player of frame.players) {
      const { id, feet, statuses } = player;
      const far = apartFrom(frame.eye, feet);
      if ((statuses?.linked ?? 0) <= 0) continue;
      jobs.push({
        far,
        run: () => {
          const from = player.lift > 0 ? ([feet[0], feet[1], feet[2] + player.lift] as const) : feet;
          for (const mote of risingMotes(id, from, frame.clock))
            billboard(frame.out, GLINTS[mote.stop] ?? STAR, BLAZE, mote.at, frame.eye);
        },
      });
    }
    for (const foe of frame.foes) {
      if ((fight.foes.get(foe.id)?.statuses?.charge ?? 0) <= 0) continue;
      jobs.push({ far: apartFrom(frame.eye, foe.feet), run: () => crackle(frame, foe.feet) });
    }
  }
}
