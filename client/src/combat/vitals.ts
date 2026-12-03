// The player's vitals at the top left, after a souls-like display: long thin bars with pointed ends in a fine frame,
// health over Grace, each as long as what it holds. Their losses read as DFO's Enhanced HUD read them (a strip holds
// and drains, a bite breaks off and falls); health's frame flashes blood when it runs low and Grace's pulses pale gold
// at a quarter or less. While the player is Felled, Grace's bar breaks into pieces that fall, says "Felled" beside it
// and fills again as the stagger ends. Under them the healing charges stand as three diamonds, the next filling as the
// player's blows fill it, each brightening as a charge is gained or drunk; then the player's buffs in a row. Whole and
// untouched, every charge held, with no buff and no foe on the target plate, the bars rest out of sight, and the first
// point lost brings them back at once.
import { phoneSide, vitalsTop } from './hudLayout.ts';
import { PHONE } from '../player/phone.ts';
import { BAR_EDGE, BAR_TONES, type BarTone, CORNER, diamondCells, VITAL_SIZES } from '../plus/barFrame.ts';
import { motionReduced } from '../plus/kit.ts';
import { FILLS, TONES } from '../plus/tones.ts';
import type { Node } from '../ui/node.ts';
import type { FighterView } from '../rules/fighters.ts';
import { PIECE_LEAST } from '../plus/barLoss.ts';
import { LOW_SHARE, lowShare, Meter } from '../plus/meter.ts';
import { drawCells, drawMeter, mix, type Pen, thinBarNode } from './barDraw.ts';
import { barLength } from './hudLayout.ts';
import { ownBuffs, StatusRow } from './statusIcons.ts';

export type VitalName = 'health' | 'grace';
const VITALS: readonly [VitalName, string][] = [
  ['health', 'Health'],
  ['grace', 'Grace'],
];
/** The healing charges a player holds at most (crates/combat/src/tuning.rs). */
export const CHARGES_MOST = 3;

/** A vital as its bar shows it: its share of the whole, and what a screen reader says of it, rounded as a player
 *  reads it, never 0% while anything is left and never more than 100%. */
export function vitalOf(now: number, whole: number): { share: number; text: string } {
  const share = Math.max(0, Math.min(1, now / Math.max(1, whole)));
  const shown = now > 0 ? Math.max(1, Math.round(share * 100)) : 0;
  return { share, text: `${shown}%` };
}

/** The player's two vitals; with no fighter yet, both full. */
export function vitalsOf(own: FighterView | null): Record<VitalName, { share: number; text: string }> {
  return {
    health: own ? vitalOf(own.health, own.healthMax) : vitalOf(1, 1),
    grace: own ? vitalOf(own.grace, own.graceMax) : vitalOf(1, 1),
  };
}

/** The healing charges as their diamonds show them: each one's fill (a charge held whole, the next filling by the
 *  meter, the rest empty), how many are held, and what a screen reader says of them. With no fighter yet, all three. */
export function chargesShown(own: FighterView | null): { fills: number[]; held: number; text: string } {
  const held = Math.max(0, Math.min(CHARGES_MOST, Math.floor(own?.charges ?? CHARGES_MOST)));
  const meter = held < CHARGES_MOST ? Math.max(0, Math.min(1, own?.meter ?? 0)) : 0;
  const fills = Array.from({ length: CHARGES_MOST }, (unused, index) =>
    index < held ? 1 : index === held ? meter : 0,
  );
  const filled = Math.round(meter * 100);
  const next = held < CHARGES_MOST && filled > 0 ? `, the next ${filled}% filled` : '';
  return { fills, held, text: `${held} of ${CHARGES_MOST}${next}` };
}

/** Each vital's most, the fighter's own: a player's Grace is 100 (crates/combat/src/tuning.rs). */
export function vitalMost(own: FighterView | null): Record<VitalName, number> {
  return { health: own?.healthMax ?? 100, grace: own?.graceMax ?? 100 };
}

/** Whether the health warns: some left, but no more than `LOW_SHARE` of it (the kit's low law, which a ship's hull
 *  keeps too). */
export const healthLow = (own: FighterView | null): boolean =>
  !!own && lowShare(own.health / Math.max(1, own.healthMax));

/** Whether Grace warns: a quarter of it or less, felled or not, on a fighter still standing. */
export const graceLow = (own: FighterView | null): boolean =>
  !!own && own.action.kind !== 'dead' && own.grace / Math.max(1, own.graceMax) <= LOW_SHARE;

/** Whether a fighter is Felled: staggered because its Grace ran out. */
export const felled = (view: FighterView | null): boolean =>
  view?.action.kind === 'staggered' && view.action.cause === 'felled';

/** How long the vitals stand full and untouched before they rest, in seconds. */
export const REST_SECONDS = 4;

