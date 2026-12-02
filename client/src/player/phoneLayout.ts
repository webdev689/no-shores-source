// Where a phone's HUD stands on its view, CSS pixels: the stick's zone low on the left is kept clear of everything
// drawn (`inStickZone`); the right thumb's buttons stand in an arc by the bottom right, the Anima's at the corner; the
// top's buttons in a row at the top right, four to a row held upright; the notices, the quest tracker, and upright the
// place's name in one column at the right, held upright in the right half under the compass's column; the weapons
// over the arc upright, beside it sideways; the use prompt over the weapons. Laid for the left hand (`PHONE.left`)
// all of it below the top's buttons is mirrored, the stick then on the right and the arc on the left; the top's
// buttons keep the top right, the vitals holding the top left.
import { PHONE } from './phone.ts';
import { stickZoneOf } from './touch.ts';

/** The view's edge kept clear, a round button's side (past the least a finger takes, 44), the Anima's, a top
 *  button's and the gap between two. */
export const PHONE_EDGE = 12;
export const ROUND = 54;
export const ANIMA_ROUND = 76;
export const TOP_BUTTON = 44;
export const GAP = 6;
/** How much larger the thumb's buttons (the arc's, the helm's and the sea fight's) stand chosen Large in Settings;
 *  their reach from the Anima's is kept, so the arc stays clear of the stick. The top's buttons keep their size, the
 *  vitals beside their row upright. */
export const LARGE = 1.2;

/** How many times its own size each of the phone's buttons stands: `LARGE` where chosen. */
export const buttonScale = (large: boolean = PHONE.large): number => (large ? LARGE : 1);
/** How far the arc's buttons stand from the Anima's middle, and how far its corner stands over the view's foot, past
 *  the edge, for a phone's own bar at its foot. */
const ARC_REACH = 92;
const FOOT_LIFT = 8;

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

/** How many of the interface's pixels a phone's CSS pixel of these sizes takes, where the interface's pixel is smaller
 *  than the page's (`Interface.inward` over 1), so a button stays a finger's: never under 1. */
export const unitOf = (inward: number): number => Math.max(1, inward);

/** The right thumb's arc on a view `width` by `height`: the Anima's middle at the corner, and the middles of the
 *  three round buttons round it (the first Tenet's to its left, the second's up and left, the drink's above it); and
 *  the box they stand in; every size `unit` times its own (`unitOf`), the buttons `buttonScale` times that; mirrored
 *  to the bottom left for the left hand's thumb (`left`). */
