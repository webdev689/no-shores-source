export type { FightButtons, KeptFoe } from './fightParts.ts';
import type { FoeAsk, FightEvent, FlyingShot, InputParts, Look, SeenPlayer, Standing } from '../network/messages.ts';
import type { ArtState, CastAsk } from '../network/artMessages.ts';
import type { GearAsk } from '../network/gearMessages.ts';
import { inputBytes } from '../network/messages.ts';
import { Prediction } from '../network/prediction.ts';
import type { ArrivalSeen } from '../network/arrivalMessages.ts';
import type { PublicEvent } from '../network/publicMessages.ts';
import type { RoomLink, Snapshot } from '../network/roomConnection.ts';
import type { CombatRules, Fired, Glanced } from '../rules/combatRules.ts';
import type { Angling } from '../rules/fishingRules.ts';
import { BODY_FLOATS, type Body, type Controls, type MovementRules, bodyOf } from '../rules/movementRules.ts';
import {
  type Action,
  type FighterView,
  fighterView,
  glanceFrom,
  glanceView,
  intentOf,
  trimmed,
} from '../rules/fighters.ts';
import { TAKES_HOLD, crackDamage, crackLands, heldBy } from './animaHold.ts';
import { crackFoes } from './crackReach.ts';
import { OwnAnima } from './ownAnima.ts';
import { ACTION_AT, ARMS_AT, BLOWS_AT, MISSED_PARRY_AT } from '../rules/fighters.ts';
import type { AbilityState } from './abilityBar.ts';
import { animaOf } from './animaMoment.ts';
import { type AimRing, abilitiesAt } from './casting.ts';
import { EVENT } from './cues.ts';
import { Foresight } from './foresight.ts';
import {
  ATTACK,
  type Asked,
  DRAW,
  DRESS_LIMIT,
  type FightButtons,
  IDLE,
  type KeptFoe,
  NO_BUTTONS,
  QUEUED_MOST,
  RANGED_SHIFT,
} from './fightParts.ts';
import { type KeptSpell, SpellEffects } from './spellEffects.ts';
import { CHAIN, CHAIN_RESTS, Latch, STROKES, chained, strokesReaching } from './fightChain.ts';

/**
 * The page's side of a fight in a room, wherever the room runs: each tick's intent sent with what the player looks
 * like and holds, the player's fighter predicted by the same rules the room takes it by and set by the room's word,
 * and the foes, other players, shots and events of its snapshots kept for drawing.
 */
