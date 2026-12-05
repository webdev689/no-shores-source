import arts from '../../../content/arts/arts.json' with { type: 'json' };
import { type Action as Control, BINDS, type InputFrame } from '../player/input.ts';
import { PHONE } from '../player/phone.ts';
import { aimOf, TAP_AIM_S, tapGround } from '../player/phoneLook.ts';
import { SHOOTERS, type Walker } from '../player/walker.ts';
import type { CombatRules } from '../rules/combatRules.ts';
import type { MovementRules } from '../rules/movementRules.ts';
import { CastKeys } from './casting.ts';
import { type Reticle, reticleOf } from './reticle.ts';
import type { Fighting } from './fighting.ts';
import { liftIn } from './hover.ts';
import { thrustAge } from './ownOrbs.ts';
import { animaDoing } from '../player/animaShown.ts';

type Point = readonly [number, number, number];

/** How far ahead along a phone's look a ring is laid with no foe fought, metres. */
const PHONE_RING_AHEAD = 6;
type Outfit = Walker['wornDress']['outfit'];

/** The presses that draw the weapon: a swing, the ready key and either loadout's. */
const DRAWS: ReadonlySet<Control> = new Set(['swing', 'ready', 'melee', 'ranged']);

/** What the display needs of the player's frame in a fight: whether a ranged weapon is out to fight with, whether the
 *  Ranged loadout is drawn on a body free to shoot (from the outfit shown, the pointer held or not), the reticle of the
 *  weapon drawn on a free body (none while none is), whether it aims, whether Tempest or the Shadow Lashes hold the
 *  hands (the plain crosshair shows, with no weapon of its own to set it), and whether its trigger was pulled (an
 *  empty gun clicks). */
export interface PlayerFightFrame {
  readonly shooter: boolean;
  readonly ranged: boolean;
  readonly rangedDrawn: boolean;
  readonly reticle: Reticle | null;
  readonly aiming: boolean;
  readonly animaSights: boolean;
  readonly pulled: boolean;
}

/**
 * The player in a fight, frame by frame, on any page: the fight's buttons pressed from the controls, the body stepped
 * by the fight's own steps (each tick's intent sent to the room and the fighter predicted), the room's clock let run,
 * and the walker shown as the fight holds the player, its arms, look and dress told to the room.
 */
export class PlayerFight {
  readonly fight: Fighting;
  private readonly rules: CombatRules;
  private readonly walker: Walker;
  private readonly castKeys = new CastKeys();
  /** The rooms the fight had joined when the keys last cast: a room joined afresh starts them afresh. */
  private castJoins: number;
  private armsKey = '';
  /** On a phone, where the look is held for a blow or a shot, and until when on the page's clock. */
  private phoneAim: { readonly bearing: number; readonly pitch: number; readonly until: number } | null = null;

  constructor(fight: Fighting, rules: CombatRules, walker: Walker) {
    this.fight = fight;
    this.rules = rules;
    this.walker = walker;
    this.castJoins = fight.joins;
  }

