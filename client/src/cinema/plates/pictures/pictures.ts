// Every picture a reel's plate may name, by its key: each a drawer, a pure function of the context, the plate's size
// and its seed, so a plate drawn twice is the same plate.
import type { Ink2D } from '../inkKit.ts';
import { drawBurned } from './burned.ts';
import { drawChanged } from './changed.ts';
import { drawCharts } from './charts.ts';
import { drawCoast } from './coast.ts';
import { drawExpanse } from './expanse.ts';
import { drawLedger } from './ledger.ts';
import { drawOverlook } from './overlook.ts';
import { drawPorts } from './ports.ts';
import { drawTithe } from './tithe.ts';

/** Draws a plate `width` by `height` pixels from `seed`. */
export type Drawer = (context: Ink2D, width: number, height: number, seed: number) => void;

export const PICTURES: Readonly<Record<string, Drawer>> = {
  expanse: drawExpanse,
  coast: drawCoast,
  burned: drawBurned,
  changed: drawChanged,
  charts: drawCharts,
  tithe: drawTithe,
  ledger: drawLedger,
  ports: drawPorts,
  overlook: drawOverlook,
};

/** The keys a reel may name. */
export const PICTURE_KEYS: ReadonlySet<string> = new Set(Object.keys(PICTURES));