export class Fighting {
  readonly rules: CombatRules;
  private readonly link: RoomLink;
  private prediction = new Prediction<Asked>();
  /** The link's welcomes the page has followed: one more means the player joined the room again. */
  private joined: number;
  private fighter: Float64Array | null = null;
  /** The predicted fighter last read, and its reading. */
  private ownRead: { readonly fighter: Float64Array; readonly view: FighterView } | null = null;
  /** The last inputs sent, which go again with the next on a link that may lose one (`RoomLink.resend`). */
  private sentLately: { readonly sequence: number; readonly parts: InputParts }[] = [];
  /** The trim last laid on the fighter from the room's word on the player's gear. */
  private trimTaken: readonly number[] | null = null;
  private seen = 0n;
  /** Ticks stepped since the last snapshot; in a Breach's run, its seals open (null elsewhere), and whether the
   *  player bears the Lodestone, which the room makes bare handed. */
  private ahead = 0;
  private breachSeals: number | null = null;
  /** The room ticks the last input was stepped between: its input before's and its own (`Asked.before`). */
  private stepped: readonly [number, number] | null = null;
  /** Whether a Breach's fight is on, as the room last sent it. */
  get inBreach(): boolean {
    return this.breachSeals !== null;
  }
  private bearing = false;
  /** A boss's ring as the room's last snapshot had it standing (its middle and radius), or none. */
  bossRing: readonly [number, number, number] | null = null;
  private view: Glanced[] = [];
  private buttons: FightButtons = NO_BUTTONS;
  private readonly latches = {
    swing: new Latch(),
    shoot: new Latch(),
    guard: new Latch(),
    dodge: new Latch(),
    heal: new Latch(),
  };
  private readonly spawnsQueued: { readonly foe: FoeAsk; readonly level: number }[] = [];
  private readonly gearQueued: GearAsk[] = [];
  /** A cast waiting for the next tick's input, and the room's word on the Arts with the room tick it came by. */
  private castQueued: CastAsk | null = null;
  private castGrounds = false;
  private artsTaken: ArtState | null = null;
  private artsAt = 0;
  private sentDress = '';
  private respawnAsked = false;
  /** Whether Use is held over a fallen ally beside the player, sent with each tick's input (`footRevive.ts`). */
  reviving = false;
  /** The rod at the water (`footFishing.ts`), each input's buttons for it. */
  angling: Angling | null = null;
  /** Whether an act is worked at a node (`footSkills.ts`): the room holds the weapon away for its tool meanwhile. */
  working = false;
  /** Whether a menu is open on the player's screen, sent with each input for others to see over their head. */
  menuOpen = false;
  /** The seconds a slow frame ran past the page's cap, set each frame on foot: the player's own ticks and a room in
   *  the page make them up (`lateTicks.ts`). */
  late = 0;
  /** Where the player stands with a node's section, as the room last said: dead, by a fall or past its edge, the room
   *  takes their inputs without steering them, and their body falls under its own weight to lie where it lands. */
  standing: Standing = { kind: 'inside' };
  /** The stroke the next swing takes, 1 to 6: the chain's next after the last swing's (`chained`), or its first once
   *  the player has rested from swinging. */
  stroke: number = CHAIN[0];
  /** The last swing's stroke, and the ticks since the player's fighter last swung. */
  private struck: number | null = null;
  private rested = CHAIN_RESTS;
  /** Swings the player's fighter has begun since the page last asked. */
  swingsBegun = 0;
  /** Times the player's fighter lowered an aimed weapon unfired, since the page last asked. */
  drawsDropped = 0;
  /** Shots the player's fighter let go, since the page last asked: none while the rules refuse one (no ammunition, a
   *  reload, a swap). */
  shotsLoosed = 0;
  /** The shots the player's fighter let go, as its own ticks predicted them, since the page last asked: each once,
   *  when first predicted, or when the room's word made an input let go a shot it had not. */
  fired: Fired[] = [];
  arms = 0;
  look: Look = { anim: 'idle', frame: 0, facing: 0 };
  dress = '';
  readonly foes = new Map<number, KeptFoe>();
  /** The foes the room spares (a deck's crew who gave up), left out of what is foreseen as one arriving is. */
  readonly spared = new Set<number>();
  readonly others = new Map<number, SeenPlayer>();
  events: FightEvent[] = [];
  /** The player's own hits foreseen, as the room would tell them. */
  private foresight = new Foresight();
  /** The zone's public events as the room last sent them, and their events (begun, a shard set, won...) since the
   *  page last asked: kept apart from the fight's, which read every event as a blow. */
  private publicWord: PublicEvent | null = null;
  /** Every airship and crown bringing foes, as the room last sent them (`arrivalMessages.ts`). */
  arrivals: readonly ArrivalSeen[] = [];
  publicEvents: FightEvent[] = [];
  shots: readonly FlyingShot[] = [];
  /** Every spell in the room, as its snapshots send them, for a drawer to draw. */
  readonly spells = new SpellEffects();
  /** Dusk Daggers' ring while it is aimed, for the marks on the ground. */
  aimRing: AimRing | null = null;
  /** The last spell the player cast, with the room tick it was asked at: its look begins as it is asked. */
  castSent: { readonly spell: number; readonly tick: number } | null = null;
  /** A sent Anima that takes the hands, from the tick it holds them until the room's word on its release input shows
   *  whether it did; `released` once the page has seen its fighter able to take it at the release. */
  private anima = new OwnAnima();
  private shotsReceived: FlyingShot[] = [];

  constructor(rules: CombatRules, link: RoomLink) {
    this.rules = rules;
    this.link = link;
    this.joined = link.joins;
  }

  /** Follows the link into the room it joined again: a new player there, standing where the room puts them, with
   *  nothing of the old room kept but what the hands hold and the dress, sent again, and the asks made while it
   *  rejoined (a foe, gear, a respawn), which go with the first input. A cast waiting for the old room is never sent
   *  into the new one. */
  private follow(): void {
    if (this.link.joins === this.joined) return;
    this.joined = this.link.joins;
    [this.prediction, this.fighter, this.seen, this.view, this.sentDress] = [new Prediction(), null, 0n, [], ''];
    [this.sentLately, this.stepped] = [[], null];
    [this.castQueued, this.castSent, this.artsTaken, this.artsAt] = [null, null, null, 0];
    this.anima = new OwnAnima();
    this.foes.clear();
    this.spared.clear();
    this.others.clear();
    this.spells.clear();
    this.arrivals = [];
    this.struck = null;
    this.foresight = new Foresight();
  }

