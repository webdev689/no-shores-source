import { type GlowElement, type GlowLook, glowField } from '../elementGlow.ts';
import { type DyeTable, PaletteSnap } from '../forge/dyes.ts';
import { cosmeticRamp, factionRamp } from '../forge/cosmetics.ts';
import { motionOf } from '../forge/dyeMotion.ts';
import { stillBit } from '../dyeMotionWgsl.ts';
import type { ForgeStore } from '../forge/store.ts';
import type { ForgeLooks } from '../forge/looks.ts';
import type { Gpu } from '../gpu.ts';
import { ClimbHands, type ClimbShown } from './climbHands.ts';
import { FirstPersonView, type ScreenQuad } from './firstPersonView.ts';
import {
  type FrameSource,
  type FramesTable,
  type Picture,
  type Worn,
  FramePainter,
  castPicture,
  forgeName,
  weaponPicture,
} from './fpFrames.ts';
import {
  Bob,
  ChainSwing,
  DESIGN_HEIGHT,
  DESIGN_WIDTH,
  LOWERED_GONE,
  RUN_FRAMES,
  lowerDrop,
  lowerStep,
  runFrameAt,
  Sway,
  swayFrame,
} from './fpMotion.ts';
import { type HandView, type HandsEvents, Hands, SWAY_FRAMES, SWAY_RECORD, type Swing, everyView } from './hands.ts';
import { type Hand, type HandsPlan, type Holding, handsPlan } from './handsLaw.ts';
import { HORSE_KEY, type Wanted, climbWanted, flaskWanted, rideWanted, runWanted } from './fpWanted.ts';
import {
  FLASK_FRAMES,
  LIGHT_FRAMES,
  SHIELD_FRAMES,
  crossbowPicture,
  flaskFrame,
  gunPicture,
  lightPicture,
  shieldPicture,
} from './heldPictures.ts';
import { type Gait, type RideShot, RIDE_AHEAD, RideMotion } from './riding.ts';
import { toolAhead, toolWanted } from './toolPictures.ts';
import {
  MUZZLE,
  SWORD_DROP,
  SWORD_RIGHT,
  atOwnPlace,
  castPlace,
  ducks,
  holds,
  swayedQuad,
  zoomedOnScreen,
} from './fpPlaces.ts';
import type { Armed, FirstPersonState } from './fpState.ts';
import { type FpAnima, animaWanted, castSteps, knuckleAt, knuckleOn } from './animaHands.ts';
import type { AttackInput } from './weaponMachine.ts';

export type { FirstPersonState } from './fpState.ts';

const armedKey = (armed: Armed) => `${armed.right ?? ''}/${armed.left ?? ''}`;

/** What a blow of the player's own met, as the first person shows it: it landed, or it was blocked (or blocked one). */
export type Contact = 'landed' | 'blocked';
/** A landed blow jolts the hands down this many design pixels, a block this many, for this many seconds (three
 *  frames at 60 a second, whatever the screen's rate); a landed blow's white rim lights the weapon for one such frame,
 *  and always for the first frame drawn after it. */
const JOLT = { landed: 2, blocked: 4, seconds: 3 / 60, rim: 1 / 60 } as const;

/** What the first person draws with: a texture a picture or an outline's field, and the quads over the scene. */
export type QuadDrawer = Pick<FirstPersonView, 'texture' | 'glow' | 'forget' | 'draw'>;

/** A composed picture kept on the GPU: its texture, and its outline's field in each element it has glowed in. */
interface Kept {
  readonly texture: GPUTexture;
  readonly picture: Picture;
  readonly glows: Partial<Record<GlowElement, GPUTexture>>;
}

/** A held light's flame steps a frame this often, and a shield a frame toward its pose this often: our own pace. */
const FLAME_STEP = 0.1;
const SHIELD_STEP = 0.05;
/** A shield at rest is held a frame below raised, and raised whole for a block. */
const SHIELD_REST = 1;
const SHIELD_BLOCK = 0;
/** Composed pictures kept on the GPU before all are let go and composed again as needed. */
const KEPT_PICTURES = 1500;
const STILL: AttackInput = { attackHeld: false, attackPressed: false, attackReleased: false };

const gaitOf = (state: FirstPersonState): Gait => (!state.moving ? 'stand' : state.running ? 'gallop' : 'walk');
/** The first person: the weapons, the held things or the hands in view, swung by the attack button and drawn over the
 *  scene. */
