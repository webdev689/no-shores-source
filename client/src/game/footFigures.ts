// The figures on foot that are not the foes': the player's own as drawn and dressed in their gear; other players,
// gliding to where the room last saw them; a social space's people (`folkCards`); and everyone striking blows there,
// for their arcs.
import type { Arrivals } from '../combat/arrivals.ts';
import type { DrawnFigure, Striker } from '../combat/attackFeel.ts';
import type { FightEffects } from '../combat/fightEffects.ts';
import type { Fighting } from '../combat/fighting.ts';
import type { Flashes } from '../combat/flashes.ts';
import type { FoeFigures } from '../combat/foeFigures.ts';
import { liftIn, liftOf } from '../combat/hover.ts';
import { castLookOf, handsHeldIn, hastedIn, veiledIn } from '../combat/spellLooks.ts';
import { SPARK_MOVES } from '../player/castMoves.ts';
import type { Smear, Vector } from '../combat/swingArcs.ts';
import type { Card, CardAt, Cards } from '../player/cards.ts';
import { type Dress, weaponGlow } from '../player/dressing.ts';
import type { GlowLook } from '../elementGlow.ts';
import { heldElements } from '../player/gear.ts';
import { gearOutfit, otherLoadout, spareOutfit } from '../player/gearLooks.ts';
import { CARD_NEAREST_M, cardStand, frameAt, type Placed, viewOf } from '../player/figures.ts';
import type { Glides } from '../player/glide.ts';
import type { OtherPlayers } from '../player/others.ts';
import { shownBody } from '../player/player.ts';
import { type ShownFigure, figureShown } from '../player/forgeHands.ts';
import type { PlacedLoop } from '../player/playerMoves.ts';
import type { Walker } from '../player/walker.ts';
import type { GearState } from '../network/gearMessages.ts';
import type { FighterView } from '../rules/fighters.ts';
import type { Block } from '../rules/movementRules.ts';
import type { HudFrame } from '../combat/hud.ts';
import { OTHERS_FPS, folkCards } from './footRoom.ts';
import { helmetShown, shownOutfit } from './gameplayChoices.ts';

/** Who stands on foot beside the player, and what draws them. */
export interface FootFolk {
  readonly forge: Cards;
  readonly fight: Fighting;
  readonly effects: FightEffects;
  readonly otherPlayers: OtherPlayers;
  readonly otherGlides: Glides;
  readonly folk: readonly Placed[];
  readonly folkLoops: WeakMap<Placed, PlacedLoop>;
  readonly tickSeconds: number;
  /** Players arriving, by their numbers (`arrivals.ts`): one first met after the player arrived arrives. */
  readonly arrivals: Arrivals;
}

/** Every other player's figure, gliding toward where the room last saw them, drawn off it by the attack `feel` (and
 *  kept as drawn there), flashing as it is struck, faint while Veiled, built as it arrives, and its cast's spark in
 *  its Art's colour; then
 *  a social space's people. Each is seen from the eye at (`eyeX`, `eyeY`), and another player's figure no nearer than
 *  `feel.nearest`. */
export function otherCards(
  folk: FootFolk,
  [eyeX, eyeY]: readonly [number, number],
  clock: number,
  frameTicks: number,
  feel: {
    shift: (id: number, view: FighterView | null) => Vector;
    drawnAt: Map<number, DrawnFigure>;
    otherViews: ReadonlyMap<number, FighterView>;
    nearest: number;
  },
): CardAt[] {
  const { forge, fight, effects, otherGlides } = folk;
  const cards: CardAt[] = [];
  for (const [number, placed] of folk.otherPlayers.placed) {
    folk.arrivals.meet(number, clock);
    const seen = fight.others.get(number)?.body;
    if (seen)
      [placed.x, placed.y, placed.z] = otherGlides.follow(number, [seen.x, seen.y, seen.z], fight.roomTick, frameTicks);
    const { view, flip } = viewOf(placed.facing, placed.x, placed.y, eyeX, eyeY);
    const frames = forge.frames(placed.dress.body, placed.anim);
    const frame = placed.frame === null ? frameAt(clock, frames, OTHERS_FPS) : Math.min(placed.frame, frames - 1);
    // A cast's spark glows in the caster's Art, and a drawn weapon in its element, as the player's own do.
    const glow = SPARK_MOVES.has(placed.anim) ? castLookOf(fight, number) : weaponGlow(placed.dress);
    // A Tempest holds them aloft: the figure is drawn up there, over where the room stands them.
    const lifted = liftIn(fight, number, clock);
    const feet = [placed.x, placed.y, placed.z + lifted] as const;
    const card = forge.card(placed.id, placed.dress, placed.anim, view, frame, flip, glow, feet);
    const flash = effects.flashes.flashOf(number);
    const [veiled, hasted] = [veiledIn(fight, number), hastedIn(fight, number)];
    const moved = feel.shift(number, feel.otherViews.get(number) ?? null);
    const atFeet: Vector = [placed.x + moved[0], placed.y + moved[1], placed.z + lifted + moved[2]];
    const asked = () =>
      figureShown(
        placed.dress.body,
        placed.anim,
        frame,
        placed.facing,
        atFeet,
        { ...feel, x: eyeX, y: eyeY },
        { view, flip },
      );
    const shown = handsHeldIn(fight, number) ? shownOn(card, asked()) : undefined;
    feel.drawnAt.set(number, { feet: atFeet, anim: placed.anim, flip, shown, facing: placed.facing });
    // One dead of a fall leans to face the eye, so it shows whole seen from the ledge above.
    const theirs = fight.others.get(number)?.standing;
    const facesEye = theirs?.kind === 'dead' && theirs.fell;
    const stand = cardStand(atFeet[0], atFeet[1], eyeX, eyeY, feel.nearest);
    const arrival = folk.arrivals.shareOf(number, clock);
    if (card)
      cards.push({ card, ...stand, z: atFeet[2], flip, flash, veiled, hasted, facesEye, arrival, lift: lifted });
  }
  otherGlides.keep(new Set(folk.otherPlayers.placed.keys()));
  const seconds = frameTicks * folk.tickSeconds;
  return [...cards, ...folkCards(folk.folk, folk.folkLoops, forge, [eyeX, eyeY], clock, seconds)];
}

