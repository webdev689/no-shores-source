// Where a phone's HUD stands on its view, CSS pixels: the stick's zone low on the left is kept clear of everything
// drawn (`inStickZone`); the right thumb's buttons stand in an arc by the bottom right, the Anima's at the corner; the
// top's buttons in a row at the top right, four to a row held upright; the notices, the quest tracker, and upright the
// place's name in one column at the right, held upright in the right half under the compass's column; the weapons
// over the arc upright, beside it sideways; the use prompt over the weapons. Laid for the left hand (`PHONE.left`)
// all of it below the top's buttons is mirrored, the stick then on the right and the arc on the left; the top's
// buttons keep the top right, the vitals holding the top left.
import { PHONE } from './phone.ts';
import { stickZoneOf } from './touch.ts';

/** The HUD's one edge and one gap: every piece stands `PHONE_EDGE` in from the safe area's edge and `GAP` from its
 *  neighbours, sizes and offsets on a `STEP`. A round button's side (past the least a finger takes, 44), the Anima's,
 *  a top button's. */
export const PHONE_EDGE = 12;
export const GAP = 8;
export const STEP = 4;
export const ROUND = 56;
export const ANIMA_ROUND = 76;
export const TOP_BUTTON = 44;
/** How much larger the thumb's buttons (the arc's, the helm's and the sea fight's, the weapons') stand chosen Large in
 *  Settings, where they have room; a top button's side then. */
export const LARGE = 1.2;
const TOP_LARGE = 52;

/** How many times its own size each of the phone's buttons stands: `LARGE` where chosen. */
export const buttonScale = (large: boolean = PHONE.large): number => (large ? LARGE : 1);
/** How far the arc's buttons stand from the Anima's middle at their own size, and how far its corner stands over the
 *  view's foot, past the edge, for a phone's own bar at its foot. */
const ARC_REACH = 92;
const FOOT_LIFT = 8;
/** `value` up to the next step. */
const stepped = (value: number): number => Math.ceil(value / STEP) * STEP;

/** The target's plate's share of the compass's column (`PLATES.boss.share`, `plus/barLayout.ts`). */
export const TARGET_SHARE = 0.76;