  get player(): number {
    return this.link.player;
  }

  /** The rooms the fight has followed the link into: one more each time it joins its room again. */
  get joins(): number {
    return this.joined;
  }

  /** The room tick of the last snapshot taken. */
  get roomTick(): number {
    return Number(this.seen);
  }

  /** The room ticks the player's last input was stepped between, a Chasm's platform drawn between them as the frame
   *  comes from one to the other (`Foot.platformTick`); the last word's before any. */
  get platformTicks(): readonly [number, number] {
    return this.stepped ?? [this.roomTick, this.roomTick];
  }

  /** How many ticks the player's predicted fighter runs ahead of the room's last word: the inputs it has not taken. */
  get ticksAhead(): number {
    return this.prediction.pending;
  }

  /** Each input the room has not taken, oldest first: the intent it sent and the player's fighter as predicted after
   *  it (null where none was), what the player's own orbs are steered by tick by tick (`ownOrbs.ts`). */
  get unanswered(): readonly Pick<Asked, 'intent' | 'after'>[] {
    return this.prediction.asks;
  }

  /** The player's fighter as the page predicts it, or null before the room's first word. */
  get own(): FighterView | null {
    // Read once a predicted fighter: each tick and each word makes a new one, never changing one in place.
    if (this.ownRead?.fighter !== this.fighter)
      this.ownRead = this.fighter && { fighter: this.fighter, view: fighterView(this.fighter) };
    return this.ownRead?.view ?? null;
  }

  /** The fight's buttons for the ticks this frame steps; each press is kept until a tick takes it. */
  press(buttons: FightButtons): void {
    this.buttons = buttons;
    if (buttons.swingPressed) this.latches.swing.press();
    if (buttons.shootPressed) this.latches.shoot.press();
    if (buttons.guardPressed) this.latches.guard.press();
    if (buttons.dodge) this.latches.dodge.press();
    if (buttons.heal) this.latches.heal.press();
  }

  /** Asks the room to stand a foe of a type and a rank before the player, at a level (0, a foe of none), or to send
   *  every foe away: one ask an input, in the order asked. */
  ask(foe: FoeAsk, level = 0): void {
    this.spawnsQueued.push({ foe, level });
  }

  /** Asks something of the player's gear: one ask an input, in the order asked. */
  askGear(ask: GearAsk): void {
    this.gearQueued.push(ask);
  }

  /** Casts a spell with the next tick's input (spell 0 carries only Dusk Daggers' aim, while it is held); one not
   *  `seen` (the Lodestone's grounding) begins no spell's look. */
  cast(ask: CastAsk, seen = true): void {
    if (ask.spell > 0 || this.castQueued === null) this.castQueued = ask;
    if (ask.spell > 0) this.castGrounds = !seen;
    if (ask.spell > 0 && seen) this.castSent = { spell: ask.spell, tick: this.roomTick };
  }

  /** The room's last word on the player's Arts; none before it. */
  get arts(): ArtState | null {
    return this.link.arts ?? null;
  }

  /** The Arts as the ability bar shows them now: the room's last word, each share run on to the room's clock, and the
   *  time left of the player's own Anima while it goes with them. */
  get abilities(): AbilityState | null {
    const spell = this.ownAnima();
    // Out as the room's snapshots hold it, or from the release the page foresees before their word comes. One that
    // holds the hands counts down by its status on the predicted fighter, which runs a round trip ahead of the
    // snapshot's spell: the snapshot's would jump back up as it takes over.
    const held = Math.max(this.own?.statuses?.tempest ?? 0, this.own?.statuses?.lashes ?? 0);
    const counted = spell && (TAKES_HOLD.has(spell.kind) ? held : spell.life - spell.age);
    const seen = spell && { left: counted ?? 0, life: spell.life };
    const out = seen ?? this.anima.foreseenOut(this.roomTick + this.ahead, this.ticksAhead);
    // The room charges no Anima while one is out: it runs on from the last one's end.
    const state = abilitiesAt(this.artsTaken, this.artsAt, this.roomTick, this.anima.ended);
    if (!state || out === null) return state;
    // Released, the Anima is spent; a horde's lent Art is full again at once.
    const left = Math.max(0, out.left);
    const animaShare = state.unbounded ? state.animaShare : 0;
    return { ...state, animaShare, out: Math.min(1, left / Math.max(1, out.life)), outLeftS: left / 60 };
  }

