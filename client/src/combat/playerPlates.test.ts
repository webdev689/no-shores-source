import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { PlayerPlate } from '../network/plateMessages.ts';
import { TONES } from '../plus/tones.ts';
import type { Node } from '../ui/node.ts';
import { bandWidth } from '../ui/titleBand.ts';
import {
  type PlatedPlayer,
  SOCIAL_REACH_M,
  aimedPlayer,
  levelInk,
  plateBox,
  plateNode,
  plateWords,
} from './playerPlates.ts';

const plate = (more: Partial<PlayerPlate> = {}): PlayerPlate => ({
  player: 7,
  name: 'Mariner',
  level: 6,
  menu: false,
  tag: '',
  ...more,
});
const placed = (id: number, x: number, more: Partial<PlayerPlate> = {}, company = false): PlatedPlayer => ({
  id,
  feet: [x, 0, 0],
  plate: plate({ player: id, ...more }),
  company,
});
/** A camera at the origin's west, 1.6 m up, looking east along the ground. */
const camera = { eye: [-3, 0, 1.6] as const, forward: [1, 0, 0] as const, focal: 1.7 };

test('the square shows the level, gold for the levels past 20 that Prestige raises', () => {
  assert.deepEqual(
    [6, 20, 21, 30].map((level) => levelInk(level)),
    [TONES.word, TONES.word, TONES.brassHi, TONES.brassHi],
  );
  const words = (node: Node): string[] =>
    [node.text?.words, ...(node.children ?? []).flatMap((child) => (child ? words(child) : []))].filter(
      (each): each is string => typeof each === 'string',
    );
  assert.deepEqual(words(plateNode(placed(1, 2, { level: 27 }), 1)), ['27', 'Mariner']);
  const rewritten = { ...placed(1, 2, { level: 27 }), marked: true };
  assert.deepEqual(words(plateNode(rewritten, 1)), ['27', 'Mariner', 'Rewritten'], "a Breach's mark after the name");
});

test('the player under the crosshair within reach is aimed at, the nearest of several, never a guest', () => {
  const own = [-2, 0, 0] as const;
  assert.equal(aimedPlayer([placed(1, 2), placed(2, 3)], camera, own)?.id, 1, 'the nearest the eye');
  assert.equal(aimedPlayer([placed(1, 2, { name: '' })], camera, own), null, 'a guest has no name to be asked by');
  assert.equal(aimedPlayer([placed(1, 2, { name: '' }), placed(2, 3)], camera, own), null, 'nor may one be aimed past');
  assert.equal(aimedPlayer([placed(1, own[0] + SOCIAL_REACH_M + 0.5)], camera, own), null, 'past reach');
  const aside: PlatedPlayer = { ...placed(1, 2), feet: [2, 4, 0] };
  assert.equal(aimedPlayer([aside], camera, own), null, 'off the crosshair');
  assert.equal(aimedPlayer([placed(1, 2)], null, own), null, 'no camera, no aim');
});

test('a plate is green for the company and blue for anyone else, and a menu open shows the bubble', () => {
  const square = (node: ReturnType<typeof plateNode>) => node.children?.[0];
  const other = square(plateNode(placed(1, 0), 1));
  const company = square(plateNode(placed(1, 0, {}, true), 1));
  assert.ok(other && company && other.fill !== company.fill);
  assert.ok(other && !other.picture && company && !company.picture);
  const busy = square(plateNode(placed(1, 0, { menu: true }), 1));
  assert.ok(busy && busy.picture, "three dots in a speech bubble in the square's place");
  assert.equal(plateNode(placed(1, 0, { name: '' }), 1).children?.[1], false, 'a guest shows no name');
  const words = (node: ReturnType<typeof plateNode>) => JSON.stringify(node).match(/"words":"[^"]*"/g) ?? [];
  const sailing = { ...placed(1, 0), vessel: 'the Grey Gull' };
  assert.deepEqual(words(plateNode(sailing, 1)).slice(1), [
    `"words":"${sailing.plate.name}"`,
    '"words":"the Grey Gull"',
  ]);
  assert.deepEqual(words(plateNode({ ...sailing, plate: { ...sailing.plate, name: '' } }, 1)).slice(1), [
    '"words":"the Grey Gull"',
  ]);
});