  /**
   * One frame: `steps` the fight's movement rules, the room's clock run while `running`, the fight's buttons taken
   * only while `hands` (the pointer held), an aimed shot laid on `markOf`'s point (the crosshair's), and the first
   * person's hands zoomed with the view by `zoomOf` once the player has stepped, moving `handsSeconds` on. The buttons:
   * a swing or a shot with the weapon out, the click that draws it swinging too, on foot, the hands free; a guard on
   * foot; a dodge and a drink whenever pressed (the rules refuse them in the air or the saddle). A swing needs a melee
   * weapon: bare hands throw no blow, as the room has it. A bow, a crossbow or a gun drawn: the swing's button aims it
   * and the guard's fires it, and no guard rises behind it. Bearing the Lodestone (`bearer`), its swing is the relic's
   * Strike, and the Arts' keys ground it.
   */
  frame(
    controls: InputFrame,
    steps: MovementRules,
    seconds: number,
    clock: number,
    {
      running,
      hands,
      markOf,
      zoomOf,
      handsSeconds = seconds,
      bearer = null,
      working = false,
    }: {
      running: boolean;
      hands: boolean;
      /** Whether a life skill's act holds the hands: no press draws the weapon, as the room keeps it away. */
      working?: boolean;
      markOf: () => Point | null;
      zoomOf: () => number;
      handsSeconds?: number;
      bearer?: { readonly charged: boolean } | null;
    },
  ): PlayerFightFrame {
    const { walker, fight } = this;
    const { player, you } = walker;
    // On a phone a ring is laid on the foe fought, or ahead along the look, as no crosshair stands in the view.
    const markAt = PHONE.on ? () => this.phoneMark((x, y) => steps.standing(x, y).z) : markOf;
    const free = player.body.mode === 'ground' || player.body.mode === 'air';
    const ready = hands && free && !player.mounted;
    // While an Anima holds the hands the weapon stays away: the swing's button cracks the lashes, aloft nothing does.
    const [aloft, lashing] = [(fight.own?.statuses?.tempest ?? 0) > 0, (fight.own?.statuses?.lashes ?? 0) > 0];
    const animaHeld = aloft || lashing;
    // While a line is out the attack is the rod's strike, whatever the hands held: it draws and swings no weapon.
    // While an act is worked the swing works the node, the room holding the weapon away for the tool.
    const angling = fight.angling?.out === true;
    fight.working = working;
    const away = animaHeld || angling || working;
    // The click that draws the weapon swings it too: the fight is told it is out before the ticks that swing it.
    const drawing = ready && !away && !you.dress.outfit.drawn && controls.pressed('swing');
    if (drawing) this.tellArms({ ...walker.wornDress.outfit, drawn: true });
    const armed = ready && !away && (you.dress.outfit.drawn || drawing);
    const shooter = SHOOTERS.test(you.dress.outfit.right ?? '');
    const ranged = armed && shooter;
    // A swing needs a melee weapon in hand, or the Lodestone borne: bare hands make no attack.
    const swinging = armed && !shooter && (!!you.dress.outfit.right || bearer !== null);
    const aiming = ranged && controls.held('swing');
    const guards = hands && free && !player.mounted && !ranged && !animaHeld;
    // Under the lashes the swing's button cracks them, whatever the hands held before.
    const swings = swinging || (ready && (lashing || angling));
    // Each press is the fight's even when let go within the frame; one of the guard's two keys pressed while the other
    // is held is a fresh press.
    const floorAt = (x: number, y: number) => steps.standing(x, y).z;
    this.castFrame(controls, seconds, hands && free && !player.mounted, { markOf: markAt, floorAt, bearer });
    // A cast under way holds off a drink, as the room does: sent, aimed, or its move still playing.
    const casting = this.castKeys.waiting || walker.player.cast !== null;
    // On a phone the look turns to a tap's or a bow's aim this frame: its first shot is sent with that pitch.
    const aimed = PHONE.on ? this.aimedOnPhone(controls, ranged, clock) : null;
    fight.press({
      swing: swings && controls.held('swing'),
      shoot: ranged && controls.held('guard'),
      guard: guards && controls.held('guard'),
      dodge: hands && controls.pressed('dodge'),
      heal: hands && controls.pressed('heal') && !casting,
      pitch: -(aimed?.pitch ?? player.pitch),
      aim: aiming,
      // Aloft, every input says where the crosshair lies, and the Tempest's orbs follow it; on a phone, the ring's.
      mark: aiming || aloft ? markAt() : null,
      swingPressed: swings && controls.pressed('swing'),
      shootPressed: ranged && controls.pressed('guard'),
      guardPressed: guards && controls.pressed('guard'),
    });
    const foe = fight.targetAt;
    const toward = foe && Math.atan2(foe.x - player.body.x, -(foe.y - player.body.y));
    // The fight steps only while the room's clock runs: inputs sent while it is held (a cutscene) would wait in its
    // queue after, and every blow with them. A slow frame's ticks are made up, a room in the page's clock with them.
    const ticked = running ? seconds + fight.late : 0;
    // Under an Anima, with a line out or an act worked, no press draws the weapon: the swing's cracks the lashes,
    // strikes the bite or works the node, and it is as it was once the Anima, the line or the act ends.
    const stepped = away
      ? { ...controls, pressed: (action: Control) => !DRAWS.has(action) && controls.pressed(action) }
      : controls;
    walker.step(stepped, steps, ticked, toward, aiming, !fight.own || fight.own.action.kind === 'idle', aimed);
    if (running) fight.pump(ticked);
    const shown = {
      own: fight.own,
      begun: fight.swingsBegun > 0,
      dropped: fight.drawsDropped > 0,
      loosed: fight.shotsLoosed > 0,
      aiming,
      handsSeconds,
      holds: (outfit: Outfit) => fight.own?.arms === this.armsOf(outfit),
      anima: animaDoing(fight.own, thrustAge(fight)),
      lift: liftIn(fight, fight.player, clock),
    };
    [fight.swingsBegun, fight.drawsDropped, fight.shotsLoosed] = [0, 0, 0];
    walker.show(controls, seconds, clock, shown, zoomOf());
    this.tellArms(walker.wornDress.outfit);
    fight.look = walker.look;
    fight.dress = walker.lookDress;
    // The sights (the crosshair and its shots) follow the weapon in hand, which the rules may not have taken up yet.
    const held = walker.shownDress.outfit;
    const drawnReticle = held.drawn && free && !player.mounted ? reticleOf(held.right ?? null) : null;
    // The melee reticle stands only while the hands are the player's: not over a menu, a cutscene or a freed pointer.
    const reticle = drawnReticle === 'melee' && !hands ? null : drawnReticle;
    const rangedDrawn = reticle !== null && reticle !== 'melee';
    // A ranged weapon drawn turns the pad's triggers round, on whichever page the player fights.
    BINDS.ranged = rangedDrawn;
    // Under Tempest and the Lashes the weapon is away, yet the crosshair shows where the orbs and the cracks go.
    const animaSights = animaHeld;
    return { shooter, ranged, rangedDrawn, reticle, aiming, animaSights, pulled: ranged && controls.pressed('guard') };
  }