export class FirstPerson {
  private readonly view: QuadDrawer;
  private source: FrameSource;
  /** The cosmetic dye and the factions' colours the pictures were composed in. */
  private dye = '';
  private readonly chain = new ChainSwing();
  private readonly bob = new Bob();
  /** The weapon's sway as it is held (`Sway`), design pixels across and down; none on a wall or a horse. */
  private readonly sway = new Sway();
  private swayed: readonly [number, number] = [0, 0];
  private readonly hands: Hands;
  private readonly ride: RideMotion;
  private plan: HandsPlan | null = null;
  private lower = 0;
  private readonly climbHands = new ClimbHands();
  private climbShown: ClimbShown = { grips: [], reach: null };
  /** The screen's width over its height when last drawn with a size, the lens the hands on a wall are pinned
   *  through. */
  private aspect = DESIGN_WIDTH / DESIGN_HEIGHT;
  /** How far a shield or a torch has ducked out of a strike's way, 0 held to 1 gone below the screen. */
  private duck = 0;
  private castClock: number | null = null;
  private cast = castSteps(false);
  private wasCasting = false;
  private flameClock = 0;
  private shield = SHIELD_REST;
  private shieldClock = 0;
  private look = '';
  /** The coat and barding the ridden horse wears. */
  private horse: { readonly coat: string | null; readonly barding: string | null } = { coat: null, barding: null };
  /** The other loadout's hands whose pictures were last asked for ahead of a swap. */
  private spareLook = '';
  /** The tool in hand whose frames were last asked for ahead, with the pictures let go since: asked again after. */
  private toolLook = '';
  /** The factions' colours the drawn loadout's weapons wear, which each of their pictures is kept by. */
  private armed: Armed = {};
  private wanted: Wanted[] = [];
  private shown: ScreenQuad[] = [];
  /** The Anima's knuckles as the pictures on the screen show them (left, then right), and the fists handed out from
   *  them, laid in place. */
  private knuckles: readonly [readonly [number, number] | null, readonly [number, number] | null] = [null, null];
  private readonly fistAt: [[number, number], [number, number]] = [
    [0, 0],
    [0, 0],
  ];
  private readonly fistsShown: [readonly [number, number] | null, readonly [number, number] | null] = [null, null];
  /** The Anima whose first-person hands were last asked for ahead, and in what. */
  private warmed = '';
  private drawnMuzzle: readonly [number, number] | null = null;
  private zoom = 1;
  private readonly kept = new Map<string, Kept | null>();
  private readonly loading = new Set<string>();
  /** How many times every picture was let go: one composing from before then is out of date when it lands. */
  private lettings = 0;
  /** Picks each swing's direction as a share of DFO's six, as each swing begins; a fight's rules may choose it, and
   *  may be set to once the first person is open. */
  strokes: () => number;
  /** The element each hand's weapon glows in (the right, then the left), as the one who sees it sets it. */
  glow: readonly [GlowLook, GlowLook] = [0, 0];
  /** How hard the weapons' glow surges (1 at rest), as the one who sees it sets it each frame. */
  surge = 1;
  /** The hands' jolt from the last contact (design pixels, and when it came, page seconds), whether the weapon's rim
   *  is still to be drawn once, and when a landed blow last threw the element off the blade. */
  private jolt = { pixels: 0, at: -Infinity };
  private rimOwed = false;
  private burstAt: number | null = null;

  constructor(view: QuadDrawer, source: FrameSource, random: () => number = Math.random, strokes = random) {
    this.view = view;
    this.source = source;
    this.strokes = strokes;
    this.hands = new Hands(() => this.strokes());
    this.ride = new RideMotion(random);
  }

  /** Opens the first person on the forge's published pictures, with their placement and Daggerfall's colours. */
  static async open(gpu: Gpu, store: ForgeStore, strokes: () => number = Math.random): Promise<FirstPerson> {
    const [frames, dyes, looks] = await Promise.all([
      store.table<FramesTable>('frames'),
      store.table<DyeTable>('dyes'),
      store.table<ForgeLooks>('looks'),
    ]);
    const painter = new FramePainter(dyes, new PaletteSnap(dyes.palette));
    const source = { strip: (path: string) => store.strip(path), frames, dyes, painter, looks };
    return new FirstPerson(new FirstPersonView(gpu), source, Math.random, strokes);
  }

