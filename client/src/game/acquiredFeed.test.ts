import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { GearState } from '../network/gearMessages.ts';
import { layout } from '../ui/layout.ts';
import { glyphDrawn } from '../ui/glyphs.ts';
import type { Child, Node } from '../ui/node.ts';
import type { Face } from '../ui/text.ts';
import { AcquiredFeed } from './acquiredFeed.ts';
import { companyNode } from './companyHud.ts';
import { sizesOf } from './gearNodes.ts';
import { sampleGear } from './gearShots.ts';
import { TRIUMPHS } from '../plus/titles.ts';

const face: Face = { glyph: () => glyphDrawn({ rows: ['#'], advance: 600 }) };
const VIEW = { width: 1280, height: 720 };
const sizes = sizesOf(VIEW.width, VIEW.height, 1);

/** The feed over gear the test sets, on a clock moved by hand. */
function feed() {
  let now = 0;
  let gear: GearState | null = sampleGear();
  const shown = new AcquiredFeed(
    () => gear && { gear, ask: () => undefined, forge: null, dress: null },
    () => {
      throw new Error('no forge here');
    },
    () => now,
  );
  const rows = () => {
    const node = shown.node(sizes, VIEW, false);
    return node ? (node.children ?? []).length : 0;
  };
  return { rows, shown, set: (next: GearState) => (gear = next), wait: (span: number) => (now += span) };
}

test('what a room first says, and what changes in the ten seconds after, is not a gain', () => {
  const { rows, set, wait } = feed();
  rows();
  set({ ...sampleGear(), aurem: 99_999 });
  wait(5_000);
  assert.equal(rows(), 0);
});

test('gains show a row each, a gain like one shown adds to its row, and the rows leave after a few seconds', () => {
  const { rows, set, wait } = feed();
  rows();
  wait(11_000);
  const base = sampleGear();
  set({ ...base, aurem: base.aurem + 10 });
  assert.equal(rows(), 1);
  set({ ...base, aurem: base.aurem + 20, shapes: (base.shapes ?? 0) + 1 });
  assert.equal(rows(), 2, 'more Aurem joins its row; Shapes take one of their own');
  wait(5_000);
  assert.equal(rows(), 0, 'gone after four and a half seconds and their fade');
});

test("currency, XP and reputation stand as short lines over the items' rows, and the sea's gains are told in", () => {
  const { set, wait, shown } = feed();
  shown.node(sizes, VIEW, false);
  wait(11_000);
  const base = sampleGear();
  set({
    ...base,
    aurem: base.aurem + 10,
    xp: base.xp + 250n,
    stocks: base.stocks.map((count, place) => (place === 0 ? count + 3 : count)),
  });
  const kidsOf = (node: Child) => (node ? (node.children ?? []) : []);
  const kinds = kidsOf(shown.node(sizes, VIEW, false)).map((child) =>
    child && typeof child === 'object' && 'padding' in child && Array.isArray(child.padding) && child.padding[3] === 4
      ? 'row'
      : 'line',
  );
  assert.deepEqual(kinds, ['line', 'line', 'row'], 'Aurem and XP over the fragments');
  shown.tell([
    {
      key: 'ship-0',
      name: 'Timber',
      count: 2,
      rarity: null,
      glyph: 'timber',
      tint: 0,
      item: null,
      emblem: null,
      icon: null,
      compact: false,
      word: null,
    },
  ]);
  assert.equal(kidsOf(shown.node(sizes, VIEW, false)).length, 4, 'what floats gathered at sea, told in');
});

test('the company shows each other member’s nameplate and the first invite, laid 240 by 48', () => {
  const person = (name: string, place: string | null) => ({ name, tag: null, emblem: null, level: 1, place });
  const none = companyNode(null);
  assert.equal(none, null);
  const node = companyNode({
    me: person('Me', null),
    privacy: 'open',
    company: { leader: 'Ansel', members: [person('Me', null), person('Ansel', 'sea')] },
    invites: [person('Corra', null)],
    nearby: [],
    guests: 0,
    friends: [],
    asking: [],
    asked: [],
    guild: null,
    guildInvites: [],
    blocked: [],
  });
  assert.ok(node);
  const laid = layout({ width: 'grow', height: 'grow', children: [node] } as Node, { x: 0, y: 0, ...VIEW }, { face });
  const plates = laid.filter((each) => each.node.width === 240);
  assert.equal(plates.length, 1, 'one plate: the player’s own is left out');
  assert.deepEqual([plates[0]?.box.width, plates[0]?.box.height], [240, 48]);
});