/** Whether every vital is whole: health and Grace short of no whole point, and every healing charge held. */
export const vitalsWhole = (own: FighterView | null): boolean =>
  !own ||
  (own.health > own.healthMax - 1 && own.grace > own.graceMax - 1 && (own.charges ?? CHARGES_MOST) >= CHARGES_MOST);

/** How long a diamond brightens as a charge is gained or drunk, in seconds: two steps. */
export const CHARGE_FLASH_SECONDS = 0.4;

/** How long the vitals have stood calm, `seconds` after `was`: whole, with no foe on the target plate. */
export const calmFor = (was: number, whole: boolean, targeted: boolean, seconds: number): number =>
  whole && !targeted ? was + Math.max(0, seconds) : 0;

/** One vital's bar: its meter, and how long its warning has stood (`warned`, Infinity while none). */
interface Bar {
  readonly meter: Meter;
  warned: number;
}

/** How each bar's frame warns: health's blood when low, Grace's pale gold at a quarter or less. */
const ALERTS: Record<VitalName, BarTone> = { health: BAR_TONES.blood, grace: BAR_TONES.grace };
/** A low bar's blink, on for its first half, in seconds. */
const LOW_BLINK = 0.9;
/** How the vitals go to rest (in six steps over 1.2 s) and come back (in two over 0.12 s). */
const FADE = { out: { seconds: 1.2, steps: 6 }, back: { seconds: 0.12, steps: 2 } } as const;
/** A healing charge filling toward the next: health's red paled toward the words' white. The bars' loss strip is a
 *  darker red, but a fill that dark stood under 1.7:1 against the diamond's well. */
const FILLING = mix(FILLS.health, TONES.word, 0.45);

/** The vitals at the top left. */
export class Vitals {
  private readonly bars: Record<VitalName, Bar>;
  private readonly buffs = new StatusRow('Your buffs');
  /** The healing charges as last shown (none held before the first), and each diamond's flash's seconds left. */
  private charges: { fills: number[]; held: number | null; text: string } = { ...chargesShown(null), held: null };
  private readonly flashes: number[] = Array.from({ length: CHARGES_MOST }, () => 0);
  private calm = 0;
  private wasLow: Record<VitalName, boolean> = { health: false, grace: false };
  private felled = false;
  private shown: Record<VitalName, { share: number; text: string }> = vitalsOf(null);
  private most: Record<VitalName, number> = vitalMost(null);
  /** How far the vitals show (1 whole, 0 at rest), where a fade began from and how long it has run. */
  private fade = { now: 1, from: 1, age: Infinity, resting: false };
  /** Health's length, as the layout last gave it, and whether the bars stand at the larger step. */
  private length = 0;
  private wide = false;

  constructor() {
    const bar = (): Bar => ({ meter: new Meter({ pieceLeast: PIECE_LEAST.vital }), warned: Infinity });
    this.bars = { health: bar(), grace: bar() };
  }

  /** Lays the bars at health's `length` and the step the display stands at. */
  lay(length: number, wide: boolean): void {
    [this.length, this.wide] = [length, wide];
  }

  /** Shows `own`'s vitals `seconds` on, `targeted` while a foe stands on the target plate. */
  update(own: FighterView | null, seconds: number, targeted: boolean): void {
    this.shown = vitalsOf(own);
    this.most = vitalMost(own);
    for (const [name] of VITALS) this.bars[name].meter.set(this.shown[name].share, seconds);
    const low: Record<VitalName, boolean> = { health: healthLow(own), grace: graceLow(own) };
    for (const [name] of VITALS) {
      const bar = this.bars[name];
      bar.warned = low[name] ? (this.wasLow[name] ? bar.warned + seconds : 0) : Infinity;
    }
    this.wasLow = low;
    const isFelled = felled(own);
    if (isFelled && !this.felled) this.bars.grace.meter.shatter();
    this.felled = isFelled;
    this.showCharges(own, seconds);
    const buffs = ownBuffs(own?.statuses);
    this.buffs.show(0, buffs);
    this.calm = calmFor(this.calm, vitalsWhole(own) && buffs.length === 0, targeted, seconds);
    this.stepFade(this.calm >= REST_SECONDS, seconds);
  }

  /** What the bars warn of: health low (its frame flashing blood), Grace low (pulsing pale gold), and whether the
   *  player is Felled. */
  get warnings(): { low: boolean; graceLow: boolean; felled: boolean } {
    return { low: this.wasLow.health, graceLow: this.wasLow.grace, felled: this.felled };
  }

  /** How many of Grace's pieces are falling, as it breaks. */
  felledPieces(): number {
    return this.bars.grace.meter.pieces.filter((piece) => piece.age === 0).length;
  }

  /** Whether the vitals stand at rest, out of sight. */
  get resting(): boolean {
    return this.fade.resting;
  }

  private stepFade(resting: boolean, seconds: number): void {
    const fade = this.fade;
    if (resting !== fade.resting) Object.assign(fade, { from: fade.now, age: 0, resting });
    else fade.age += seconds;
    const { seconds: long, steps } = resting ? FADE.out : FADE.back;
    const done = Math.min(1, Math.floor((fade.age / long) * steps + 1e-9) / steps);
    fade.now = fade.from + ((resting ? 0 : 1) - fade.from) * done;
  }