  /** The blow or shot under way: its direction (null for a bow, a gun or a crossbow), how far through it, the hand that
   *  threw it and whether the hands take turns as a pair; null at rest. */
  get swing(): Swing | null {
    return this.hands.swing;
  }

  /** A blow of the player's own met something: landed, the weapon takes a white rim for a frame and throws its
   *  element off as a burst, and the hands jolt down 2 design pixels for 3 frames; blocked, they jolt 4. Never a
   *  trail: the first person strikes without one. */
  contact(kind: Contact): void {
    const now = performance.now() / 1000;
    this.jolt = { pixels: JOLT[kind], at: now };
    if (kind === 'landed') [this.rimOwed, this.burstAt] = [true, now];
  }

  /** Ends any swing or draw under way at once, with no blow and no arrow: the fight's rules ended it (a dodge, a
   *  flinch, a guard, a draw let go too soon to shoot). */
  cancel(): void {
    this.hands.cancel();
  }

  /** Ends every reload under way at once: the fight's rules are not reloading, so the next shot they let go plays. */
  loaded(): void {
    this.hands.loaded();
  }

  /** Moves the first person on by `seconds`: the swings and shots, the cast, the bob, the chain, the climb, the ride
   *  and the held things. Answers the blow that lands now and whether a shot leaves, and from which hand, so the figure
   *  seen from outside can match them. */
  update(seconds: number, input: AttackInput, state: FirstPersonState): HandsEvents {
    this.plan = state.drawn ? handsPlan(state.right, state.left) : null;
    this.zoom = state.zoom ?? 1;
    const worn: Worn = {
      hands: state.armour.gauntlets ? forgeName(state.armour.gauntlets) : null,
      feet: state.armour.boots ? forgeName(state.armour.boots) : null,
    };
    if (state.casting && !this.wasCasting && !this.hands.busy)
      [this.castClock, this.cast] = [0, castSteps(state.calling)];
    this.wasCasting = state.casting;
    if (this.castClock !== null) {
      this.castClock += seconds;
      if (this.castClock >= this.cast.records.length * this.cast.step) this.castClock = null;
    }
    this.lower = lowerStep(this.lower, state.climbing, seconds);
    const look = { yaw: state.yaw ?? 0, pitch: state.pitch ?? 0, fov: state.fov ?? 0, aspect: this.aspect };
    this.climbShown = this.climbHands.step(seconds, state.climb ?? null, look, this.lower);
    const free = this.castClock === null && this.lower < 0.5;
    const motion = { running: state.running && state.moving && !state.mounted, stride: state.stride };
    const events = this.hands.update(seconds, free ? input : STILL, this.plan, motion, state.pace ?? null);
    this.hands.pose(state.pose ?? null);
    this.duck = lowerStep(this.duck, ducks(this.plan?.held) && this.hands.swing ? 1 : 0, seconds);
    const walking = state.moving && !state.mounted;
    const drop = this.bob.step(seconds, state.stride, walking, state.running) + lowerDrop(this.lower);
    const held = this.lower < 0.001 && !state.mounted;
    const looked = held ? { yaw: state.yaw ?? 0, pitch: state.pitch ?? 0 } : null;
    this.swayed = this.sway.step(seconds, looked, state.stride, walking, state.running);
    const sway = this.chain.step(seconds, !walking ? 0 : state.running ? 2 : 1);
    this.flameClock += seconds;
    this.stepShield(seconds, !!state.blocking);
    const shot = state.mounted ? this.ride.step(seconds, gaitOf(state), state.yaw ?? null) : null;

    this.horse = state.horse ?? this.horse;
    // A new dye, a faction's colour on the gauntlets or the boots, or a new body (whose sets' light a covering colour
    // is laid by) recolours every hand and foot: what was composed in the old is let go, but the horse. The weapons'
    // colours are in their own pictures' keys, so a swap keeps them.
    const { hands, feet, right, left } = state.own ?? {};
    this.armed = { right, left };
    const dyed = [state.dye ?? '', hands, feet, state.body].join('|');
    if (dyed !== this.dye) {
      this.dye = dyed;
      const { palette } = this.source.dyes;
      const own = { hands: factionRamp(hands, palette), feet: factionRamp(feet, palette) };
      const body = state.body ?? this.source.body;
      const [dye, moves] = [cosmeticRamp(state.dye, palette), motionOf(state.dye)];
      this.source = { ...this.source, dye, moves, own, ...(body ? { body } : {}) };
      this.letGo((key) => key.startsWith(HORSE_KEY));
      [this.look, this.spareLook] = ['', ''];
    }
    const lookKey = `${state.right}|${state.left}|${state.drawn}|${worn.hands}|${worn.feet}|${!!state.mounted}|${this.horse.coat}|${this.horse.barding}`;
    this.wanted = this.wantedNow(state, worn, drop, sway, shot);
    // What is wanted now is asked for first, ahead of the rest of a new look's pictures.
    for (const wanted of this.wanted) this.request(wanted);
    const toolLook = state.tool ? `${state.tool.tool}|${this.lettings}` : '';
    if (state.tool && toolLook !== this.toolLook)
      for (const ahead of toolAhead(this.source, state.tool.tool)) this.request(ahead);
    this.toolLook = toolLook;
    if (lookKey !== this.look) {
      this.look = lookKey;
      this.prefetch(worn, !!state.mounted);
    }
    const spare = state.spare ?? null;
    const spareKey = spare
      ? `${spare.right}|${spare.left}|${worn.hands}|${worn.feet}|${armedKey(spare.own ?? {})}`
      : '';
    if (spare && spareKey !== this.spareLook)
      this.prefetchHands(handsPlan(spare.right, spare.left), worn, spare.own ?? {});
    this.spareLook = spareKey;
    this.warmAnima(state, worn);
    return events;
  }

