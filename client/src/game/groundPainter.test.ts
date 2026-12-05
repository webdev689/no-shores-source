import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { NodeLayout } from '../layout/layouts.ts';
import type { GroundPaint } from '../terrain/groundColour.ts';
import type { GroundPaintAnswer, GroundPaintAsk } from './groundPainter.ts';
import { groundPainter } from './groundPainter.ts';

const setting = { town: null, reach: 2500, corner: [0, 0] as const };
const ring = [
  [-50, -50],
  [50, -50],
  [50, 50],
  [-50, 50],
];
const lane = {
  id: 'lane',
  ring,
  paths: [],
  squares: [],
  ways: [
    {
      kind: 'Lane',
      width: 4,
      points: [
        [-20, 0.5, 0],
        [20, 0.5, 0],
      ],
    },
  ],
} as unknown as NodeLayout;

/** A stand-in for the page's Worker: it keeps what it was sent, and answers when the test says. */
class HeldWorker {
  static made: HeldWorker[] = [];
  readonly sent: GroundPaintAsk[] = [];
  private readonly heard = new Map<string, ((event: unknown) => void)[]>();
  terminated = false;
  constructor() {
    HeldWorker.made.push(this);
  }
  postMessage(ask: GroundPaintAsk): void {
    this.sent.push(ask);
  }
  addEventListener(kind: string, listener: (event: unknown) => void): void {
    this.heard.set(kind, [...(this.heard.get(kind) ?? []), listener]);
  }
  terminate(): void {
    this.terminated = true;
  }
  answer(data: GroundPaintAnswer): void {
    for (const listener of this.heard.get('message') ?? []) listener({ data });
  }
  fail(): void {
    for (const listener of this.heard.get('error') ?? [])
      listener({ message: 'gone', preventDefault: () => undefined });
  }
}

const withWorker = (body: () => void) => {
  const scope = globalThis as { Worker?: unknown };
  const before = scope.Worker;
  scope.Worker = HeldWorker;
  HeldWorker.made = [];
  try {
    body();
  } finally {
    scope.Worker = before;
  }
};

const paintOf = (west: number): GroundPaint => ({
  west,
  north: 0,
  texelM: 1,
  width: 1,
  height: 1,
  texels: new Uint8Array(2),
  channels: 2,
});

test('with no worker, a window is painted at once', () => {
  const painted: (GroundPaint | null)[] = [];
  const painter = groundPainter(setting, (paint) => painted.push(paint));
  assert.equal(painter.painted(), false);
  painter.paint([lane], [0, 0]);
  assert.equal(painted.length, 1);
  assert.ok(painted[0] && painted[0].width > 0, 'the lane is painted');
  assert.equal(painter.painted(), true);
});

test('a window asked while another is painted waits for it, of those waiting only the last is painted, and the ground stands in until the last asked is', () => {
  withWorker(() => {
    const painted: (GroundPaint | null)[] = [];
    const painter = groundPainter(setting, (paint) => painted.push(paint));
    const [worker] = HeldWorker.made;
    assert.ok(worker);
    assert.ok('setting' in worker.sent[0], 'what it paints is sent first');
    painter.paint([lane], [0, 0]);
    painter.paint([lane], [1500, 0]);
    painter.paint([lane], [3000, 0]);
    assert.equal(worker.sent.length, 2, 'one window is painted at a time');
    assert.equal(painter.painted(), false, 'nothing is painted yet');
    worker.answer({ ticket: 1, paint: paintOf(1) });
    assert.deepEqual(
      painted.map((paint) => paint?.west),
      [1],
    );
    assert.equal(painter.painted(), false, 'the window last asked is still being painted');
    const next = worker.sent[2];
    assert.ok(
      next && 'eye' in next && next.eye[0] === 3000,
      'the last window asked is painted next, the one between not',
    );
    assert.equal(worker.sent.length, 3);
    worker.answer({ ticket: 2, paint: paintOf(2) });
    assert.deepEqual(
      painted.map((paint) => paint?.west),
      [1, 2],
    );
    assert.equal(painter.painted(), true);
    // A place gone to far off on the same land: its ground stands in until its window comes.
    painter.paint([lane], [20_000, 0]);
    assert.equal(painter.painted(), false);
    worker.answer({ ticket: 3, paint: paintOf(3) });
    assert.equal(painter.painted(), true);
    painter.release();
    assert.ok(worker.terminated, 'its worker is let go with it');
  });
});

test('a painter whose worker fails paints the latest window at once, and every later one', () => {
  withWorker(() => {
    const painted: (GroundPaint | null)[] = [];
    const painter = groundPainter(setting, (paint) => painted.push(paint));
    const [worker] = HeldWorker.made;
    painter.paint([lane], [0, 0]);
    worker.fail();
    assert.equal(painted.length, 1, 'the window it held is painted here');
    assert.ok(worker.terminated);
    painter.paint([lane], [10, 0]);
    assert.equal(painted.length, 2);
    assert.equal(worker.sent.length, 2, 'nothing more is sent to it');
  });
});
