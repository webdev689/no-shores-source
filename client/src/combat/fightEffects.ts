import type { GlowLook } from '../elementGlow.ts';
import type { FightEvent } from '../network/messages.ts';
import type { Fired } from '../rules/combatRules.ts';
import type { Block } from '../rules/movementRules.ts';
import { blowLook, feltNow } from './cues.ts';
import type { Fighting } from './fighting.ts';
import { Flashes } from './flashes.ts';
import { liftOf } from './hover.ts';
import { type Boosting, HoofDust } from './hoofDust.ts';
import { layBreakDust } from './breakDust.ts';
import { foeGlints } from './glints.ts';
import { aimConeMesh, aimRingMesh } from './casting.ts';
import { Impacts, warmImpactPictures } from './impacts.ts';
import { LATTICE } from './lattice.ts';
import { CRYSTAL } from './latticeLooks.ts';
import { KillLooks, warmKillPictures } from './killLooks.ts';
import { MARK_FLOATS, type TelegraphMark, marksMesh } from './marks.ts';
import { Sparks } from './sparks.ts';
import { type AnimaScreen, QUIET, showAnimaEdge } from './animaMoment.ts';
import { type HealScreen, QUIET_HEAL, showHealEdge } from './healLight.ts';
import { LOW_HEALTH } from './lowHealth.ts';
import { type Drawn, SpellLooks, castLookOf } from './spellLooks.ts';
import { NEAR_SMALL_M } from './spellPlaces.ts';
import { IMPACT_SPARKS, type Struck, Tracers, othersArrows } from './tracers.ts';
import { type GroundAt, shotBodies } from '../player/crosshair.ts';

type Point = readonly [number, number, number];

/**
 * What a fight throws up round its fighters, on any page: the struck figures' flashes, the frame each blow lands on
 * and each clash of steel, each kill's look, the sparks of shots come to rest, the tracers of every shot, and the
 * marks on the ground of the foes' telegraphed blows.
 */
export class FightEffects {
  readonly flashes = new Flashes();
  /** The element the player's own weapon glows in while drawn, as the page reads it each frame: their blows that land
   *  burst in it, and their shots' tracers and trails take it. */
  ownLook: GlowLook = 0;
  private readonly sparks = new Sparks();
  private readonly impacts = new Impacts();
  private readonly kills = new KillLooks(this.impacts.bits);
  private readonly tracers = new Tracers();
  private readonly spellLooks = new SpellLooks(this.sparks);
  /** The dust each rider's horse throws as its boost runs. */
  private readonly hooves = new HoofDust();
  /** The seconds the effects have run, which a Volt tracer jumps by. */
  private clock = 0;
  /** The player's own eye as the last frame laid its marks through it, in first person; none in third. */
  private ownEye: Point | null = null;
  /** The marks beyond the fight's own laid each frame, kept from frame to frame so none is made afresh. */
  private readonly more: number[] = [];
  /** Every mark as last laid, measured from its origin, grown to the most yet: what `marks` hands back. */
  private mesh = new Float32Array(0);
  /** What the shots did as the marks were last laid: the player's own let go, and where any stopped. */
  shotsHeard: { readonly fired: readonly Fired[]; readonly struck: readonly Struck[] } = { fired: [], struck: [] };
  /** The player's own hits foreseen as the events were last taken, felt with them (`feltNow`). */
  foreseen: readonly FightEvent[] = [];

  constructor() {
    warmImpactPictures();
    warmKillPictures();
  }

  /** Takes the fight's events since the last frame, `seconds` long, and hands them back for the display and the
   *  blood: each struck figure flashes, each blow and clash lands where `fight` has its fighters, and each kill
   *  shows; a foe killed in an element is handed to `dissolve` to dissolve in it. The player's own hits foreseen
   *  flash as they land, and the room's word on them flashes nothing more. */
  events(fight: Fighting, seconds: number, dissolve?: (id: number, look: GlowLook) => void): FightEvent[] {
    const events = fight.takeEvents();
    this.foreseen = fight.takeForeseen();
    this.clock += seconds;
    this.sparks.update(seconds);
    // A player a Tempest holds aloft is struck where their figure is drawn, up there.
    const where = (id: number) => {
      const fighter = id === fight.player ? fight.own : (fight.foes.get(id)?.view ?? fight.others.get(id)?.body);
      return fighter ? ([fighter.x, fighter.y, fighter.z + liftOf(fight, id)] as const) : null;
    };
    const spellLook = (caster: number) => castLookOf(fight, caster);
    const healthMax = fight.own?.healthMax ?? 0;
    const felt = feltNow(this.foreseen, events);
    this.flashes.update(felt, seconds, { player: fight.player, look: this.ownLook, spellLook, healthMax, where });
    this.spellLooks.struck(events);
    const lookOf = (event: FightEvent) => blowLook(event, { player: fight.player, own: this.ownLook, spellLook });
    const healthOf = (id: number) => (id === fight.player ? healthMax : (fight.foes.get(id)?.view.healthMax ?? null));
    this.impacts.update(events, seconds, { where, lookOf, healthOf });
    // A kill's chain leaps to no foe still arriving, which no blow meets until it lands.
    const foesBut = (id: number) =>
      [...fight.foes.values()].flatMap(({ id: other, view, arrival }) =>
        other !== id && !arrival && view.action.kind !== 'dead' ? [[view.x, view.y, view.z] as const] : [],
      );
    // Through the player's own eyes a kill near them pops in small stars.
    const eye = this.ownEye;
    const nearEye = (place: Point) =>
      eye !== null && Math.hypot(place[0] - eye[0], place[1] - eye[1], place[2] - eye[2]) < NEAR_SMALL_M;
    this.kills.update(events, seconds, { where, lookOf, foesBut, nearEye, ...(dissolve ? { dissolve } : {}) });
    return events;
  }