test("a member's plate reads their guild's tag after their name, fainter; a guest's shows neither", () => {
  const words = (node: Node): string[] =>
    [node.text?.words, ...(node.children ?? []).flatMap((child) => (child ? words(child) : []))].filter(
      (said): said is string => said !== undefined,
    );
  const tagged = plateNode(placed(1, 0, { tag: 'SALT' }), 1);
  assert.deepEqual(words(tagged), ['6', 'Mariner', '[SALT]']);
  const tag = tagged.children?.find((child) => child && child.text?.words === '[SALT]');
  assert.ok(tag && (tag.opacity ?? 1) < 1, 'the tag a shade fainter than the name');
  assert.deepEqual(words(plateNode(placed(2, 0, { name: '', tag: 'SALT' }), 1)), ['6'], "a guest's square alone");
  assert.deepEqual(words(plateNode(placed(3, 0), 1)), ['6', 'Mariner'], 'in no guild, the name alone');
});

test('a plate is laid as wide as every word it draws after its square, the Rewritten mark too', () => {
  const words = (node: Node): string[] =>
    [node.text?.words, ...(node.children ?? []).flatMap((child) => (child ? words(child) : []))].filter(
      (said): said is string => said !== undefined,
    );
  for (const player of [
    placed(1, 0),
    placed(2, 0, { tag: 'SALT' }),
    placed(3, 0, { name: '' }),
    { ...placed(4, 0, { tag: 'SALT' }), marked: true },
    { ...placed(5, 0, { name: '' }), marked: true },
  ]) {
    assert.equal(plateWords(player), words(plateNode(player, 1)).slice(1).join(' '), `player ${player.id}`);
  }
});

test('the title a player wears stands under their name in its band, readable, and the plate is laid taller for it', () => {
  const texts = (node: Node): NonNullable<Node['text']>[] =>
    [node.text, ...(node.children ?? []).flatMap((child) => (child ? texts(child) : []))].filter(
      (each): each is NonNullable<Node['text']> => each !== undefined,
    );
  const filled = (node: Node, holding: string): string | null =>
    node.fill && texts(node).some((text) => text.words === holding)
      ? node.fill
      : ((node.children ?? []).map((child) => (child ? filled(child, holding) : null)).find(Boolean) ?? null);
  const wearing = placed(1, 2, { title: 'fathomless' });
  const worn = texts(plateNode(wearing, 1));
  assert.deepEqual(
    worn.map((text) => text.words),
    ['6', 'Mariner', 'FATHOMLESS'],
  );
  const ground = filled(plateNode(wearing, 1), 'FATHOMLESS');
  assert.ok(ground, 'the title stands on its band');
  assert.ok(
    contrast(worn[2]?.colour ?? '', ground) >= 4.5,
    `the title reads on its band: ${worn[2]?.colour} on ${ground}`,
  );
  const bare = placed(1, 2, { title: '' });
  assert.deepEqual(
    texts(plateNode(bare, 1)).map((text) => text.words),
    ['6', 'Mariner'],
    'none worn shows nothing',
  );
  assert.ok(plateBox(wearing, 1).height > plateBox(bare, 1).height, 'laid taller');
  assert.ok(plateBox(wearing, 1).width >= bandWidth('fathomless') + SIDE_LAID, 'laid wide enough for the whole band');
});

/** The square's room beside a plate's words, at scale 1. */
const SIDE_LAID = 6;

/** The contrast of two `#rrggbb` colours, as the web's guidelines reckon it. */
function contrast(a: string, b: string): number {
  const light = (hex: string) => {
    const [red, green, blue] = [1, 3, 5].map((from) => {
      const channel = Number.parseInt(hex.slice(from, from + 2), 16) / 255;
      return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * (red ?? 0) + 0.7152 * (green ?? 0) + 0.0722 * (blue ?? 0);
  };
  const [high, low] = [light(a), light(b)].sort((x, y) => y - x);
  return ((high ?? 0) + 0.05) / ((low ?? 0) + 0.05);
}