/** What each card shows, as asked for when it first came: a figure's hands are read off the card on the screen,
 *  which stays the last whole one while the next composes (`Cards.card`). */
const CARD_SHOWS = new WeakMap<Card, Pick<ShownFigure, 'anim' | 'frame' | 'view'>>();
function shownOn(card: Card | null, asked: ShownFigure): ShownFigure {
  if (!card) return asked;
  const was = CARD_SHOWS.get(card);
  if (!was) CARD_SHOWS.set(card, { anim: asked.anim, frame: asked.frame, view: asked.view });
  // Mirrored as it is drawn now: a figure alike either way round shares one card, flipped as it is laid.
  const same = !was || (was.anim === asked.anim && was.frame === asked.frame && was.view === asked.view);
  return same ? asked : { ...asked, anim: was.anim, frame: was.frame, view: was.view };
}

/** The hands a figure's dress holds. */
const handsOf = (dress: Dress | null | undefined) => ({
  right: dress?.outfit.right ?? null,
  left: dress?.outfit.left ?? null,
});

/** Everyone who may strike a blow on foot, for the attack feel's arcs: the player in their dress with their weapons'
 *  looks, each foe in its dress, and each other player seen. */
export function strikersOf(
  fight: Fighting,
  own: { readonly dress: Dress; readonly looks: readonly [GlowLook, GlowLook] },
  foes: FoeFigures,
  otherViews: ReadonlyMap<number, FighterView>,
  others: ReadonlyMap<number, Placed>,
): Striker[] {
  return [
    { id: fight.player, player: true, view: fight.own, ...handsOf(own.dress), looks: own.looks },
    ...[...fight.foes.values()].map((kept) => ({ id: kept.id, view: kept.view, ...handsOf(foes.dressOf(kept)) })),
    ...[...otherViews].map(([number, view]) => ({
      id: number,
      player: true,
      view,
      ...handsOf(others.get(number)?.dress),
    })),
  ];
}

/** Where each figure stands, by its fighter's number: the player's as the room last saw them, a foe's or another
 *  player's as drawn, a player a Tempest holds aloft up where their figure hangs; null for one not there. */
export function figureWhere(
  fight: Fighting,
  ...drawn: readonly ReadonlyMap<number, { readonly x: number; readonly y: number; readonly z: number }>[]
): (id: number) => readonly [number, number, number] | null {
  const own = fight.own;
  return (id) => {
    if (id === fight.player && own) return [own.x, own.y, own.z + liftOf(fight, id)];
    const figure = drawn.map((placed) => placed.get(id)).find((found) => found !== undefined);
    return figure ? [figure.x, figure.y, figure.z + liftOf(fight, id)] : null;
  };
}

/** The player's own figure as `walker` draws it from the eye at `eye`, off where it stands by the attack feel's
 *  `shift` and kept in `drawnAt` as drawn (its blow's arc follows it): flashing as it is struck, Veiled, Charged or
 *  Exposed as its fight says, smeared by its own swing, built as it `arrival` says, and leaning to face the eye as it
 *  falls. None through the player's own eyes, unless a cutscene holds the camera. */