  /** The player's own screen as their Anima's release takes it: its edge frame and the view's push in. */
  get anima(): AnimaScreen {
    return this.spellLooks.screen;
  }

  /** The player's own screen as their heal takes it through their own eyes: a red edge and motes rising there. */
  get heal(): HealScreen {
    return this.spellLooks.healScreen;
  }

  /** Shows the player's own screen's edges from now on: the Anima's frame and the heal's red. */
  showEdges(): void {
    showAnimaEdge(this.anima);
    showHealEdge(this.heal);
  }

  /**
   * The marks to draw from an eye at `eye`, as `marksMesh` lays them from `origin`: every telegraphed blow, everyone
   * else's arrows, the sparks and the tracers. The player's own shots leave the weapon at `muzzleOf`'s point; the
   * tracers run on by `seconds` (none while the fight waits), a shot stopped by `blocks`, the ground, the sea (unless
   * `sea` says the place has none) or one of `bodies` (their feet) throwing sparks where it comes to rest; Dusk
   * Daggers' ring while it is aimed; and every spell in the room laid at the figures where `drawn` has them (through
   * the player's own eyes, `firstPerson`, from the fists at `ownHands`), aloft by the page's `clock`; where blows land
   * and kills fall; and the dust each of the `riders`' horses throws. The marks are the effects' own, good a frame.
   */
  marks(
    fight: Fighting,
    seconds: number,
    where: {
      readonly eye: Point;
      readonly blocks: readonly Block[];
      readonly bodies: readonly Point[];
      readonly muzzleOf: (shot: Fired) => Point;
      readonly origin?: Point;
      readonly groundAt?: GroundAt;
      readonly sea?: boolean;
      readonly more?: readonly number[];
      readonly drawn?: Drawn;
      readonly riders?: readonly Boosting[];
      readonly ownHands?: readonly [Point | null, Point | null] | null;
      readonly firstPerson?: boolean;
      readonly clock?: number;
    },
  ): Float32Array {
    // A companion's telegraphed blows threaten no player: only foes' are marked.
    const telegraphs = [...fight.foes.values()].flatMap((kept): TelegraphMark[] =>
      kept.view.action.kind === 'telegraph' && kept.view.side === 'foes' ? [kept.view.action] : [],
    );
    const { eye, blocks, bodies, muzzleOf, origin, groundAt, sea, more = [], drawn = null, riders } = where;
    if (riders) this.hooves.frame(riders, where, seconds);
    const fired = fight.fired.splice(0);
    this.tracers.fired(fired, muzzleOf);
    this.tracers.seen(fight.takeShots(), fight.player);
    // The player's own arrows fly as the room flies them: past the dead and their own side.
    const targets = drawn ? shotBodies(drawn.foes, fight.foes) : bodies;
    for (const impact of this.tracers.update(seconds, blocks, bodies, groundAt, targets, sea))
      this.sparks.burst(impact.at, impact.back, IMPACT_SPARKS);
    this.shotsHeard = { fired, struck: this.tracers.struck };
    const look = this.ownLook;
    if (look) for (const head of this.tracers.ownHeads) this.sparks.trail(head, look, seconds);
    const latticeOf = (owner: number) => {
      const kind = LATTICE[fight.foes.get(owner)?.type ?? -1];
      return kind ? CRYSTAL[kind.strain] : null;
    };
    const traced = this.tracers.mesh(eye, fight.shots, fight.player, look, this.clock, latticeOf);
    const arrows = othersArrows(fight.shots, fight.player, latticeOf);
    const ring = fight.aimRing ? aimRingMesh(fight.aimRing) : [];
    const cone = fight.aimCone ? aimConeMesh(fight.aimCone, where.clock ?? this.clock) : [];
    const ownView = { hands: where.ownHands ?? null, firstPerson: where.firstPerson ?? false, groundAt };
    this.ownEye = ownView.firstPerson ? eye : null;
    const spells = this.spellLooks.marks(fight, eye, seconds, where.clock ?? this.clock, drawn, ownView);
    const glints = foeGlints(fight.foes.values(), eye);
    // Written over from the front and cut to its count: emptied, a list lets its room go and grows again each frame.
    const laid = this.more;
    let count = 0;
    for (const part of [traced, ring, cone, spells, more, glints]) for (const value of part) laid[count++] = value;
    if (laid.length !== count) laid.length = count;
    this.impacts.lay(laid, eye);
    this.kills.lay(laid, eye);
    this.hooves.lay(laid, eye);
    layBreakDust(laid, eye);
    const own = marksMesh(telegraphs, arrows, this.sparks.flying, [], origin);
    const total = own.length + laid.length;
    if (this.mesh.length < total) this.mesh = new Float32Array(2 ** Math.ceil(Math.log2(total)));
    this.mesh.set(own);
    for (let value = 0; value < laid.length; value++) {
      const axis = value % MARK_FLOATS;
      this.mesh[own.length + value] = (laid[value] ?? 0) - (axis < 3 ? (origin?.[axis] ?? 0) : 0);
    }
    return this.mesh.subarray(0, total);
  }
}

/** Takes both edges, and low health, off the player's screen: the fight is left. */
export function quietEdges(): void {
  showAnimaEdge(QUIET);
  showHealEdge(QUIET_HEAL);
  LOW_HEALTH.quiet();
}