  /** The player's own Anima as the room's snapshots hold it, if one is out. */
  private ownAnima(): KeptSpell | undefined {
    for (const spell of this.spells.spells.values())
      if (spell.caster === this.player && animaOf(spell.kind) !== null) return spell;
    return undefined;
  }

  /** Asks the room, with the next tick's input, to stand the player again once fallen: where a respawn stands them
   *  (crates/room/src/revive.rs), past the section's edge or in a fight. */
  askRespawn(): void {
    this.respawnAsked = true;
  }

  /** Whether an ask of a foe or of the gear waits for an input to carry it. */
  get asking(): boolean {
    return this.spawnsQueued.length > 0 || this.gearQueued.length > 0;
  }

  /** The movement rules as the page's tick loop steps them, but each tick's body the fighter's: its intent sent to the
   *  room and its fighter predicted among the fighters the player last saw. Before the room's first word, it stands. */
  steps(movement: MovementRules): MovementRules {
    return { ...movement, step: (body, controls) => this.tick(body, controls) };
  }

  /** Whether a press of the guard now could open a parry window, as the rules have it: never with a ranged weapon in
   *  hand, nor hard on the heels of a window left unused. */
  get parryOpen(): boolean {
    const fighter = this.fighter;
    if (!fighter) return false;
    const ranged = ((fighter[ARMS_AT] ?? 0) >> RANGED_SHIFT) & 0xff;
    return ranged === 0 && (fighter[MISSED_PARRY_AT] ?? 0) === 0;
  }

  /** How many ticks the parry window a press of the player's guard opens stays open, as the rules give it. */
  get parryWindow(): number {
    return this.rules.parryWindow(true);
  }

  /** Where the soft lock's target stands, as last seen; null with no lock. */
  get targetAt(): { readonly x: number; readonly y: number } | null {
    const target = this.own?.target ?? null;
    return (target === null ? undefined : (this.foes.get(target)?.view ?? this.others.get(target)?.body)) ?? null;
  }

  /** How far apart, centre to centre, a foe may stand for the player's longest stroke to reach it. */
  get reach(): number {
    return Math.max(...STROKES.map((stroke) => this.rules.strokeReach(this.arms, stroke, true)));
  }

  /** The strokes that reach the soft lock's target from where the player stands now (all six with none). */
  private reaching(): number[] {
    const own = this.own;
    const there = this.targetAt;
    const apart = own && there ? Math.hypot(there.x - own.x, there.y - own.y) : null;
    return strokesReaching(apart, (stroke) => this.rules.strokeReach(this.arms, stroke, true));
  }

  /** The stroke the chain takes next from where the player stands now: its first after a rest. */
  private next(): number {
    return chained(this.rested >= CHAIN_RESTS ? null : this.struck, this.reaching());
  }

  /** The dress to send with this tick's input: a changed one that fits the room; one too long is never sent, and the
   *  room keeps the last that fit. */
  private dressToSend(): string | undefined {
    if (this.dress === this.sentDress || new TextEncoder().encode(this.dress).length > DRESS_LIMIT) return undefined;
    this.sentDress = this.dress;
    return this.dress;
  }