  private stepShield(seconds: number, blocking: boolean): void {
    const target = blocking ? SHIELD_BLOCK : SHIELD_REST;
    this.shieldClock += seconds;
    while (this.shieldClock >= SHIELD_STEP) {
      this.shieldClock -= SHIELD_STEP;
      this.shield += Math.sign(target - this.shield);
    }
  }

  private wantedNow(state: FirstPersonState, worn: Worn, drop: number, sway: number, shot: RideShot | null): Wanted[] {
    // An Anima's hands stay through a Tenet's cast.
    if (this.castClock !== null && !state.anima) {
      const record = this.cast.records[Math.floor(this.castClock / this.cast.step)] ?? 0;
      const element = state.element ?? 'magic';
      const glow = state.castGlow ?? null;
      const ask = () => castPicture(this.source, element, record, worn.hands, glow);
      const key = `cast|${element}|${glow}|${record}|${worn.hands}`;
      return [
        { key, ask, place: castPlace(record, element, false) },
        { key, ask, place: castPlace(record, element, true) },
      ];
    }
    const light = { element: state.element ?? 'shock', glow: state.castGlow ?? null };
    const anima = animaWanted(state.anima, this.source, worn, drop, light);
    const drinking = state.drinking ?? null;
    if (anima) {
      // The reins, a drink's flask and a climb's hands show over the Anima's hands while they last.
      const over: Wanted[] = [...anima, ...(shot ? rideWanted(this.source, shot, worn, this.plan, this.horse) : [])];
      if (drinking !== null) over.push(flaskWanted(this.source, worn, flaskFrame(drinking), drop));
      if (this.lower > 0.001 && !shot) over.push(...climbWanted(this.source, this.climbShown, worn));
      return over;
    }
    const wanted: Wanted[] = shot ? rideWanted(this.source, shot, worn, this.plan, this.horse) : [];
    // On a horse an empty hand holds its rein, not its fist up.
    const views = this.hands.views().filter((view) => !shot || holds(view.holding));
    if (this.lower < LOWERED_GONE) {
      if (drinking !== null) wanted.push(flaskWanted(this.source, worn, flaskFrame(drinking), drop));
      else if (state.tool)
        wanted.push(toolWanted(this.source, state.tool, drop, { fov: state.fov ?? 0, aspect: this.aspect }));
      else if (state.running && !shot && (!this.plan || this.hands.bareAtRest)) {
        for (const left of [false, true])
          wanted.push(runWanted(this.source, worn, runFrameAt(state.stride, left), left, drop));
      } else {
        if (this.plan?.held) wanted.push(this.heldWanted(this.plan.held, worn, drop));
        wanted.push(...views.map((view) => this.viewWanted(view, worn, drop, sway)));
      }
    }
    if (this.lower > 0.001 && !shot) wanted.push(...climbWanted(this.source, this.climbShown, worn));
    return wanted;
  }

