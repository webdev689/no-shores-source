// A 2D context for tests that draws nothing and keeps every point a path or a fill was given, and every number any
// call was given, so a test can hold a drawing to staying finite and on its canvas and to being the same for a seed.
// As chart.test.ts's fake, any method it does not know answers 0; gradients and pixels are kept small and real, and
// the context's turns and moves are followed, so a point is kept where it lands on the canvas.
import type { Ink2D } from './inkKit.ts';

export interface InkLog {
  readonly context: Ink2D;
  /** Every point laid: path points, the corners of filled rectangles, arcs' middles. */
  readonly points: [number, number][];
  /** Every number handed to any call, in order. */
  readonly numbers: number[];
  /** How many calls were made. */
  calls(): number;
}

const POINTED = new Set(['moveTo', 'lineTo', 'quadraticCurveTo', 'bezierCurveTo', 'arc', 'ellipse', 'arcTo']);

/** A log for a canvas `width` by `height`. */
export function inkLog(width = Infinity, height = Infinity): InkLog {
  const points: [number, number][] = [];
  const numbers: number[] = [];
  let calls = 0;
  // The transform now, [a, b, c, d, e, f] as the canvas keeps it, and those saved.
  let matrix = [1, 0, 0, 1, 0, 0];
  const saved: number[][] = [];
  const landed = (x: number, y: number): [number, number] => {
    const [acrossX = 1, acrossY = 0, downX = 0, downY = 1, moveX = 0, moveY = 0] = matrix;
    return [acrossX * x + downX * y + moveX, acrossY * x + downY * y + moveY];
  };
  // The transform now followed by `then`, both as the canvas keeps them.
  const times = (...then: number[]) => {
    const [acrossX = 1, acrossY = 0, downX = 0, downY = 1, moveX = 0, moveY = 0] = matrix;
    const [thenAcrossX = 1, thenAcrossY = 0, thenDownX = 0, thenDownY = 1, thenX = 0, thenY = 0] = then;
    matrix = [
      acrossX * thenAcrossX + downX * thenAcrossY,
      acrossY * thenAcrossX + downY * thenAcrossY,
      acrossX * thenDownX + downX * thenDownY,
      acrossY * thenDownX + downY * thenDownY,
      acrossX * thenX + downX * thenY + moveX,
      acrossY * thenX + downY * thenY + moveY,
    ];
  };
  const gradient = { addColorStop: (stop: number) => void numbers.push(stop) };
  const made: Record<string, unknown> = {
    canvas: { width, height },
    createLinearGradient: () => gradient,
    createRadialGradient: () => gradient,
    getImageData: (_left: number, _top: number, width: number, height: number) => ({
      width,
      height,
      // The pixels are not kept: one row stands for the sheet, so a large plate costs nothing.
      data: new Uint8ClampedArray(Math.min(width * height, 4096) * 4),
    }),
    fillRect: (x: number, y: number, width: number, height: number) => {
      points.push(landed(x, y), landed(x + width, y + height));
    },
    getTransform: () => ({
      a: matrix[0] ?? 1,
      b: matrix[1] ?? 0,
      c: matrix[2] ?? 0,
      d: matrix[3] ?? 1,
      e: matrix[4] ?? 0,
      f: matrix[5] ?? 0,
    }),
    save: () => void saved.push([...matrix]),
    restore: () => void (matrix = saved.pop() ?? [1, 0, 0, 1, 0, 0]),
    translate: (x: number, y: number) => times(1, 0, 0, 1, x, y),
    rotate: (angle: number) => times(Math.cos(angle), Math.sin(angle), -Math.sin(angle), Math.cos(angle), 0, 0),
    scale: (x: number, y: number) => times(x, 0, 0, y, 0, 0),
  };
  const context = new Proxy(made, {
    get: (held, key) => {
      const own = Reflect.get(held, key);
      if (typeof key !== 'string' || (own !== undefined && typeof own !== 'function')) return own;
      return (...args: unknown[]) => {
        calls++;
        for (const arg of args) if (typeof arg === 'number') numbers.push(arg);
        if (POINTED.has(key)) {
          for (
            let index = 0;
            index + 1 < args.length && index < (key === 'arc' || key === 'ellipse' ? 2 : 6);
            index += 2
          )
            points.push(landed(args[index] as number, args[index + 1] as number));
        }
        return typeof own === 'function' ? (own as (...given: unknown[]) => unknown)(...args) : 0;
      };
    },
    set: (held, key, value) => {
      if (typeof value === 'number') numbers.push(value);
      return Reflect.set(held, key, value);
    },
  });
  return { context: context as unknown as Ink2D, points, numbers, calls: () => calls };
}
