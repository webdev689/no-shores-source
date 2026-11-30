import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Child, Node } from '../ui/node.ts';
import { FAKE_FACE, laidOf, laidWith } from '../ui/uiForTests.ts';
import { GLOW_LAYERS, NOTICE_S, RankNotices, type RankShown, rankNoticeNode } from './rankNotice.ts';
import { hudLayout } from '../combat/hudLayout.ts';
import { COMPASS, UNDER_COMPASS } from '../plus/compass.ts';

const VIEWS = [
  [1920, 1080],
  [1280, 720],
  [360, 640],
] as const;
/** The longest lines the notices say, and a short one. */
const NOTICES: readonly RankShown[] = [
  { kind: 'character', level: 24, line: 'THE ELITE DUNGEON OF THE WEEK OPENS' },
  { kind: 'ship', level: 20, line: 'THE SHIPYARD SELLS THE FRIGATE' },
  { kind: 'character', level: 10, line: 'ELITE SEAS OPEN' },
];

test('no line of the emblem crosses a row of the words, the rule runs out both sides, all 16 px clear of the edges', () => {
  for (const [width, height] of VIEWS)
    for (const notice of NOTICES)
      // Still growing in at 0.25 s, its bands must stand where the rows do too.
      for (const age of [0.25, 2]) {
        const laid = laidOf(rankNoticeNode({ notice, age }, { width, height }, FAKE_FACE), width, height);
        const [emblem, words] = [laidWith(laid, 'rank-emblem'), laidWith(laid, 'rank-words')];
        if (!emblem || !words) return assert.fail('the emblem and the words laid');
        const said = `${notice.line} at ${width} by ${height}, ${age} s`;
        // The bands the emblem is drawn cleared in, as its picture is keyed: each one's middle, half its height and
        // half its width, shares of its side.
        const bands = (emblem.node.picture?.key ?? '')
          .split(' ')
          .slice(3)
          .map((band) => band.split(',').map(Number));
        assert.equal(bands.length, 3, said);
        const [middle, across, side] = [
          emblem.box.y + emblem.box.height / 2,
          emblem.box.x + emblem.box.width / 2,
          emblem.box.height,
        ];
        const rows = laid.filter((each) => each.parent === words);
        assert.equal(rows.length, 3, 'the title, the level and the line');
        // Each row's words (the title's own, not its rules), each laid where the notice says.
        for (const row of rows.map((each) => laid.find((one) => one.parent === each && one.node.text) ?? each)) {
          const inside = bands.some(
            ([centre = 0, half = 0, wide = 0]) =>
              row.box.y >= middle + (centre - half) * side - 0.5 &&
              row.box.y + row.box.height <= middle + (centre + half) * side + 0.5 &&
              row.box.x >= across - wide * side - 0.5 &&
              row.box.x + row.box.width <= across + wide * side + 0.5,
          );
          assert.ok(inside, `${said}: a row at ${row.box.y} stands in a cleared band`);
          assert.ok(row.box.x >= 16 && row.box.x + row.box.width <= width - 16, `${said}: 16 px clear of the edges`);
        }
        const rules = laid.filter((each) => each.parent === rows[0] && each.node.height === 1);
        assert.equal(rules.length, 2, 'a rule each side');
        for (const rule of rules) assert.ok(rule.box.x >= 16 && rule.box.x + rule.box.width <= width - 16, said);
        if (age === 2 && width >= 1280)
          assert.ok(
            rules.every((rule) => rule.box.width > emblem.box.width * 0.5),
            `${said}: running well past the emblem`,
          );
      }
});

/** Every picture a node holds, by the size the atlas draws it at: its own `pixel` size, else its laid box. */
function atlasEntries(root: Node, width: number, height: number): string[] {
  return laidOf(root, width, height).flatMap(({ node, box }) => {
    const picture = node.picture;
    if (!picture) return [];
    const [across, down] = picture.pixel
      ? [picture.pixel.width, picture.pixel.height]
      : [Math.round(box.width), Math.round(box.height)];
    return [`${picture.key} ${across}x${down}`];
  });
}

/** Every title as laid, by its spacing, so each new spacing is a new line the text's cache lays. */
const spacings = (node: Child): number[] =>
  node
    ? [...(node.text?.tracking === undefined ? [] : [node.text.tracking]), ...(node.children ?? []).flatMap(spacings)]
    : [];

test('a notice from its first frame to its last draws a few pictures and lays a few spacings, not one a frame', () => {
  for (const [width, height] of [
    [1920, 1080],
    [3840, 2160],
  ] as const) {
    const entries = new Set<string>();
    const spaced = new Set<number>();
    for (let age = 0; age < NOTICE_S; age += 1 / 60) {
      const node = rankNoticeNode({ notice: NOTICES[0] as RankShown, age }, { width, height }, FAKE_FACE);
      for (const entry of atlasEntries(node, width, height)) entries.add(entry);
      for (const tracking of spacings(node)) spaced.add(tracking);
    }
    // The emblem, its glow and the light's sweep, each drawn once.
    assert.equal(entries.size, 3, `${width}: ${[...entries].join('; ')}`);
    assert.ok(spaced.size <= 20, `${width}: ${spaced.size} spacings`);
  }
});

test('a notice hidden partway and shown again goes on where it was, its sound played once', () => {
  const heard: string[] = [];
  const notices = new RankNotices(
    () => 'ATTACK AND DEFENCE RISE',
    (cue) => heard.push(cue),
    () => undefined,
  );
  notices.hear([{ kind: 'character', from: 3, to: 4 }]);
  notices.frame(0, false);
  notices.frame(1, false);
  for (let held = 0; held < 20; held += 1) assert.equal(notices.frame(1, true), null);
  assert.equal(notices.frame(0, false)?.age, 1, 'where it was');
  notices.frame(1, false);
  assert.deepEqual(heard, ['rankUp']);
});