  private tick(body: Body, controls: Controls): Body {
    this.follow();
    if (!this.fighter) return body;
    // A new word on the player's gear is theirs at once: the trim the room now steps them by.
    if (this.link.trim && this.link.trim !== this.trimTaken) {
      this.trimTaken = this.link.trim;
      this.fighter = trimmed(this.fighter, this.link.trim);
    }
    // A room long unheard is sent nothing more until it speaks, and the player stands meanwhile: what a stalled
    // network holds back reaches it at once, and past its budget it would send the player away.
    if (this.link.quiet === true) return bodyOf(Array.from(this.fighter.subarray(0, BODY_FLOATS)));
    const { pitch } = this.buttons;
    const swing = this.latches.swing.tick(this.buttons.swing);
    // A swing asked takes the chain's next stroke that reaches from here, its first after a rest.
    if (swing) this.stroke = this.next();
    const intent = intentOf(controls, {
      stroke: swing ? this.stroke : 0,
      guard: this.latches.guard.tick(this.buttons.guard),
      dodge: this.latches.dodge.tick(false),
      shoot: this.latches.shoot.tick(this.buttons.shoot),
      pitch,
      aim: this.buttons.aim,
      mark: this.buttons.mark,
      heal: this.latches.heal.tick(false),
    });
    const dress = this.dressToSend();
    const view = this.view;
    // Arms the room would not let the player take up are bare hands, as the room makes them.
    const allowed = this.link.arms;
    const held = !allowed || allowed.length === 0 || allowed.includes(this.arms) ? this.arms : 0;
    let arms = this.bearing || this.working || this.angling?.out ? 0 : held;
    this.ahead += 1;
    const stepAt = Number(this.seen) + this.ahead;
    const holds = this.anima.holdsAt(stepAt, this.fighter, controls.mounted);
    this.stepped = [this.stepped?.[1] ?? stepAt - 1, stepAt];
    const [before] = this.stepped;
    const asked: Asked = { intent, view, arms, tick: stepAt, before, fired: null, foresaw: false, holds, after: null };
    const sequence = this.prediction.next(asked);
    const rod = this.angling?.tick(sequence, controls.yaw, pitch, swing) ?? { rod: 0, out: false };
    // The input that casts puts the weapon away, as the room does before it steps the fighter.
    if (rod.out) arms = asked.arms = 0;
    // While a line is out the room takes the attack as the rod's strike and swings nothing: none is predicted.
    if (rod.out) intent.set(intentOf(controls, { pitch }));
    const sentIntent = rod.out && swing ? intentOf(controls, { pitch, stroke: this.stroke }) : intent;
    // Rejoining, the link sends nothing: what is asked then waits for the first input the new room takes.
    const holding = this.link.rejoining === true;
    const spawned = holding ? undefined : this.spawnsQueued.shift();
    const gear = holding ? undefined : this.gearQueued.shift();
    const cast = holding ? null : this.castQueued;
    if (!holding) this.castQueued = null;
    if (cast !== null && cast.spell > 0) {
      const share = this.abilities?.animaShare ?? 0;
      const [grounds, levels] = [this.castGrounds, this.link.artLevels];
      const from = { grounds, arts: this.artsTaken?.art, share, levels, tick: stepAt, sequence };
      this.anima.sent(cast.spell, from);
    }
    const parts = {
      intent: sentIntent,
      look: this.look,
      arms,
      seen: this.seen,
      spawn: spawned?.foe,
      spawnLevel: spawned?.level ?? 0,
      respawn: this.respawnAsked && !holding,
      revive: this.reviving && !holding,
      rod: rod.rod,
      menu: this.menuOpen,
      ...(gear === undefined ? {} : { ask: gear }),
      ...(cast === null ? {} : { cast }),
    };
    if (!holding) this.respawnAsked = false;
    const sent = { sequence, parts: dress === undefined ? parts : { ...parts, dress } };
    this.link.send(inputBytes(sent.sequence, sent.parts, this.sentLately));
    this.link.inputSent?.(sequence);
    // Kept to go again with the next, on a link that may lose one; a WebSocket keeps none.
    const resend = this.link.resend ?? 0;
    this.sentLately = resend > 0 ? [...this.sentLately, sent].slice(-resend) : [];
    this.rules.setPlatformTicks(asked.before, asked.tick);
    // Dead, the room steps the fighter as it lies, whatever is asked: nothing is swung or shot, and it falls on.
    if (this.standing.kind === 'dead') {
      this.struck = null;
      this.fighter = asked.after = this.lying(this.fighter, view);
      return bodyOf(Array.from(this.fighter.subarray(0, BODY_FLOATS)));
    }
    const blows = this.fighter[BLOWS_AT] ?? 0;
    const drawing = this.fighter[ACTION_AT] === DRAW;
    this.standBreach(asked.tick);
    const was = this.own?.action;
    const predicted = this.rules.predict(heldBy(this.fighter, asked.holds), intent, this.player, arms, view);
    this.fighter = predicted.fighter;
    asked.after = predicted.fighter;
    this.foreseeCrack(was, asked.tick);
    asked.fired = predicted.fired;
    asked.foresaw = this.foresight.foresee(predicted.hits, this.player, asked.tick);
    if (predicted.fired) {
      this.fired.push(predicted.fired);
      this.shotsLoosed += 1;
    }
    if (drawing && this.fighter[ACTION_AT] === IDLE) this.drawsDropped += 1;
    if ((this.fighter[BLOWS_AT] ?? 0) !== blows) this.swingsBegun += 1;
    // The swing under way, the page's or one the room's word began, is the chain's last.
    const swinging = this.fighter[ACTION_AT] === ATTACK;
    if (swinging) this.struck = this.fighter[ACTION_AT + 1] ?? this.struck;
    this.rested = swinging ? 0 : this.rested + 1;
    return bodyOf(Array.from(this.fighter.subarray(0, BODY_FLOATS)));
  }