  /** Where a phone's look turns this frame (`phoneLook.ts`): to a tap's swing or shot, held through the wind-up; with
   *  a bow or gun drawn, after the foe it aims itself at while the finger holds it. Null where nothing turns it. */
  private aimedOnPhone(
    controls: InputFrame,
    ranged: boolean,
    clock: number,
  ): { bearing: number; pitch: number } | null {
    const { player } = this.walker;
    const feet = player.body;
    // A tap's place aims what it struck with; a tap that used a thing or moved the dialogue on struck nothing.
    const spot = controls.pressed('swing') || controls.pressed('guard') ? (controls.tapAt ?? null) : null;
    const shot = PHONE.shot;
    const tapped = spot && shot ? tapGround(shot, spot, PHONE.width, PHONE.height, feet.z) : null;
    if (tapped || (ranged && (controls.held('swing') || controls.held('guard')))) {
      const foes = [...this.fight.foes.values()].map((foe) => foe.view).filter((view) => view.health > 0);
      const target = this.fight.own?.target ?? null;
      const locked = target === null ? null : (this.fight.foes.get(target)?.view ?? null);
      const aim = aimOf(feet, tapped, foes, player.yaw, locked, ranged);
      if (aim) this.phoneAim = { ...aim, until: clock + TAP_AIM_S };
    }
    return this.phoneAim && clock < this.phoneAim.until ? this.phoneAim : null;
  }

  /** Where a phone's ring is laid: on the foe fought, else on the ground ahead along the look. */
  private phoneMark(floorAt: (x: number, y: number) => number): Point {
    const { body, yaw } = this.walker.player;
    const target = this.fight.own?.target ?? null;
    const foe = target === null ? null : (this.fight.foes.get(target)?.view ?? null);
    if (foe) return [foe.x, foe.y, foe.z];
    const [x, y] = [body.x + Math.sin(yaw) * PHONE_RING_AHEAD, body.y - Math.cos(yaw) * PHONE_RING_AHEAD];
    return [x, y, floorAt(x, y)];
  }

  /** Tells the fight the arms `outfit` holds, when they change. */
  private tellArms(outfit: Outfit): void {
    const handsKey = `${outfit.right}|${outfit.grip === 'hilt' ? 'hilt' : outfit.left}|${outfit.drawn}`;
    if (handsKey === this.armsKey) return;
    this.armsKey = handsKey;
    this.fight.arms = this.armsOf(outfit);
  }

  /** The arms `outfit` holds, as combat codes them. */
  private armsOf(outfit: Outfit): number {
    // A greatsword's left hand is on its hilt, which combat's arms read as the left hand's own.
    return this.rules.armsCode(outfit.right, outfit.grip === 'hilt' ? 'hilt' : outfit.left, outfit.drawn);
  }

  /** The casting keys: a cast sent to the room plays its move in its Art's colour (a grounding of the Lodestone plays
   *  none), and Dusk Daggers' ring is laid while it is aimed, on the ground `floorAt` gives. */
  private castFrame(
    controls: InputFrame,
    seconds: number,
    hands: boolean,
    {
      markOf,
      floorAt,
      bearer,
    }: {
      markOf: () => Point | null;
      floorAt: (x: number, y: number) => number;
      bearer: { readonly charged: boolean } | null;
    },
  ): void {
    const { fight, walker } = this;
    if (fight.joins !== this.castJoins) {
      this.castJoins = fight.joins;
      this.castKeys.reset();
    }
    const state = fight.arts;
    const { cast, ring, cone, grounds } = this.castKeys.frame(controls, seconds, {
      hands,
      state,
      abilities: fight.abilities,
      own: fight.own,
      yaw: walker.player.yaw,
      markOf,
      floorAt,
      bearer,
    });
    fight.aimRing = ring;
    fight.aimCone = cone ?? null;
    if (!cast) return;
    fight.cast(cast, !grounds);
    if (grounds) return;
    const element = arts.arts.find((art) => art.id === state?.art)?.element ?? 0;
    if (cast.spell > 0 && (element === 1 || element === 2 || element === 3)) walker.beginCast(element, cast.spell);
  }
}