test('levels gained before a notice shows show once, at the last, its line the highest thing opened', () => {
  const said: string[] = [];
  const notices = new RankNotices(
    (rise) => `${rise.from}-${rise.to}`,
    () => undefined,
    (words) => said.push(words),
  );
  notices.hear([{ kind: 'character', from: 3, to: 4 }]);
  notices.hear([{ kind: 'character', from: 4, to: 6 }]);
  assert.deepEqual(notices.frame(0, true), null, 'held');
  assert.deepEqual(notices.frame(0, false)?.notice, { kind: 'character', level: 6, line: '3-6' });
  assert.deepEqual(said, ['LEVEL UP. Level 6. 3-6.']);
});

test('the emblem and its glow are drawn at the screen’s own pixels, never past the atlas', () => {
  const pictures = (scale: number, width: number, height: number) =>
    laidOf(
      rankNoticeNode({ notice: NOTICES[0] as RankShown, age: 2 }, { width, height }, FAKE_FACE, scale),
      width,
      height,
    ).flatMap(({ node }) => (node.picture?.pixel ? [node.picture.pixel.width] : []));
  assert.deepEqual(pictures(1, 1920, 1080), [549, 366]);
  assert.deepEqual(pictures(2, 1920, 1080), [1098, 732]);
  assert.deepEqual(pictures(2, 3840, 2160), [2047, 1464], 'the glow kept to the atlas');
});

/** The emblem's side and the title's height as laid in a view. */
function proportion(width: number, height: number) {
  const laid = laidOf(
    rankNoticeNode({ notice: NOTICES[2] as RankShown, age: 2 }, { width, height }, FAKE_FACE),
    width,
    height,
  );
  const emblem = laidWith(laid, 'rank-emblem');
  const title = laid.find((each) => each.node.text?.words === 'LEVEL UP');
  if (!emblem || !title) return assert.fail('the emblem and the title laid');
  return { emblem, title, laid };
}

test('the notice keeps one proportion at every view, its emblem sized as its words are, as the HUD is', () => {
  const ratios = (
    [
      [1280, 720],
      [1920, 1080],
      [2560, 1440],
      [3840, 2160],
    ] as const
  ).map(([width, height]) => {
    const { emblem, title } = proportion(width, height);
    return emblem.box.height / title.box.height;
  });
  for (const ratio of ratios) assert.ok(Math.abs(ratio / (ratios[1] ?? 1) - 1) < 0.04, `${ratios.join(', ')}`);
  assert.equal(
    proportion(3840, 2160).emblem.box.height,
    2 * proportion(1920, 1080).emblem.box.height,
    'doubled past 1440p',
  );
});

test('the notice stands between the compass’s column and the crosshair, its emblem smaller where it must be', () => {
  for (const [width, height] of [...VIEWS, [3840, 2160], [880, 480], [320, 480]] as const) {
    const { zoom, compassTop } = hudLayout(width, height);
    const compassFoot = compassTop + (UNDER_COMPASS - COMPASS.top) * zoom;
    const { emblem, laid } = proportion(width, height);
    const words = laidWith(laid, 'rank-words');
    if (!words) return assert.fail('the words laid');
    const said = `${width} by ${height}`;
    assert.ok(emblem.box.y >= compassFoot, `${said}: the emblem under the compass`);
    assert.ok(words.box.y >= compassFoot, `${said}: the words under the compass`);
    // A view 480 tall has no room for the words between the compass and the crosshair: the compass wins.
    if (height <= 480) continue;
    const crosshair = height / 2 - 28 * zoom;
    assert.ok(emblem.box.y + emblem.box.height <= crosshair, `${said}: the emblem above the crosshair`);
    assert.ok(words.box.y + words.box.height <= crosshair, `${said}: the words above the crosshair`);
  }
  assert.ok(proportion(360, 640).emblem.box.height < 200, 'smaller on a phone');
});

/** `rgb` with each of the glow's layers laid over it at its middle. */
const glowed = (rgb: readonly number[]): number[] =>
  GLOW_LAYERS.reduce(
    (under, { rgb: over, alpha }) => under.map((channel, index) => channel * (1 - alpha) + (over[index] ?? 0) * alpha),
    [...rgb],
  );
const luminance = ([red = 0, green = 0, blue = 0]: readonly number[]) =>
  (0.2126 * red + 0.7152 * green + 0.0722 * blue) / 255;

test('the glow, at its middle, reads over a bright sea and sky better than the plain gold, and lifts dark ground less', () => {
  // The glow it replaced: the gold alone, 0.42 opaque at its middle.
  const plain = (rgb: readonly number[]) =>
    rgb.map((channel, index) => channel * 0.58 + ([243, 207, 134][index] ?? 0) * 0.42);
  const moved = (from: readonly number[], to: readonly number[]) =>
    Math.hypot(...to.map((channel, index) => channel - (from[index] ?? 0)));
  const sky = [176, 204, 232];
  assert.ok(moved(sky, glowed(sky)) > 1.5 * moved(sky, plain(sky)), 'over the sky it reads half as well again');
  const ground = [34, 56, 30];
  const lift = (glow: (rgb: readonly number[]) => number[]) => luminance(glow(ground)) - luminance(ground);
  assert.ok(lift(glowed) < lift(plain), 'over dark ground it lifts less');
});