  /** The player's own crack of the Shadow Lashes, if its blow lands this tick (from `was`, the action before it):
   *  its hits foreseen on each foe in its cone and reach as the page keeps them, felt as the player's own blow. */
  private foreseeCrack(was: Action | undefined, tick: number): void {
    const own = this.own;
    if (!own || !crackLands(was, own.action, own.statuses?.lashes)) return;
    const struck = crackFoes(this, [own.x, own.y, own.z], own.aim);
    this.foresight.foreseeCrack(struck, this.player, tick, crackDamage(this.link.artLevels));
  }

  /** In a Breach's run, the blocks the room stands at `tick` (its seals open and its slabs in their cycle) made the
   *  predictor's course; the rules make it anew only when a seal or a slab changed. */
  private standBreach(tick: number): void {
    if (this.breachSeals !== null) this.rules.setBreach(this.breachSeals, tick);
  }

  /** The fighter one tick on as the room steps a body the section killed (the room's `lying_still`): no push, its
   *  facing kept, letting go of any wall or lip it held, nothing fought and its arms kept, so it falls under its own
   *  weight and lies where it lands. */
  private lying(fighter: Float64Array, view: readonly Glanced[]): Float64Array {
    const body = bodyOf(Array.from(fighter.subarray(0, BODY_FLOATS)));
    const holding = body.mode === 'hang' || body.mode === 'climb';
    const controls = { forward: 0, sideways: 0, yaw: body.facing, run: false, jump: false, letGo: holding };
    const intent = intentOf({ ...controls, mounted: false });
    return this.rules.predict(fighter, intent, this.player, fighter[ARMS_AT] ?? 0, view).fighter;
  }

