// What a scene draws of a figure: its card, the forge's composed picture on the GPU, and where and how each is drawn.
import type { GlowElement, GlowLook } from '../elementGlow.ts';

/** A figure's picture as a scene draws it: its texture, its size in pixels, its feet on it, and for a weapon that
 *  glows the outline's field (GLOW_PAD larger on each side) and its element. */
export interface Card {
  readonly texture: GPUTexture;
  readonly width: number;
  readonly height: number;
  readonly root: readonly [number, number];
  readonly glow?: { readonly texture: GPUTexture; readonly look: GlowElement };
  /** The motions of the moving dyes its picture is marked with, a bit each (`marksOf`); none for a still picture. */
  readonly moves?: number;
}

/** One card to draw: where its feet stand (world metres), whether it is mirrored, its flash as it is struck (its stage,
 *  `FLASH` in cardLooks.ts, and colour), how many times life size it stands (1 unless said: a figure aboard a ship
 *  drawn larger than life is drawn as large as it is), its statuses that show (Veiled, Exposed, Charged, Hasted), how
 *  many pixels it is shaken across, how far it has dissolved as it dies and in which element, how much of it is still
 *  to come as it arrives (1 none to 0 whole, `arrivals.ts`), the smear its own swing leaves behind it (figure pixels
 *  across the eye's right and up, and its colour; only the Test Ground draws one), and how hard its weapon's glow
 *  surges (1 at rest). */
export interface CardAt {
  readonly card: Card;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly flip: boolean;
  readonly flash?: { readonly stage: number; readonly colour: readonly [number, number, number] };
  readonly scale?: number;
  readonly veiled?: boolean;
  readonly exposed?: boolean;
  readonly charged?: boolean;
  readonly hasted?: boolean;
  readonly jitter?: number;
  readonly dissolve?: { readonly share: number; readonly look: GlowLook };
  readonly arrival?: number | undefined;
  /** The look it is built in while it arrives (`cardLooks.ts` ARRIVING): a player's, unless a foe's says. */
  readonly arriving?: number | undefined;
  readonly smear?: {
    readonly across: number;
    readonly up: number;
    readonly colour: readonly [number, number, number];
  } | null;
  readonly surge?: number;
  /** A Lattice figure: its crystal glows of itself, never darker than a floor, so it reads at night. */
  readonly crystal?: boolean;
  /** Leaned to face the eye rather than standing upright, as a fallen body seen from above is drawn. */
  readonly facesEye?: boolean;
  /** No contact shade nor shadow: a thing hovering over the ground, as a drop does, not standing on it. */
  readonly hovers?: boolean;
}
