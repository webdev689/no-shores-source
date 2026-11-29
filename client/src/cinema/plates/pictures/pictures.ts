// Every picture a reel's plate may name, by its key: each a drawer, a pure function of the plate's three layers, its
// size and its seed, so a plate drawn twice is the same plate; and each plate's life, what the compositor moves in it
// while it shows (water crawling, fog drifting, embers rising, a light breathing, fire's reds flickering or the
// crystal's pulsing). What is heard under a plate is the reel's own soundscape (game/reels/reelScapes.ts).
import type { Colour } from '../inkKit.ts';
import { drawBurned } from './burned.ts';
import { drawChanged } from './changed.ts';
import { drawCharts } from './charts.ts';
import { drawCoast } from './coast.ts';
import { drawExpanse } from './expanse.ts';
import type { PlateLayers } from './layers.ts';
import { drawLedger } from './ledger.ts';
import { drawOrders } from './orders.ts';
import { drawOverlook } from './overlook.ts';
import { drawPorts } from './ports.ts';
import { drawTithe } from './tithe.ts';

/** Draws a plate `width` by `height` pixels from `seed` into its layers. */
export type Drawer = (layers: PlateLayers, width: number, height: number, seed: number) => void;

/** A part of a plate, `[left, top, right, bottom]` as shares of it. */
export type Part = readonly [number, number, number, number];

export interface PlateLife {
  /** Where water lies, its ripples crawling. */
  readonly water?: Part;
  /** Fog drifting across: its band's middle and depth down the plate, and how thick it lies. */
  readonly fog?: readonly [number, number, number];
  /** Specks carried through a part of the plate: embers rising (`rise` 1), snow falling (-1). */
  readonly specks?: { readonly within: Part; readonly colour: Colour; readonly rise: number };
  /** A light breathing: where, how far its glow reaches as a share of the plate's height, its colour and strength. */
  readonly light?: {
    readonly at: readonly [number, number];
    readonly reach: number;
    readonly colour: Colour;
    readonly strength: number;
  };
  /** How the plate's reds move: flickering as fire does, or pulsing slowly as the crystal. */
  readonly reds?: 'flicker' | 'pulse';
}

export interface Picture {
  readonly draw: Drawer;
  readonly life: PlateLife;
}

const FIRE_LIGHT: Colour = [232, 170, 92];
const LAMP: Colour = [236, 196, 130];

export const PICTURES: Readonly<Record<string, Picture>> = {
  expanse: {
    draw: drawExpanse,
    life: {
      light: { at: [0.12, 0.15], reach: 0.9, colour: LAMP, strength: 0.14 },
    },
  },
  coast: {
    draw: drawCoast,
    // The harbour's water only, past the quay's lip, so the quay, its crane and its people stand still.
    life: { water: [0.55, 0.47, 1, 1] },
  },
  burned: {
    draw: drawBurned,
    life: {
      water: [0, 0.6, 1, 0.9],
      specks: { within: [0, 0.12, 1, 0.6], colour: [226, 132, 60], rise: 1 },
      reds: 'flicker',
    },
  },
  changed: {
    draw: drawChanged,
    life: { fog: [0.78, 0.3, 0.22], reds: 'pulse' },
  },
  charts: {
    draw: drawCharts,
    life: {
      light: { at: [0.145, 0.347], reach: 0.8, colour: LAMP, strength: 0.16 },
    },
  },
  tithe: {
    draw: drawTithe,
    life: { water: [0, 0.6, 1, 1], fog: [0.55, 0.45, 0.4] },
  },
  ledger: {
    draw: drawLedger,
    life: {
      light: { at: [0.193, 0.243], reach: 0.35, colour: LAMP, strength: 0.4 },
      reds: 'flicker',
    },
  },
  ports: {
    draw: drawPorts,
    life: {
      water: [0.54, 0.54, 1, 1],
      specks: { within: [0.54, 0, 1, 1], colour: [236, 236, 230], rise: -1 },
    },
  },
  overlook: {
    draw: drawOverlook,
    life: {
      water: [0, 0.66, 1, 1],
      light: { at: [0.62, 0.11], reach: 0.4, colour: FIRE_LIGHT, strength: 0.45 },
      reds: 'flicker',
    },
  },
  orders: {
    draw: drawOrders,
    life: {
      light: { at: [0.15, 0.45], reach: 0.6, colour: LAMP, strength: 0.3 },
      specks: { within: [0, 0, 0.6, 1], colour: [210, 186, 150], rise: -1 },
    },
  },
};

/** The keys a reel may name. */
export const PICTURE_KEYS: ReadonlySet<string> = new Set(Object.keys(PICTURES));