  /** Takes a room's snapshot: the player's fighter set by the room's word with every input it has not taken stepped on
   *  top; every other player and foe kept, each foe with its glance at the snapshot before; its shots and events. */
  receive(snapshot: Snapshot): void {
    this.follow();
    const ticks = Math.max(1, Number(snapshot.tick - this.seen));
    this.seen = snapshot.tick;
    this.ahead = 0;
    const breach = snapshot.breach && !snapshot.breach.gate ? snapshot.breach : null;
    this.breachSeals = breach?.seals ?? null;
    // A boss's ring as the room has it, so the inputs replayed on its word meet the wall the room's did.
    this.bossRing = snapshot.bossRing ?? null;
    this.rules.setRing(this.bossRing);
    this.bearing = breach !== null && breach.stone === 2 && breach.bearer === this.player;
    const view: Glanced[] = [];
    this.others.clear();
    for (const seen of snapshot.players) {
      // Only a fighter fights: a player with none (a walker on a ship's deck) is no one's to strike here.
      if (!seen.fighter) continue;
      if (seen.player === this.player) {
        // The snapshot leaves out the player's trim: it is theirs from their gear.
        const whole = trimmed(seen.fighter, this.link.trim);
        this.standing = seen.standing;
        // The room's word past the release says whether the Anima took hold: no input is held to it after, replayed
        // or new.
        const holding = this.anima.heard(Number(snapshot.tick), seen.acknowledged, whole);
        const dead = seen.standing.kind === 'dead';
        this.fighter = this.prediction.corrected(whole, seen.acknowledged, (fighter, asked) => {
          this.rules.setPlatformTicks(asked.before, asked.tick);
          // The room took every input after a death as the body lying, whatever the input asked.
          if (dead) return (asked.after = this.lying(fighter, asked.view));
          this.standBreach(asked.tick);
          const replayed = this.rules.predict(
            heldBy(fighter, holding ? asked.holds : null),
            asked.intent,
            this.player,
            asked.arms,
            asked.view,
          );
          // A shot this input let go only as replayed on the room's word is the player's too; one it let go before
          // has been drawn already.
          if (replayed.fired && !asked.fired) {
            this.fired.push(replayed.fired);
            this.shotsLoosed += 1;
          }
          asked.fired = replayed.fired ?? asked.fired;
          asked.after = replayed.fighter;
          // Likewise a hit foreseen only on the room's word.
          if (!asked.foresaw) asked.foresaw = this.foresight.foresee(replayed.hits, this.player, asked.tick);
          return replayed.fighter;
        });
        continue;
      }
      this.others.set(seen.player, seen);
      view.push({ id: seen.player, glance: glanceFrom(seen.fighter) });
    }
    const present = new Set<number>();
    for (const foe of snapshot.foes) {
      present.add(foe.id);
      const kept = this.foes.get(foe.id);
      const { glance, ...seen } = foe;
      this.foes.set(foe.id, { ...seen, view: glanceView(glance), before: kept?.view ?? null, ticks });
      // A foe arriving is in no one's way and takes no blow until it lands (crates/room/src/arrivals.rs).
      if (!foe.arrival && !this.spared.has(foe.id)) view.push({ id: foe.id, glance: foe.glance });
    }
    for (const id of this.foes.keys()) if (!present.has(id)) this.foes.delete(id);
    this.view = view;
    this.spells.take(snapshot.spells);
    this.anima.seenOut(this.ownAnima() !== undefined, this.roomTick);
    // The room's word on the Arts holds from the snapshot it came with: a share runs on from that tick.
    if (this.link.arts && this.link.arts !== this.artsTaken)
      [this.artsTaken, this.artsAt] = [this.link.arts, this.roomTick];
    this.shots = snapshot.shots;
    // Kept only so many: a hidden tab draws no frame to take them, and on its return the newest are enough.
    this.shotsReceived = [...this.shotsReceived, ...snapshot.shots].slice(-QUEUED_MOST);
    // A public event's, an encounter's and a Breach's beats are the zone's; a revive, a checkpoint and a fall back are
    // the fight's.
    const fights = (kind: number) => kind >= EVENT.revived && kind <= EVENT.fellBack;
    const isPublic = (event: FightEvent) => event.kind >= EVENT.publicBegun && !fights(event.kind);
    this.foresight.expire(this.roomTick);
    const told = snapshot.events
      .filter((event) => !isPublic(event))
      .map((event) => this.foresight.felt(event, this.player, snapshot));
    this.events = [...this.events, ...told].slice(-QUEUED_MOST);
    this.publicEvents = [...this.publicEvents, ...snapshot.events.filter(isPublic)].slice(-QUEUED_MOST);
    this.publicWord = snapshot.public ?? null;
    this.arrivals = snapshot.arrivals ?? [];
  }

  /** Lets the room's clock run, for a room in the page. */
  pump(seconds: number): void {
    this.link.pump(seconds);
  }

  /** Every snapshot's shots since the page last asked, each snapshot's handed over once: a ball's line comes in the
   *  one snapshot after it was fired. */
  takeShots(): FlyingShot[] {
    const shots = this.shotsReceived;
    this.shotsReceived = [];
    return shots;
  }

  /** Whether the room holds: one lost, or rejoining, leaves nothing of its public event on the screen. */
  private get holds(): boolean {
    return !this.link.rejoining && this.link.lost === null;
  }

  /** The zone's public event as the room last sent it, held or not: what it says of its foes still stands. */
  get publicHeld(): PublicEvent | null {
    return this.publicWord;
  }

  /** The zone's public event as the room last sent it, while the room holds. */
  get public(): PublicEvent | null {
    return this.holds ? this.publicWord : null;
  }

  /** The public events' events since the page last asked, handed over once; none while the room does not hold. */
  takePublicEvents(): FightEvent[] {
    const events = this.publicEvents;
    this.publicEvents = [];
    return this.holds ? events : [];
  }

  /** The player's own hits foreseen since the page last asked, handed over once (`Foresight`). */
  takeForeseen(): FightEvent[] {
    return this.foresight.take();
  }

  /** The events since the page last asked, handed over once. */
  takeEvents(): FightEvent[] {
    const events = this.events;
    this.events = [];
    return events;
  }
}