test("short lines and rows are capped apart: a kill's currency, XP and reputation never push its drops out", () => {
  const { rows, shown, wait } = feed();
  rows();
  const gain = (key: string, compact: boolean) => ({
    ...{ key, name: key, count: 1, rarity: null, glyph: 'aurem' as const, tint: 0 },
    ...{ item: null, emblem: null, icon: null, compact, word: null },
  });
  shown.tell(['aurem', 'xp', 'rep-0', 'art-0', 'ship-xp'].map((key) => gain(key, true)));
  shown.tell([0, 1, 2, 3, 4, 5].map((rarity) => gain(`vestige-${rarity}`, false)));
  assert.equal(rows(), 11, 'five lines over six rows');
  shown.tell([gain('shapes', true)]);
  wait(500);
  assert.equal(rows(), 11, 'a sixth line sends the oldest line, not a row, once it has faded');
});

test("a bounty taken and a quest acquired each stand as a row under the Journal's pictures, with no count", () => {
  const { shown } = feed();
  const plain = { count: 1, rarity: null, glyph: 'empty', tint: 0, item: null, emblem: null, icon: null } as const;
  shown.tell([
    { ...plain, key: 'bounty-0', name: 'Lantern Run', bounty: 0, bare: true, compact: false, word: null },
    {
      ...plain,
      key: 'quest-house',
      name: 'A House of Your Own',
      banner: 'story-crown',
      bare: true,
      compact: false,
      word: null,
    },
  ]);
  const node = shown.node(sizes, VIEW, false);
  assert.ok(node);
  const laid = layout({ width: 'grow', height: 'grow', children: [node] } as Node, { x: 0, y: 0, ...VIEW }, { face });
  const pictures = laid.flatMap((each) => (each.node.picture ? [each.node.picture.key] : []));
  assert.ok(pictures.includes('bounty face 0'), "the board's poster");
  assert.ok(pictures.includes('banner story-crown'), "the quest's banner");
  const counts = laid.filter((each) => each.node.text?.words === '+1');
  assert.equal(counts.length, 0, 'neither counts');
});

test("a title earned, a triumph done and an emblem found each toast as a row, under the seal's sign or the emblem's", () => {
  const { set, wait, shown } = feed();
  shown.node(sizes, VIEW, false);
  wait(11_000);
  // The Deep's triumphs all done but its first, which is then done and earns its title.
  const deep = TRIUMPHS.map(({ title, triumph }, place) => (title === 0 && place > 0 ? triumph.target : 0));
  const base = { ...sampleGear(), titles: [], triumphs: deep, emblems: [] };
  set(base);
  shown.node(sizes, VIEW, false);
  set({ ...base, titles: [0], triumphs: deep.map((count, place) => (place === 0 ? 1 : count)), emblems: [3] });
  const pictures = (node: Child): string[] =>
    node ? [node.picture?.key ?? '', ...(node.children ?? []).flatMap(pictures)].filter(Boolean) : [];
  const drawn = pictures(shown.node(sizes, VIEW, false));
  assert.ok(
    drawn.some((key) => key.startsWith('emblem seal-fathomless sign')),
    drawn.join(' | '),
  );
  assert.ok(
    drawn.some((key) => key.startsWith('emblem boatswain sign')),
    'the emblem found',
  );
  const said: string[] = [];
  const walk = (node: Child): void => {
    if (!node) return;
    if (node.text) said.push(String(node.text.words));
    (node.children ?? []).forEach(walk);
  };
  walk(shown.node(sizes, VIEW, false));
  assert.ok(
    said.includes('Triumph: Below the Waterline') && said.includes('Title earned: Fathomless'),
    said.join(' | '),
  );
});
