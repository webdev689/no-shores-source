import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { LayoutMarks } from '../terrain/layoutMarks.ts';
import { layoutMarks } from './layoutDrawing.ts';
import { Labels, type Project } from './screenMarks.ts';

const DOWNS: LayoutMarks = {
  id: 'downs',
  kind: 'patrol',
  name: 'Downs',
  ring: [
    [0, 0],
    [1000, 0],
    [1000, 1000],
    [0, 1000],
  ],
  areas: [
    { kind: 'hamlet', name: 'Saltgrass', at: [300, 300], radius: 150 },
    { kind: 'gate', name: '', at: [900, 900], radius: 40, leadsTo: 'burned-mill' },
  ],
  paths: [
    {
      tier: 'track',
      points: [
        [300, 300],
        [900, 900],
      ],
      heights: [5, 6],
    },
    {
      tier: 'footpath',
      points: [
        [300, 300],
        [300, 900],
      ],
      heights: [5, 7],
    },
  ],
  ways: [],
  sites: [
    { kind: 'gate', at: [900, 900], radius: 40, holds: 'burned-mill' },
    { kind: 'foes', at: [300, 300], radius: 60 },
  ],
};

/** A 2D map `metresPerPixel` metres a pixel. */
const map =
  (metresPerPixel: number): Project =>
  (x, y) => ({ x: x / metresPerPixel, y: y / metresPerPixel });

test('a layout too small on screen draws nothing: its node already shows as a dot or an outline', () => {
  const labels = new Labels();
  const drawn = layoutMarks([DOWNS], map(100), labels);
  assert.deepEqual(drawn, { below: [], dots: [] });
  assert.deepEqual(labels.marks, []);
});

test('close, a layout draws its section ring, its areas, its paths by width and its sites, with names', () => {
  const labels = new Labels();
  const drawn = layoutMarks([DOWNS], map(1), labels);
  const lines = drawn.below.filter((mark) => mark.shape === 'line');
  // Two areas, two paths, the ring, and the foes' ring round the hamlet's middle, under its name.
  assert.equal(lines.length, 6);
  const widths = lines.flatMap((mark) => (mark.shape === 'line' && mark.casing ? [mark.width] : []));
  assert.deepEqual(widths, [4.5, 2.6], 'a track is drawn wider than a footpath, at their widths in metres');
  assert.equal(drawn.dots.length, 1, 'the gate');
  const names = labels.marks.flatMap((mark) => (mark.shape === 'label' ? [mark.text] : []));
  assert.ok(names.includes('Saltgrass · hamlet'));
  assert.ok(names.includes('Gate to burned-mill'));
});

test('from afar a path keeps a width that is seen, a track wider than a footpath', () => {
  const drawn = layoutMarks([DOWNS], map(8), new Labels());
  const widths = drawn.below.flatMap((mark) => (mark.shape === 'line' && mark.casing ? [mark.width] : []));
  assert.deepEqual(widths, [2.5, 1.5]);
});

test('3D: a path stands at its laid heights, and the rest on the ground', () => {
  const asked: (number | undefined)[] = [];
  const project: Project = (x, y, height) => {
    asked.push(height);
    return { x, y };
  };
  layoutMarks([DOWNS], project, new Labels());
  assert.ok(asked.includes(5) && asked.includes(7));
  assert.ok(asked.includes(undefined));
});

test("a village's streets and lanes are drawn along their line at their widths, a street wider than a lane", () => {
  const ways = [
    {
      kind: 'Street',
      width: 6,
      points: [
        [300, 300],
        [500, 300],
      ],
      heights: [5, 5],
    },
    {
      kind: 'Lane',
      width: 4,
      points: [
        [400, 300],
        [400, 450],
      ],
      heights: [5, 6],
    },
  ] as const;
  const plain = layoutMarks([DOWNS], map(1), new Labels());
  const drawn = layoutMarks([{ ...DOWNS, ways }], map(1), new Labels());
  assert.equal(drawn.below.length, plain.below.length + 2);
  const widths = drawn.below.flatMap((mark) => (mark.shape === 'line' && mark.casing ? [mark.width] : []));
  assert.deepEqual(widths, [4.5, 2.6, 6, 4]);
});