export function arcOf(
  width: number,
  height: number,
  unit = 1,
  left: boolean = PHONE.left,
): { anima: Spot; round: readonly [Spot, Spot, Spot]; box: Box } {
  const size = buttonScale();
  const { bottom, side } = insets();
  const [edge, anima0] = [(PHONE_EDGE + FOOT_LIFT) * unit + bottom, (ANIMA_ROUND / 2) * unit * size];
  const anima = { x: width - PHONE_EDGE * unit - side - anima0, y: height - edge - anima0 };
  const toward = (degrees: number): Spot => ({
    x: Math.round(anima.x + Math.cos((degrees * Math.PI) / 180) * ARC_REACH * unit),
    y: Math.round(anima.y - Math.sin((degrees * Math.PI) / 180) * ARC_REACH * unit),
  });
  const reach = (ARC_REACH + (ROUND / 2) * size) * unit;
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

/** How many of the top's buttons stand in its row held upright, the rest going down under the first; the row's
 *  width. */
export const TOP_ROW = 4;
export const TOP_ROW_WIDTH = TOP_ROW * TOP_BUTTON + (TOP_ROW - 1) * GAP;
/** The most of the top's buttons that ever stand, and their row's width held sideways, all in one row. */
export const TOP_MOST = 5;
export const TOP_MOST_WIDTH = TOP_MOST * TOP_BUTTON + (TOP_MOST - 1) * GAP;

/** The top's buttons' boxes, `count` of them, the first at the right: a row at the top right, held upright four to a
 *  row and the rest down the right edge under the first; every size `unit` times its own. */
export function topButtonsOf(width: number, height: number, count: number, unit = 1): Box[] {
  const row = upright(width, height) ? TOP_ROW : count;
  const safe = insets();
  const [edge, side, gap] = [PHONE_EDGE * unit, TOP_BUTTON * unit, GAP * unit];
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
  // The top's buttons are laid in the interface's pixels, never under a CSS pixel each (`unitOf`).
  const buttons = ((PHONE_EDGE + TOP_BUTTON + GAP) * unitOf(PHONE.inward)) / PHONE.inward;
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
  const [top, right] = [PHONE_EDGE + TOP_BUTTON + GAP + safe.top, PHONE_EDGE + safe.side];
  if (upright(width, height)) return { right, top, width: Math.floor(width / 2 - PHONE_EDGE - right), left };
  // Sideways right of the target's plate (340 at most) under the compass.
  return { right, top, width: Math.min(264, Math.floor(width / 2 - 170 - PHONE_EDGE - right)), left };
}

/** Where the weapons' rows stand, their right edge's inset and their foot's over the view's foot: over the arc
 *  upright, beside it at the foot sideways; laid for the left hand (`left`) the inset is from the left edge. */
export function weaponsOf(
  width: number,
  height: number,
  left: boolean = PHONE.left,
): { readonly right: number; readonly foot: number; readonly left: boolean } {
  const [arc, safe] = [arcOf(width, height, 1, false).box, insets()];
  return upright(width, height)
    ? { right: PHONE_EDGE + safe.side, foot: height - arc.y + GAP, left }
    : { right: width - arc.x + GAP, foot: PHONE_EDGE + safe.bottom, left };
}

/** Where the use prompt's foot stands over the view's foot, its middle across and its widest: upright in the right
 *  half over the weapons, under the right thumb; sideways between the stick's zone and the arc, over the weapons;
 *  mirrored laid for the left hand (`left`). */
export function promptOf(
  width: number,
  height: number,
  left: boolean = PHONE.left,
): { readonly foot: number; readonly middle: number; readonly most: number } {
  const [arc, safe] = [arcOf(width, height, 1, false).box, insets()];
  const laid = upright(width, height)
    ? {
        foot: height - arc.y + GAP + WEAPONS_TALL + GAP,
        middle: Math.round((width * 3) / 4 - (PHONE_EDGE + safe.side) / 2),
        most: Math.floor(width / 2 - 2 * PHONE_EDGE - safe.side),
      }
    : {
        foot: PHONE_EDGE + safe.bottom + WEAPONS_TALL + GAP,
        middle: Math.round((Math.ceil(width * 0.42) + arc.x) / 2),
        most: arc.x - Math.ceil(width * 0.42) - 2 * GAP,
      };
  return left ? { ...laid, middle: width - laid.middle } : laid;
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
    return mirrored({ top, floor, middle: width / 4 + (PHONE_EDGE + side) / 2, most, size: 1 });
  }
  // Sideways between the stick's zone and the column at the right.
  const zone = Math.ceil(width * 0.42);
  const rail = railOf(width, height, false);
  const right = Math.min(arcOf(width, height, 1, false).box.x, width - rail.right - rail.width);
  const floor = height - promptOf(width, height, false).foot - PROMPT_TALL - GAP;
  const middle = Math.round((zone + right) / 2);
  return mirrored({ top, floor, middle, most: right - zone - 2 * GAP, size: 1 });
}

/** Where the Acquired feed's foot stands, its right edge's inset and its foot's over the view's: upright over the
 *  weapons and the use prompt's room, sideways left of the arc over the use prompt; laid for the left hand (`left`)
 *  the inset is from the left edge. */
export function feedOf(
  width: number,
  height: number,
  left: boolean = PHONE.left,
): { readonly right: number; readonly foot: number; readonly left: boolean } {
  const arc = arcOf(width, height, 1, false).box;
  const foot = promptOf(width, height, false).foot + PROMPT_TALL + GAP;
  return { right: upright(width, height) ? PHONE_EDGE + insets().side : width - arc.x + GAP, foot, left };
}

/** How tall the weapons' two rows stand on a phone, at most, and the use prompt over them held upright, its words on
 *  two lines, CSS pixels. */
export const WEAPONS_TALL = 96;
const PROMPT_TALL = 56;

/** Where a notice of what is obtained stands on a phone, its band's box: upright in the left half just over the
 *  stick's zone, sideways between the zone and the column at the right, over the use prompt; mirrored laid for the
 *  left hand (`left`). */
export function bandOf(width: number, height: number, tall: number, left: boolean = PHONE.left): Box {
  // Upright in the left half, the right being the notices' and the tracker's.
  if (upright(width, height))
    return flippedBox(
      {
        x: insets().side,
        y: Math.round(height * 0.42) - tall,
        width: Math.floor(width / 2 - GAP - insets().side),
        height: tall,
      },
      width,
      left,
    );
  const zone = Math.ceil(width * 0.42);
  const arc = arcOf(width, height, 1, false).box;
  // Over the use prompt, as the toasts' floor stands.
  const foot = height - promptOf(width, height, false).foot - PROMPT_TALL - GAP;
  // Left of the arc and of the column at the right, whose tracker it would cover.
  const rail = railOf(width, height, false);
  const right = Math.min(arc.x, width - rail.right - rail.width);
  return flippedBox({ x: zone, y: foot - tall, width: right - GAP - zone, height: tall }, width, left);
}