  /** The vitals at `zoom` times their size, standing at the view's top left. */
  node(zoom = 1): Node {
    const sizes = this.wide ? VITAL_SIZES.wide : VITAL_SIZES.base;
    const buffs = this.buffs.node((this.wide ? 36 : 24) * zoom, 6 * zoom, zoom);
    return {
      id: 'fight-vitals',
      label: 'Your vitals',
      direction: 'column',
      gap: sizes.gap * zoom,
      opacity: this.fade.now,
      // A phone's stand nearer its edge, where its top's buttons leave the bars little room (`hudLayout`).
      float: { to: 'screen', x: (PHONE.on ? phoneSide() : CORNER.side) * zoom, y: vitalsTop() * zoom, z: 1 },
      children: [
        ...VITALS.map(([name, label]) => this.barNode(name, label, sizes[name], zoom)),
        this.chargesNode(sizes.drinks, sizes.gap, zoom),
        buffs && { padding: [4 * zoom, 0, 0, 0], children: [buffs] },
      ],
    };
  }

  private barNode(name: VitalName, label: string, height: number, zoom: number): Node {
    const bar = this.bars[name];
    const length = this.length > 0 ? barLength(this.length, this.most[name], this.most.health, height) : 160;
    const warned = bar.warned;
    const alert = warned < Infinity && (motionReduced() || warned % LOW_BLINK < LOW_BLINK / 2);
    const isFelled = name === 'grace' && this.felled;
    return thinBarNode({
      name,
      label: `${label}: ${isFelled ? 'Felled' : this.shown[name].text}`,
      length,
      height,
      zoom,
      fill: (pen: Pen) => drawMeter(pen, bar.meter, FILLS[name], 'faint'),
      alert: alert ? ALERTS[name] : null,
      children: isFelled ? [this.felledNode(zoom)] : [],
    });
  }

  /** The healing charges `seconds` on; each charge gained or drunk flashes its own diamond. */
  private showCharges(own: FighterView | null, seconds: number): void {
    const shown = chargesShown(own);
    const was = this.charges.held ?? shown.held;
    for (let index = 0; index < CHARGES_MOST; index++)
      this.flashes[index] =
        index >= Math.min(was, shown.held) && index < Math.max(was, shown.held)
          ? CHARGE_FLASH_SECONDS
          : Math.max(0, (this.flashes[index] ?? 0) - seconds);
    this.charges = shown;
  }

  /** The healing charges as the vitals show them, at `zoom` times their size: a phone's drink button wears them; and
   *  how many are held. */
  drinks(zoom: number): { readonly node: Node; readonly held: number } {
    const sizes = VITAL_SIZES.base;
    return { node: this.chargesNode(sizes.drinks, sizes.gap, zoom), held: this.charges.held ?? CHARGES_MOST };
  }

  /** The healing charges' three diamonds, `size` pixels across: one held whole in health's red, the next filling from
   *  its foot by whole pixel rows in health's red paled toward the words' white (told from a whole one by its tone as
   *  well as its height), the rest the bars' track; a flash lights the diamond white, then the filling's tone. */
  private chargesNode(size: number, gap: number, zoom: number): Node {
    const still = motionReduced();
    const rows = size - BAR_EDGE * 2;
    const diamond = (fill: number, index: number): Node => {
      const left = still ? 0 : (this.flashes[index] ?? 0);
      const lit = left > CHARGE_FLASH_SECONDS / 2 ? TONES.word : left > 0 ? FILLING : null;
      const full = fill >= 1;
      const risen = lit || full ? rows : Math.round(fill * rows);
      const inside = lit ?? (full ? FILLS.health : FILLING);
      return {
        width: size * zoom,
        height: size * zoom,
        draw: (ui, box, scale, clip, fade) =>
          drawCells({ ui, box, scale: scale * zoom, clip, fade }, `charge ${size} ${risen} ${inside}`, size, size, () =>
            diamondCells(size, BAR_TONES.stone, risen, inside, TONES.groundTrack),
          ),
      };
    };
    return {
      direction: 'row',
      gap: gap * zoom,
      label: `Healing charges: ${this.charges.text}`,
      children: this.charges.fills.map(diamond),
    };
  }

  /** "Felled" beside Grace's bar, in its pale gold, while the player is Felled. */
  private felledNode(zoom: number): Node {
    const text: Node['text'] = {
      words: 'FELLED',
      size: (this.wide ? 2 : 1) * zoom,
      colour: FILLS.grace,
      edge: 'halo',
      wrap: false,
    };
    // Under the bar's right end, beside the healing charges: a full bar reaches the compass, so nothing stands past it.
    return { text, float: { at: [1, 1], anchor: [1, 0], y: 2 * zoom, z: 1 } };
  }
}