  /** The source a loadout's weapons are painted from: each in its faction's colour. */
  private sourceFor(armed: Armed): FrameSource {
    const { palette } = this.source.dyes;
    const weapons = { right: factionRamp(armed.right, palette), left: factionRamp(armed.left, palette) };
    return { ...this.source, own: { ...this.source.own, ...weapons } };
  }

  private viewWanted(view: HandView, worn: Worn, drop: number, sway: number, armed = this.armed): Wanted {
    const across = view.hand === 'left' ? view.dx : -view.dx;
    const { holding } = view;
    const resting = holding.kind === 'weapon' && holding.wielded.kind === 'sword' && view.record === 0;
    const aside = resting ? (view.flip ? -SWORD_RIGHT : SWORD_RIGHT) : 0;
    const place = atOwnPlace(view.flip, drop + view.dy + (resting ? SWORD_DROP : 0), view.lower, across + aside);
    const kind =
      holding.kind === 'shooter' ? holding.shooter.kind : holding.kind === 'weapon' ? holding.wielded.kind : '';
    const tip = view.hand === 'right' && !this.plan?.pair ? MUZZLE[kind] : undefined;
    if (holding.kind === 'shooter') {
      const { shooter } = holding;
      const key = `shot|${shooter.kind}|${shooter.metal}|${shooter.finish}|${worn.hands}|${view.record}-${view.frame}|${view.pairArt}`;
      const ask =
        shooter.kind === 'crossbow' && view.record === 0
          ? () => crossbowPicture(this.source, shooter, view.frame, view.pairArt)
          : () => gunPicture(this.source, shooter, worn.hands, view.record, view.frame);
      return { key, ask, place, hand: view.hand, ...(tip ? { tip } : {}) };
    }
    if (holding.kind !== 'weapon') return this.heldWanted(holding, worn, drop, this.heldFrame(holding), armed);
    const { wielded } = holding;
    let { record, frame } = view;
    if (wielded.kind === 'flail' && record === 0) [record, frame] = [SWAY_RECORD, swayFrame(sway, SWAY_FRAMES)];
    const key = `weapon|${wielded.kind}|${wielded.make}|${wielded.bow}|${worn.hands}|${worn.feet}|${record}-${frame}|${view.flip}|${view.hand}|${armedKey(armed)}`;
    const left = view.hand === 'left';
    const ask = () => weaponPicture(this.sourceFor(armed), wielded, worn, record, frame, view.flip, left);
    const hand = wielded.kind === 'fists' ? {} : { hand: view.hand };
    return { key, ask, place, ...hand, ...(tip ? { tip } : {}) };
  }

  /** A shield's frame is its pose's, raised to lowered; a light's its flame's. */
  private heldFrame(held: Holding): number {
    if (held.kind === 'shield') return Math.min(SHIELD_FRAMES - 1, Math.max(0, this.shield));
    return Math.floor(this.flameClock / FLAME_STEP) % LIGHT_FRAMES;
  }

  private heldWanted(
    held: Holding,
    worn: Worn,
    drop: number,
    frame = this.heldFrame(held),
    armed = this.armed,
  ): Wanted {
    const place = atOwnPlace(false, ducks(held) ? drop + lowerDrop(this.duck) : drop);
    if (held.kind === 'shield') {
      const key = `shield|${held.archive}|${held.metal}|${worn.hands}|${frame}|${armedKey(armed)}`;
      const ask = () => shieldPicture(this.sourceFor(armed), held.archive, held.metal, worn.hands, frame, held.layer);
      return { key, ask, place };
    }
    const light = held.kind === 'light' ? held.light : 'torch';
    const key = `light|${light}|${worn.hands}|${frame}`;
    return { key, ask: () => lightPicture(this.source, light, worn.hands, frame), place };
  }

  /** Asks for every picture a new look shows, so a swing's frames are ready before it needs them. */
  private prefetch(worn: Worn, mounted: boolean): void {
    for (let frame = 0; frame < RUN_FRAMES; frame++) this.request(runWanted(this.source, worn, frame, false, 0));
    // The flask's too, so a drink shows from its first frame.
    for (let frame = 0; frame < FLASK_FRAMES; frame++) this.request(flaskWanted(this.source, worn, frame, 0));
    if (mounted)
      for (const shot of RIDE_AHEAD)
        for (const wanted of rideWanted(this.source, shot, worn, this.plan, this.horse)) this.request(wanted);
    if (this.plan) this.prefetchHands(this.plan, worn);
  }

