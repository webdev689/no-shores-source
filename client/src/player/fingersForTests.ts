// A phone's fingers for tests: a run as on a phone, the page's own state given back after, and the fingers put down,
// moved and lifted on a canvas the real input listens on.
import { Input } from './input.ts';
import { PHONE } from './phone.ts';

/** Runs `run` as on a phone, giving the page its own back after. */
export function onPhone(run: () => void): void {
  const was = { ...PHONE };
  PHONE.on = true;
  try {
    run();
  } finally {
    Object.assign(PHONE, was);
  }
}

/** A page as the phone's fingers reach it: a canvas the input listens on, its fingers put down, moved and lifted. */
export function fingersOn(width: number, height: number, takes: (x: number, y: number) => boolean) {
  const page = globalThis as unknown as Record<string, unknown>;
  Object.assign(page, { addEventListener: () => undefined, document: { pointerLockElement: null } });
  const listening = new Map<string, (event: unknown) => void>();
  const canvas = {
    addEventListener: (kind: string, run: (event: unknown) => void) => listening.set(kind, run),
    getBoundingClientRect: () => ({ left: 0, top: 0 }),
    clientWidth: width,
    clientHeight: height,
  } as unknown as HTMLCanvasElement;
  const input = new Input(canvas, () => false, { takes });
  const finger = (kind: string, id: number, x: number, y: number) =>
    listening.get(kind)?.({ pointerType: 'touch', pointerId: id, clientX: x, clientY: y });
  const done = () => {
    delete page['addEventListener'];
    delete page['document'];
  };
  return { input, finger, done };
}
