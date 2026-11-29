import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Child, Node } from '../ui/node.ts';
import { FAKE_FACE, laidOf, laidWith } from '../ui/uiForTests.ts';
import { NOTICE_S, RankNotices, type RankShown, rankNoticeNode } from './rankNotice.ts';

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
  const pictures = (scale: number, height: number) =>
    laidOf(
      rankNoticeNode({ notice: NOTICES[0] as RankShown, age: 2 }, { width: 1920, height }, FAKE_FACE, scale),
      1920,
      height,
    ).flatMap(({ node }) => (node.picture?.pixel ? [node.picture.pixel.width] : []));
  assert.deepEqual(pictures(1, 1080), [551, 367]);
  assert.deepEqual(pictures(2, 1080), [1101, 734]);
  assert.deepEqual(pictures(2, 2160), [2047, 1468], 'the glow kept to the atlas');
});
