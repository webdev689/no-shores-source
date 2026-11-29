// Every picture a reel's plate may name, by its key: each a drawer, a pure function of the plate's three layers, its
// size and its seed, so a plate drawn twice is the same plate; and each plate's life, what the compositor moves in it
// while it shows (water crawling, fog drifting, embers rising, a light breathing, fire's reds flickering or the
// crystal's pulsing), and what is heard under it.
import type { AmbienceLevels } from '../../ambience.ts';
import type { Colour } from '../inkKit.ts';
import { drawBurned } from './burned.ts';
import { drawChanged } from './changed.ts';
import { drawCharts } from './charts.ts';
import { drawCoast } from './coast.ts';
import { drawExpanse } from './expanse.ts';
import type { PlateLayers } from './layers.ts';
import { drawLedger } from './ledger.ts';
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
  /** The sea's and the storm's beds under it. */
  readonly sound: Partial<AmbienceLevels>;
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
      sound: { wind: 0.15, waves: 0.25, creak: 0.12 },
    },
  },
  coast: {
    draw: drawCoast,
    life: { water: [0, 0.5, 1, 1], sound: { gulls: 0.6, creak: 0.45, waves: 0.35, wind: 0.15 } },
  },
  burned: {
    draw: drawBurned,
    life: {
      water: [0, 0.6, 1, 0.9],
      specks: { within: [0, 0.12, 1, 0.6], colour: [226, 132, 60], rise: 1 },
      reds: 'flicker',
      sound: { fire: 0.9, wind: 0.3, waves: 0.2 },
    },
  },
  changed: {
    draw: drawChanged,
    life: { fog: [0.78, 0.3, 0.22], reds: 'pulse', sound: { deep: 0.4, wind: 0.08 } },
  },
  charts: {
    draw: drawCharts,
    life: {
      light: { at: [0.145, 0.347], reach: 0.8, colour: LAMP, strength: 0.16 },
      sound: { creak: 0.25, waves: 0.15 },
    },
  },
  tithe: {
    draw: drawTithe,
    life: { water: [0, 0.6, 1, 1], fog: [0.55, 0.45, 0.4], sound: { creak: 0.55, waves: 0.35, wind: 0.15 } },
  },
  ledger: {
    draw: drawLedger,
    life: {
      light: { at: [0.193, 0.243], reach: 0.35, colour: LAMP, strength: 0.4 },
      reds: 'flicker',
      sound: { fire: 0.12, creak: 0.1 },
    },
  },
  ports: {
    draw: drawPorts,
    life: {
      water: [0.5, 0.64, 0.97, 0.94],
      specks: { within: [0.5, 0.06, 0.97, 0.94], colour: [236, 236, 230], rise: -1 },
      sound: { wind: 0.5, waves: 0.25 },
    },
  },
  overlook: {
    draw: drawOverlook,
    life: {
      water: [0, 0.66, 1, 1],
      light: { at: [0.62, 0.11], reach: 0.4, colour: FIRE_LIGHT, strength: 0.45 },
      reds: 'flicker',
      sound: { fire: 0.35, waves: 0.5, wind: 0.25 },
    },
  },
};

/** The keys a reel may name. */
export const PICTURE_KEYS: ReadonlySet<string> = new Set(Object.keys(PICTURES));