  /** Asks ahead for the first-person hands of the Anima the player charges (`state.warming`), in what they wear, so
   *  they show from its first frame: the hand aloft through its thrust, or the fists at rest and through each crack's
   *  frames, either hand. */
  private warmAnima(state: FirstPersonState, worn: Worn): void {
    const light = { element: state.element ?? 'shock', glow: state.castGlow ?? null };
    const key = `${state.warming ?? ''}|${worn.hands}|${worn.feet}|${light.element}|${light.glow}`;
    if (!state.warming || key === this.warmed) return;
    this.warmed = key;
    const ahead: FpAnima[] =
      state.warming === 'hover'
        ? [0, 0.3, 0.9].map((share) => ({ kind: 'hover', share }))
        : [
            { kind: 'lashes', crack: null },
            ...[false, true].flatMap((left) =>
              [0, 1, 2, 3].map((frame): FpAnima => ({ kind: 'lashes', crack: { left, frame } })),
            ),
          ];
    for (const anima of ahead)
      for (const wanted of animaWanted(anima, this.source, worn, 0, light) ?? []) this.request(wanted);
  }

  /** Asks for every picture the hands of `plan` show: the loadout drawn, or the other, so a swap shows it at once. */
  private prefetchHands(plan: HandsPlan, worn: Worn, armed = this.armed): void {
    for (const view of everyView(plan)) this.request(this.viewWanted(view, worn, 0, 0, armed));
    const { held } = plan;
    const frames = held?.kind === 'shield' ? SHIELD_FRAMES : LIGHT_FRAMES;
    if (held) for (let frame = 0; frame < frames; frame++) this.request(this.heldWanted(held, worn, 0, frame, armed));
  }

  private request(wanted: Wanted): void {
    if (this.kept.has(wanted.key) || this.loading.has(wanted.key)) return;
    if (this.kept.size >= KEPT_PICTURES) this.letGo();
    this.loading.add(wanted.key);
    const lettings = this.lettings;
    wanted
      .ask()
      .then((picture) => {
        if (lettings !== this.lettings || !this.loading.delete(wanted.key)) return;
        const texture = picture && this.view.texture(picture.pixels, picture.width, picture.height);
        this.kept.set(wanted.key, picture && texture ? { texture, picture, glows: {} } : null);
      })
      // A picture that would not load is asked again the next time it is wanted.
      .catch(() => lettings === this.lettings && this.loading.delete(wanted.key));
  }

  /** Lets the composed pictures go, but those `keeps` names, and every one still composing, to be composed again as
   *  needed. */
  private letGo(keeps: (key: string) => boolean = () => false): void {
    for (const [key, kept] of this.kept) {
      if (keeps(key)) continue;
      this.kept.delete(key);
      if (!kept) continue;
      for (const texture of [kept.texture, ...Object.values(kept.glows)]) {
        this.view.forget(texture);
        texture.destroy();
      }
    }
    this.loading.clear();
    this.lettings += 1;
    this.shown = [];
  }

  /** Where the ranged weapon's muzzle is on the design screen as the hands stand this frame, zoomed as they are, so a
   *  shot let go now leaves from where it will be drawn (as last drawn while this frame's picture is still composing);
   *  null with none in hand. */
  get muzzle(): readonly [number, number] | null {
    const sighting = this.wanted.find((wanted) => wanted.tip);
    if (!sighting?.tip) return null;
    const kept = this.kept.get(sighting.key);
    const quad = kept && sighting.place(kept.picture);
    const placed = quad && swayedQuad(quad, this.swayed, sighting.still);
    const muzzle = placed ? ([placed.x + sighting.tip[0], placed.y + sighting.tip[1]] as const) : this.drawnMuzzle;
    return muzzle && zoomedOnScreen(muzzle[0], muzzle[1], this.zoom);
  }

  /** Where an Anima's hands are on the design screen, left then right, zoomed and jolted as the hands are drawn: the
   *  fists the Shadow Lashes leave, and the hand a Tempest's storm crackles in, as the pictures on the screen show them
   *  (the last whole set while a new one composes), as the next draw will show them; each null while not drawn, none
   *  while neither is. Laid in place: good until the next ask. */
  get fists(): readonly [readonly [number, number] | null, readonly [number, number] | null] | null {
    const ready = this.wanted.every((wanted) => this.kept.get(wanted.key) !== undefined);
    const [left, right] = ready ? [this.knuckleOf('left'), this.knuckleOf('right')] : this.knuckles;
    if (!left && !right) return null;
    const jolt = performance.now() / 1000 - this.jolt.at < JOLT.seconds ? this.jolt.pixels : 0;
    const laid = (knuckle: readonly [number, number] | null, into: [number, number]) => {
      if (!knuckle) return null;
      const [x, y] = zoomedOnScreen(knuckle[0], knuckle[1] + jolt, this.zoom);
      [into[0], into[1]] = [x, y];
      return into;
    };
    [this.fistsShown[0], this.fistsShown[1]] = [laid(left, this.fistAt[0]), laid(right, this.fistAt[1])];
    return this.fistsShown;
  }

