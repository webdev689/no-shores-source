// The ground under the layouts and a city's town painted off the game's frame (groundPaint.ts): a city's window takes
// a second or more to paint, and is painted again each time the eye moves on.
import type { CityPlan } from '../city/plan.ts';
import { townGround } from '../city/townGround.ts';
import type { NodeLayout } from '../layout/layouts.ts';
import type { GroundPaint } from '../terrain/groundColour.ts';
import { type LaidTown, paintOfLayouts } from './groundPaint.ts';

/** What a painter paints round the eye: its city's plan as the land's worker gave it (none for a landmass with no
 *  city), how far round the eye, metres, and the window's corner (world). */
export type GroundPaintSetting = {
  readonly planText: string | null;
  readonly reach: number;
  readonly corner: readonly [number, number];
};

/** What the page asks the ground's worker: first what it paints, then each window by the layouts near the eye. */
export type GroundPaintAsk =
  | { readonly setting: GroundPaintSetting }
  | { readonly ticket: number; readonly near: readonly NodeLayout[]; readonly eye: readonly [number, number] };

/** The ground's worker's answer to a window asked of it: its paint, or why not. */
export type GroundPaintAnswer =
  { readonly ticket: number; readonly paint: GroundPaint | null } | { readonly ticket: number; readonly error: string };

/** A city's town as its paint lays it, read from its plan's text. */
export function laidTown(planText: string | null): LaidTown | null {
  if (planText === null) return null;
  const plan = JSON.parse(planText) as CityPlan;
  return { ways: plan.ways ?? [], squares: plan.squares ?? [], ground: townGround(plan) };
}

/** Paints the windows asked as `paintOfLayouts` does, in a worker of its own where there are workers, and hands each
 *  painting to `done`: one asked while another is painted waits for it, and of those waiting only the last is
 *  painted. With no worker, or once the worker has failed, a window is painted at once. `painted` says whether a
 *  window has been painted yet. */
export function groundPainter(
  setting: GroundPaintSetting,
  done: (paint: GroundPaint | null) => void,
): { paint(near: readonly NodeLayout[], eye: readonly [number, number]): void; painted(): boolean; release(): void } {
  type Window = { readonly near: readonly NodeLayout[]; readonly eye: readonly [number, number] };
  let town: { readonly laid: LaidTown | null } | null = null;
  const paintHere = ({ near, eye }: Window) =>
    paintOfLayouts(near, eye, setting.reach, setting.corner, (town ??= { laid: laidTown(setting.planText) }).laid);
  let worker: Worker | null =
    typeof Worker === 'undefined'
      ? null
      : new Worker(new URL('./groundPaintWorker.ts', import.meta.url), { type: 'module' });
  let [painted, released, ticket] = [false, false, 0];
  let [latest, waiting, painting] = [null as Window | null, null as Window | null, false];
  const settle = (paint: GroundPaint | null) => {
    painted = true;
    if (!released) done(paint);
  };
  const send = (window: Window) => {
    painting = true;
    worker?.postMessage({ ticket: ++ticket, near: window.near, eye: window.eye } satisfies GroundPaintAsk);
  };
  if (worker) {
    worker.postMessage({ setting } satisfies GroundPaintAsk);
    worker.addEventListener('message', (event: MessageEvent<GroundPaintAnswer>) => {
      painting = false;
      const answer = event.data;
      // A window that could not be painted leaves the last painted as it is.
      if ('error' in answer) {
        painted = true;
        console.error('the ground could not be painted:', answer.error);
      } else settle(answer.paint);
      const next = waiting;
      waiting = null;
      if (next && !released) send(next);
    });
    // A worker that fails (to load, or on a window) is let go, and the latest window asked painted here.
    worker.addEventListener('error', (event) => {
      event.preventDefault();
      console.error("the ground's painter stopped:", event.message);
      worker?.terminate();
      [worker, waiting, painting] = [null, null, false];
      if (latest && !released) settle(paintHere(latest));
    });
  }
  return {
    paint: (near, eye) => {
      if (released) return;
      latest = { near, eye };
      if (!worker) settle(paintHere(latest));
      else if (painting) waiting = latest;
      else send(latest);
    },
    painted: () => painted,
    release: () => {
      released = true;
      worker?.terminate();
      worker = null;
    },
  };
}