/** A box on the view, CSS pixels from its top left. */
export interface Spot {
  readonly x: number;
  readonly y: number;
}
export interface Box {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

const upright = (width: number, height: number): boolean => height >= width;

/** The safe area's insets (`PHONE.safe`) while the game plays as a phone, in the interface's pixels (`PHONE.inward` a
 *  CSS pixel); none elsewhere. `side` is the larger of its sides, as what stands at one side stands at the other laid
 *  for the left hand. */
export function safeOf(): {
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly left: number;
  readonly side: number;
} {
  if (!PHONE.on) return { top: 0, right: 0, bottom: 0, left: 0, side: 0 };
  const [{ top, right, bottom, left }, inward] = [PHONE.safe, PHONE.inward];
  const side = Math.max(left, right) * inward;
  return { top: top * inward, right: right * inward, bottom: bottom * inward, left: left * inward, side };
}

/** The safe area a screen set against it keeps inside (`Interface.safe`), the interface's pixels: the sides by the
 *  wider of the two, so either hand's layout clears a notch. */
export function phoneSafe(): {
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly left: number;
} {
  const { top, bottom, side } = safeOf();
  return { top, right: side, bottom, left: side };
}
const insets = safeOf;

/** `spot` mirrored across a view `width` wide where `left`. */
const flipped = (spot: Spot, width: number, left: boolean): Spot => (left ? { x: width - spot.x, y: spot.y } : spot);
/** `box` mirrored across a view `width` wide where `left`. */
const flippedBox = (box: Box, width: number, left: boolean): Box =>
  left ? { ...box, x: width - box.x - box.width } : box;

/** The right thumb's arc on a view `width` by `height`: the Anima's middle at the corner, and the middles of the
 *  three round buttons round it (the first Tenet's to its left, the second's up and left, the drink's above it); and
 *  the box they stand in; the buttons `buttonScale` times their size; mirrored to the bottom left for the left hand's
 *  thumb (`left`). */
export function arcOf(
  width: number,
  height: number,
  left: boolean = PHONE.left,
): { anima: Spot; round: readonly [Spot, Spot, Spot]; box: Box } {
  return arcAt(width, height, arcScale(width, height), left);
}

/** How far the arc's buttons stand from the Anima's middle at `size` times their own: every two a gap apart, the
 *  Tenets' at 45 degrees round it. */
const reachAt = (size: number): number =>
  Math.max(
    ARC_REACH,
    stepped((ROUND * size + GAP) / (2 * Math.sin(Math.PI / 8))),
    stepped(((ANIMA_ROUND + ROUND) * size) / 2 + GAP),
  );

/** How many times its own size the arc stands on a view `width` by `height`: Large's where chosen, as near it as the
 *  stick's zone leaves room for, the First Tenet a gap clear of it. */
export function arcScale(width: number, height: number, large: boolean = PHONE.large): number {
  if (!large) return 1;
  const zone = stickZoneOf(width, height, false);
  for (let size = LARGE; size > 1; size -= 0.02) {
    const first = arcAt(width, height, size, false).round[0];
    if (first.x - (ROUND * size) / 2 >= zone.x + zone.width + GAP) return size;
  }
  return 1;
}

/** The arc at `size` times its own (`arcOf`). */
function arcAt(
  width: number,
  height: number,
  size: number,
  left: boolean,
): { anima: Spot; round: readonly [Spot, Spot, Spot]; box: Box } {
  const out = reachAt(size);
  const { bottom, side } = insets();
  const [edge, anima0] = [PHONE_EDGE + FOOT_LIFT + bottom, (ANIMA_ROUND / 2) * size];
  const anima = { x: width - PHONE_EDGE - side - anima0, y: height - edge - anima0 };
  const toward = (degrees: number): Spot => ({
    x: Math.round(anima.x + Math.cos((degrees * Math.PI) / 180) * out),
    y: Math.round(anima.y - Math.sin((degrees * Math.PI) / 180) * out),
  });
  const reach = out + (ROUND / 2) * size;
  const box = {
    x: anima.x - reach,
    y: anima.y - reach,
    width: width - (anima.x - reach),
    height: height - (anima.y - reach),
  };
  const round = [toward(180), toward(135), toward(90)] as const;
  return {
    anima: flipped(anima, width, left),
    round: [flipped(round[0], width, left), flipped(round[1], width, left), flipped(round[2], width, left)],
    box: flippedBox(box, width, left),
  };
}

/** How many of the top's buttons stand in its row held upright, the rest going down under the first; the most that
 *  ever stand, all in one row held sideways. */
const TOP_ROW = 4;
const TOP_MOST = 5;
/** The least room the top's row leaves the vitals beside it held upright, and the compass between it and the vitals'
 *  side held sideways, CSS px: Large's top buttons give way to their size where they would leave less. */
const VITALS_LEAST = 100;
const COMPASS_LEAST = 120;

/** A top button's side on a view `width` by `height`: Large's where chosen and its row leaves the vitals and the
 *  compass their least room, else a finger's. */
export function topSide(width: number, height: number, large: boolean = PHONE.large): number {
  if (!large) return TOP_BUTTON;
  const side = insets().side;
  const room = upright(width, height)
    ? width - 2 * side - 3 * PHONE_EDGE - 2 * GAP - topRowWidth(width, height, TOP_LARGE)
    : width - 2 * (PHONE_EDGE + topRowWidth(width, height, TOP_LARGE) + GAP + side);
  return room >= (upright(width, height) ? VITALS_LEAST : COMPASS_LEAST) ? TOP_LARGE : TOP_BUTTON;
}

/** The top's row's width on a view `width` by `height`, its buttons `side` across: four held upright, all five
 *  sideways. */
export function topRowWidth(width: number, height: number, side: number = topSide(width, height)): number {
  const row = upright(width, height) ? TOP_ROW : TOP_MOST;
  return row * side + (row - 1) * GAP;
}

/** The top's buttons' boxes, `count` of them, the first at the right: a row at the top right, held upright four to a
 *  row and the rest down the right edge under the first; a gap apart. */
export function topButtonsOf(width: number, height: number, count: number): Box[] {
  const row = upright(width, height) ? TOP_ROW : count;
  const safe = insets();
  const [edge, side, gap] = [PHONE_EDGE, topSide(width, height), GAP];
  return Array.from({ length: count }, (unused, index) => {
    const [across, down] = index < row ? [index, 0] : [0, index - row + 1];
    return {
      x: width - edge - safe.side - (across + 1) * side - across * gap,
      y: edge + safe.top + down * (side + gap),
      width: side,
      height: side,
    };
  });
}

/** How far down an upright view a held map's parchment reaches, as a share of its height: over the thumbs' controls,
 *  with room under it for the legend's press. */
const MAP_FOOT = 0.58;

/** Where a held map's parchment stands on a phone held upright, CSS pixels down the view: from under the top's
 *  buttons (the column's top) to over the thumbs' controls. Null when the game plays as no phone, or held sideways. */
export function mapBand(width: number, height: number): { readonly head: number; readonly foot: number } | null {
  if (!PHONE.on || !upright(width, height)) return null;
  // The top's buttons are laid in the interface's pixels, `inward` of them to a CSS pixel.
  const buttons = (PHONE_EDGE + topSide(width * PHONE.inward, height * PHONE.inward) + GAP) / PHONE.inward;
  return { head: buttons + PHONE.safe.top, foot: MAP_FOOT * height };
}

/** The column at the right holding the place's name, the notices and the tracker: its right edge's inset, its top
 *  and its width. Upright it stands in the right half, so nothing in it reaches the stick's zone however long it
 *  runs; sideways it stands under the top's buttons and over the arc. Laid for the left hand (`left`) it stands at the
 *  left, its inset from the left edge, under the vitals. */
export function railOf(
  width: number,
  height: number,
  left: boolean = PHONE.left,
): { readonly right: number; readonly top: number; readonly width: number; readonly left: boolean } {
  const safe = insets();
  const [top, right] = [PHONE_EDGE + topSide(width, height) + GAP + safe.top, PHONE_EDGE + safe.side];
  if (upright(width, height)) return { right, top, width: Math.floor(width / 2 - PHONE_EDGE - right), left };
  // Sideways right of the target's plate under the compass, a gap clear of it: the plate as wide as the fight's display
  // lays it, its share of the compass's column (60% of the view's width), 340 at most.
  const plate = Math.min(340, TARGET_SHARE * Math.round(width * 0.6));
  return { right, top, width: Math.min(264, Math.floor(width / 2 - plate / 2 - GAP - right)), left };
}

/** Where the weapons' rows stand, their right edge's inset and their foot's over the view's foot: over the arc
 *  upright, beside it at the foot sideways; laid for the left hand (`left`) the inset is from the left edge. */
export function weaponsOf(
  width: number,
  height: number,
  left: boolean = PHONE.left,
): { readonly right: number; readonly foot: number; readonly left: boolean } {
  const [arc, safe] = [arcOf(width, height, false).box, insets()];
  return upright(width, height)
    ? { right: PHONE_EDGE + safe.side, foot: height - arc.y + GAP, left }
    : { right: Math.round(width - arc.x + GAP), foot: PHONE_EDGE + safe.bottom, left };
}

/** Where the use prompt's foot stands over the view's foot, its outer edge across and its widest: upright in the
 *  right half over the weapons, its right edge on theirs and the column's; sideways between the stick's zone and the
 *  arc over the weapons, its right edge on theirs; mirrored laid for the left hand (`left`), its left edge then. */
export function promptOf(
  width: number,
  height: number,
  left: boolean = PHONE.left,
): { readonly foot: number; readonly edge: number; readonly most: number } {
  const [arc, safe] = [arcOf(width, height, false).box, insets()];
  const zone = stickZoneOf(width, height, false);
  const laid = upright(width, height)
    ? {
        foot: height - arc.y + GAP + weaponsTall(width, height) + GAP,
        edge: width - PHONE_EDGE - safe.side,
        most: Math.floor(width - PHONE_EDGE - safe.side - (zone.x + zone.width + GAP)),
      }
    : {
        foot: PHONE_EDGE + safe.bottom + weaponsTall(width, height) + GAP,
        edge: Math.round(arc.x - GAP),
        most: arc.x - GAP - (zone.x + zone.width + GAP),
      };
  return left ? { ...laid, edge: width - laid.edge } : laid;
}

/** Whether `box` keeps out of the stick's zone on a view `width` by `height`: no part of it over the zone's box. */
export function clearOfStick(box: Box, width: number, height: number): boolean {
  const zone = stickZoneOf(width, height);
  return (
    box.x + box.width <= zone.x ||
    box.x >= zone.x + zone.width ||
    box.y + box.height <= zone.y + 1 ||
    box.y >= zone.y + zone.height
  );
}

/** Where the toasts' column stands, a step smaller than a computer's: from `under` (the compass's column's foot) down
 *  to its floor, upright in the left half, the right being the notices' and the tracker's, sideways between the stick's
 *  zone and the column at the right; its middle across and its widest; mirrored laid for the left hand (`left`). */
export function toastsOf(
  width: number,
  height: number,
  under: number,
  left: boolean = PHONE.left,
): {
  readonly top: number;
  readonly floor: number;
  readonly middle: number;
  readonly most: number;
  readonly size: number;
} {
  // Never down into the stick's zone upright, nor onto the use prompt sideways: a column too tall rises instead.
  const mirrored = <Laid extends { middle: number }>(laid: Laid): Laid =>
    left ? { ...laid, middle: width - laid.middle } : laid;
  // Under a notch however short the column over them (none at all while the player lies dead).
  const top = Math.max(under, insets().top) + GAP;
  if (upright(width, height)) {
    const [floor, side] = [Math.floor(height * 0.42) - GAP, insets().side];
    const most = width / 2 - 2 * PHONE_EDGE - side;
    // Its left edge on the vitals' and the company's.
    return mirrored({ top, floor, middle: PHONE_EDGE + side + most / 2, most, size: 1 });
  }
  // Sideways between the stick's zone and the column at the right.
  const zone = Math.ceil(width * 0.42);
  const rail = railOf(width, height, false);
  const right = Math.min(arcOf(width, height, false).box.x, width - rail.right - rail.width);
  const floor = height - promptOf(width, height, false).foot - PROMPT_TALL - GAP;
  const middle = Math.round((zone + right) / 2);
  return mirrored({ top, floor, middle, most: right - zone - 2 * GAP, size: 1 });
}

/** Where the Acquired feed's foot stands, its right edge's inset and its foot's over the view's, its widest and how
 *  tall it may rise: upright over the weapons and the use prompt's room in the right half, clear of the stick's zone,
 *  up to the view's middle; sideways left of the arc over the use prompt, between the stick's zone and the arc, up to
 *  under the top's buttons; laid for the left hand (`left`) the inset is from the left edge. */
export function feedOf(
  width: number,
  height: number,
  left: boolean = PHONE.left,
): {
  readonly right: number;
  readonly foot: number;
  readonly left: boolean;
  readonly most: number;
  readonly room: number;
} {
  const arc = arcOf(width, height, false).box;
  const foot = promptOf(width, height, false).foot + PROMPT_TALL + GAP;
  if (upright(width, height)) {
    const right = PHONE_EDGE + insets().side;
    return { right, foot, left, most: Math.floor(width / 2 - right - GAP / 2), room: height - foot - height / 2 };
  }
  const zone = stickZoneOf(width, height, false);
  const top = PHONE_EDGE + topSide(width, height) + GAP + insets().top;
  const right = width - arc.x + GAP;
  return { right, foot, left, most: arc.x - GAP - (zone.x + zone.width + GAP), room: height - foot - top };
}

/** A weapon card's width and least height on a phone, CSS px; Large's where it keeps a gap clear of the stick's
 *  zone. */
const CARD = { width: 144, tall: 44 } as const;
const CARD_LARGE = { width: 168, tall: 52 } as const;

/** A weapon card's width and least height on a view `width` by `height` (`WeaponRows.card`): Large's where chosen and
 *  its cards keep a gap clear of the stick's zone, both cards one size. */
export function weaponCardOf(
  width: number,
  height: number,
  large: boolean = PHONE.large,
): { readonly width: number; readonly tall: number } {
  if (!large) return CARD;
  const zone = stickZoneOf(width, height, false);
  const right = upright(width, height) ? width - PHONE_EDGE - insets().side : arcOf(width, height, false).box.x - GAP;
  return right - CARD_LARGE.width >= zone.x + zone.width + GAP ? CARD_LARGE : CARD;
}

/** How tall the weapons' two cards stand on a phone, under their brass rule, CSS px. */
export const weaponsTall = (width: number, height: number): number => 2 * weaponCardOf(width, height).tall + 12;
const PROMPT_TALL = 56;

/** Where a notice of what is obtained stands on a phone, its band's box: upright in the left half just over the
 *  stick's zone, sideways between the zone and the column at the right, over the use prompt; mirrored laid for the
 *  left hand (`left`). */
export function bandOf(width: number, height: number, tall: number, left: boolean = PHONE.left): Box {
  // Upright in the left half, the right being the notices' and the tracker's.
  if (upright(width, height))
    return flippedBox(
      {
        x: PHONE_EDGE + insets().side,
        y: Math.round(height * 0.42) - GAP - tall,
        width: Math.floor(width / 2 - PHONE_EDGE - GAP / 2 - insets().side),
        height: tall,
      },
      width,
      left,
    );
  const zone = Math.ceil(width * 0.42);
  const arc = arcOf(width, height, false).box;
  // Over the use prompt, as the toasts' floor stands.
  const foot = height - promptOf(width, height, false).foot - PROMPT_TALL - GAP;
  // Left of the arc and of the column at the right, whose tracker it would cover.
  const rail = railOf(width, height, false);
  const right = Math.min(arc.x, width - rail.right - rail.width);
  return flippedBox({ x: zone + GAP, y: foot - tall, width: right - 2 * GAP - zone, height: tall }, width, left);
}