  /** Where the knuckles of `hand`'s Anima picture wanted stand on the design screen, as it lies swayed; null while it
   *  has not come or holds none. */
  private knuckleOf(hand: Hand): readonly [number, number] | null {
    const wanted = this.wanted.find((each) => each.knuckle && each.hand === hand);
    const kept = wanted?.knuckle && this.kept.get(wanted.key);
    if (!wanted?.knuckle || !kept) return null;
    const knuckle = knuckleOn(kept.picture, wanted.knuckle);
    return knuckleAt(swayedQuad(wanted.place(kept.picture), this.swayed), knuckle);
  }

  /** A kept weapon picture's outline field in `look`, made the first time it glows in it: its blade where a blade is
   *  laid over its hand, else all it draws; a picture standing on the screen's foot has no rim along it. */
  private glowOf(kept: Kept, look: GlowElement): GPUTexture {
    const made = kept.glows[look];
    if (made) return made;
    const { picture } = kept;
    const mask =
      picture.weapon ??
      Uint8Array.from({ length: picture.width * picture.height }, (_unused, texel) =>
        picture.pixels[texel * 4 + 3] ? 1 : 0,
      );
    const bottom = picture.at[1] + picture.height >= DESIGN_HEIGHT;
    const texture = this.view.glow(glowField(mask, picture.width, picture.height, look, { bottom }));
    kept.glows[look] = texture;
    return texture;
  }

  /** Draws the first person over what `colourView` holds, `width` by `height` pixels, in `light` (a clear afternoon's
   *  is 1). Until every picture wanted is composed, the last whole set stays on the screen. */
  draw(
    encoder: GPUCommandEncoder,
    colourView: GPUTextureView,
    { width, height, light }: { width: number; height: number; light: readonly [number, number, number] },
  ): void {
    if (width > 0 && height > 0) this.aspect = width / height;
    const quads: ScreenQuad[] = [];
    let ready = true;
    let muzzle: readonly [number, number] | null = null;
    const now = performance.now() / 1000;
    const rim = this.rimOwed || (this.burstAt !== null && now - this.burstAt < JOLT.rim);
    this.rimOwed = false;
    const burst = this.burstAt === null ? null : now - this.burstAt;
    for (const wanted of this.wanted) {
      const kept = this.kept.get(wanted.key);
      if (kept === undefined) ready = false;
      else if (kept) {
        const quad = swayedQuad(wanted.place(kept.picture), this.swayed, wanted.still);
        const look = wanted.hand ? this.glow[wanted.hand === 'right' ? 0 : 1] : 0;
        // A plain weapon takes a blow's rim on an outline measured round, as Cosmic's is.
        const lit = !!wanted.hand && (look !== 0 || rim);
        const glow = lit ? { texture: this.glowOf(kept, look || 3), look, surge: this.surge, rim, burst } : null;
        quads.push({ texture: kept.texture, ...quad, ...(glow ? { glow } : {}) });
        if (wanted.tip) muzzle = [quad.x + wanted.tip[0], quad.y + wanted.tip[1]];
      }
    }
    if (ready)
      [this.shown, this.drawnMuzzle, this.knuckles] = [
        quads,
        muzzle,
        [this.knuckleOf('left'), this.knuckleOf('right')],
      ];
    const zoom = this.zoom;
    const jolt = now - this.jolt.at < JOLT.seconds ? this.jolt.pixels : 0;
    const zoomed = this.shown.map((quad) => {
      const [x, y] = zoomedOnScreen(quad.x, quad.y + jolt, zoom);
      return { ...quad, x, y, width: quad.width * zoom, height: quad.height * zoom };
    });
    const moves = this.source.moves ? (1 << (this.source.moves - 1)) | stillBit() : 0;
    this.view.draw(encoder, colourView, width, height, zoomed, light, moves);
  }
}