export function ownCard(
  walker: Walker,
  fight: Fighting,
  flashes: Flashes,
  arrival: number | undefined,
  eye: FiguresEye,
  feel: {
    readonly shift: (id: number, view: FighterView | null) => Vector;
    readonly smear: (id: number) => Smear | null;
    readonly drawnAt: Map<number, DrawnFigure>;
  },
): CardAt | null {
  const shift = feel.shift(fight.player, fight.own);
  const own = walker.figure(eye.x, eye.y, flashes.flashOf(fight.player), shift, eye.held);
  if (!own) return null;
  const body = shownBody(walker.player);
  const feet: Vector = [body.x + shift[0], body.y + shift[1], body.z + shift[2]];
  const { anim, frame } = walker.look;
  const shown = handsHeldIn(fight, fight.player)
    ? shownOn(own.card, figureShown(walker.you.dress.body, anim, frame, walker.you.facing, feet, eye))
    : undefined;
  feel.drawnAt.set(fight.player, { feet, anim, flip: own.flip, shown, facing: walker.you.facing });
  const statuses = fight.own?.statuses;
  const [charged, exposed] = [(statuses?.charge ?? 0) > 0, (statuses?.expose ?? 0) > 0];
  const looks = { veiled: veiledIn(fight, fight.player), charged, exposed, smear: feel.smear(fight.player), arrival };
  const lift = walker.player.lift ?? 0;
  return { ...own, ...looks, hasted: hastedIn(fight, fight.player), facesEye: walker.fall !== null, lift };
}

/** The fight's display as every place on foot shows it: the player's own fighter, the foes marked, where each figure
 *  stands, the frame's events, the blocks that hide what lies behind them, whether through the player's own eyes, the
 *  parry's window and the ability bar. */
export function fightShown(
  fight: Fighting,
  foes: FoeFigures,
  where: HudFrame['where'],
  events: HudFrame['events'],
  blocks: readonly Block[],
  firstPerson: boolean,
): Pick<HudFrame, 'own' | 'foes' | 'where' | 'events' | 'blocks' | 'player' | 'firstPerson' | 'parryOpen'> &
  Pick<HudFrame, 'parryWindow' | 'abilities'> {
  const { own, player, parryOpen, parryWindow, abilities } = fight;
  return {
    own,
    foes: foes.marked(fight),
    where,
    events,
    blocks,
    player,
    firstPerson,
    parryOpen,
    parryWindow,
    abilities,
  };
}

/** Where every figure is placed from this frame (x, y) and how near the eye one may stand: while a cutscene holds the
 *  camera (`held`), from its eye, nothing kept off the lens; else from the player's own, where through their own eyes
 *  no other figure stands so near that it fills the view. */
export interface FiguresEye {
  readonly x: number;
  readonly y: number;
  readonly nearest: number;
  readonly held: boolean;
}

/** The eye figures are placed for: a cutscene's (`cutscene`, null for none), else the player's own shot's. */
export function figuresEye(
  cutscene: readonly [number, number, number] | null | undefined,
  own: readonly [number, number, number],
  firstPerson: boolean,
): FiguresEye {
  if (cutscene) return { x: cutscene[0], y: cutscene[1], nearest: 0, held: true };
  return { x: own[0], y: own[1], nearest: firstPerson ? CARD_NEAREST_M : 0, held: false };
}

/** What the player's figure was last dressed in: their gear, the loadout drawn, whether bare handed, and whether
 *  Settings showed the helm. */
export interface Dressed {
  gear: GearState | null;
  loadout: number;
  bare?: boolean;
  helmet?: boolean;
}

/** Dresses the player's figure in their gear as their room last sent it, its hands the loadout drawn (empty while
 *  `bare`: the Lodestone's bearer holds no weapon, as the room has them) and its helm left out while Settings hides
 *  it, once any of these changes from what it was `dressed` in, its weapons glowing in their element; and says
 *  whether a horse is worn. */
export function dressInGear(
  walker: Walker,
  forge: Cards,
  gear: GearState | null,
  dressed: Dressed,
  bare = false,
): void {
  const { loadout } = walker.player;
  const helmet = helmetShown();
  const same = gear === dressed.gear && loadout === dressed.loadout && bare === (dressed.bare ?? false);
  if (!gear || (same && helmet === (dressed.helmet ?? true))) return;
  [dressed.gear, dressed.loadout, dressed.bare, dressed.helmet] = [gear, loadout, bare, helmet];
  const wardrobe = forge.wardrobe(walker.you.dress.body);
  if (wardrobe) {
    const outfit = gearOutfit(gear, wardrobe, walker.you.dress.outfit, loadout);
    walker.you.dress = { ...walker.you.dress, outfit: shownOutfit(outfit, helmet) };
    const spare = spareOutfit(gear, wardrobe, outfit, loadout);
    walker.spare = spare && shownOutfit(spare, helmet);
  }
  if (bare) walker.you.dress = { ...walker.you.dress, outfit: { ...walker.you.dress.outfit, right: null, left: null } };
  walker.glow = heldElements(gear, loadout);
  walker.ridesIn(gear);
  walker.spareGlow = heldElements(gear, otherLoadout(loadout))[0];
}
