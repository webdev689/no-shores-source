import { builtFile } from '../../../server/builtForTests.ts';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import traits from '../../../content/gear/traits.json' with { type: 'json' };
import { item, state } from '../network/gearForTests.ts';
import { HORSE, KINDS, traitOf } from '../player/gear.ts';
import { glyphDrawn } from '../ui/glyphs.ts';
import type { Child, Node, Span } from '../ui/node.ts';
import { QuadList } from '../ui/quads.ts';
import { type Face, widthOf } from '../ui/text.ts';
import { layout } from '../ui/layout.ts';
import { hitAt } from '../ui/hit.ts';
import { Interface } from '../ui/ui.ts';
import { startCombatRules } from '../rules/combatRules.ts';
import { setItemRules } from './itemStats.ts';
import type { UiRenderer } from '../ui/uiRenderer.ts';
import { traitNode } from './gearCard.ts';
import { cardOf, craftOf, intrinsicOf } from './gearCards.ts';
import { Holds } from './gearHold.ts';
import { INK, sizesOf } from './gearNodes.ts';
import { itemPage } from './itemPage.ts';
import { nodeAimed } from './itemNodes.ts';
import type { MenuContext } from './menuPage.ts';

const reefwall = item({ named: 'the_reefwall', kind: KINDS.indexOf('sword_and_shield'), rarity: 4, attack: 200 });

test("every weapon names its kind's Craft, an Atheric its own in its place, and only an Atheric module an intrinsic", () => {
  assert.equal(craftOf(reefwall)?.name, 'Coral Guard');
  assert.match(craftOf(reefwall)?.words ?? '', /15 Grace/);
  const shielded = KINDS.indexOf('sword_and_shield');
  assert.equal(
    craftOf(item({ named: 'seawall', kind: shielded, rarity: 3 }))?.name,
    'Rebuke',
    "a Legendary's, its kind's",
  );
  assert.equal(craftOf(item({ kind: shielded, rarity: 0 }))?.name, 'Rebuke', 'a rolled Normal piece');
  const crafts = KINDS.map((_name, kind) => craftOf(item({ kind }))?.name).filter((name) => name !== undefined);
  assert.equal(new Set(crafts).size, 18, `thirteen Melee loadouts and five Ranged: ${crafts.join(', ')}`);
  assert.equal(craftOf(item({ kind: KINDS.indexOf('head') })), null, 'armour has none');
  assert.match(craftOf(item({ kind: KINDS.indexOf('warhammer') }))?.words ?? '', /^Each blow in a row on the same foe/);
  assert.equal(intrinsicOf(reefwall), null, "a weapon's is its Craft");
  assert.equal(intrinsicOf(item({ named: 'krakens_roar', kind: 24, rarity: 4 }))?.name, 'From the Deep', "a module's");
});

const block = glyphDrawn({ rows: ['##', '##'], advance: 600 });
const face: Face = { glyph: () => block };
const renderer = {
  face,
  quads: new QuadList(),
  tileTexels: () => null,
  glyphTexels: () => null,
  picture: () => undefined,
  measure: (words: string, size: number) => widthOf(face, words, size),
} as unknown as UiRenderer;

const context = {
  ui: new Interface(renderer),
  gear: state({}),
  ask: () => {},
  picture: () => null,
  figure: null,
  room: { width: 1180, height: 520 },
  sizes: sizesOf(1280, 720, 1),
  holds: new Holds(() => 0),
  card: () => {},
  inspect: () => {},
  details: () => {},
  atVault: false,
} as unknown as MenuContext;

/** Every text a tree shows, in order, with its colour. */
function textsOf(node: Child): { words: string; colour: string | undefined }[] {
  if (!node) return [];
  const own = node.text
    ? [
        {
          words:
            typeof node.text.words === 'string' ? node.text.words : node.text.words.map((span) => span.words).join(''),
          colour: node.text.colour,
        },
      ]
    : [];
  return [...own, ...(node.children ?? []).flatMap(textsOf)];
}

const own = (chosen: number) => ({
  ...reefwall,
  columns: [{ kind: 4, traits: ['riptide'], xp: 0, aurem: 1000, fragments: 0, essence: 1, resource: 0 }],
  bought: chosen === 0 ? 1 : 0,
  chosen: [chosen],
});

const pageTexts = (shown: ReturnType<typeof own>) => textsOf(itemPage(context, shown, () => {}).page as Node);

test("an Atheric's page shows both its perks at the head of its perks, its own node's even before it is chosen", () => {
  const texts = pageTexts(own(255));
  const place = (said: string | RegExp) =>
    texts.findIndex((text) => (typeof said === 'string' ? text.words === said : said.test(text.words)));
  assert.ok(place('PERKS') >= 0, 'its heading');
  assert.ok(place('PERKS') < place('Coral Guard') && place('Coral Guard') < place('Riptide'), 'its Craft first');
  assert.ok(place(/^CRAFT: ALWAYS ON$/) > place('Coral Guard'), 'marked always on');
  assert.equal(texts[place('Riptide')]?.colour, INK.faint, 'dim until it is chosen');
  const chosen = pageTexts(own(0));
  assert.equal(chosen.find((text) => text.words === 'Riptide')?.colour, INK.brassLit, 'lit once chosen');
  assert.equal(chosen.filter((text) => text.words === 'Riptide').length, 1, 'its own node is no perk listed twice');
  assert.equal(chosen.filter((text) => text.words === 'PERKS').length, 1, 'one heading over all of them');
});

test("a weapon's card names its Craft first", () => {
  assert.equal(cardOf(own(255)).traits[0]?.name, 'Coral Guard');
  const harpooner = cardOf(item({ named: 'harpooner', kind: KINDS.indexOf('crossbow'), rarity: 3 }));
  assert.deepEqual(
    harpooner.traits.map((trait) => [trait.name, trait.note]),
    [['Heavy Bolt', 'Craft: always on']],
    "a Legendary's: its kind's Craft, then only what it gives now",
  );
  const page = textsOf(itemPage(context, item({ kind: KINDS.indexOf('flail') }), () => {}).page as Node);
  assert.ok(
    page.some((text) => text.words === 'Breakthrough'),
    'a rolled Normal flail shows its Craft',
  );
});

test('a perk that gives and takes sets its cost apart, in the colour of a loss', () => {
  const texts = textsOf(
    traitNode(
      {
        name: 'Hair Trigger',
        words: '',
        kind: 1,
        gives: 'Reloads 25% faster.',
        takes: 'An aimed shot strikes 10% softer.',
      },
      1,
    ),
  );
  assert.deepEqual(
    texts.map((text) => text.words),
    ['Hair Trigger', 'Reloads 25% faster.', 'An aimed shot strikes 10% softer.'],
  );
  assert.equal(texts[2]?.colour, INK.loss);
});

test("a card's perk is its glyph and its short line, its cost apart in red: never its name or its whole words", () => {
  const texts = textsOf(traitNode({ ...traitOf('hair_trigger'), kind: 1 }, 1, true));
  assert.deepEqual(
    texts.map((text) => [text.words, text.colour]),
    [
      ['Reload 25% faster', INK.word],
      ['Aimed shot −10%', INK.loss],
    ],
  );
  const own = textsOf(
    traitNode({ ...traitOf('ebb'), kind: 4, note: 'Its own node: not yet chosen', off: true }, 1, true),
  );
  assert.deepEqual(
    own.map((text) => [text.words, text.colour]),
    [['Parry: +30 Grace', INK.faint]],
    'no note, dim while it waits',
  );
});

test('two presses of one name on an item’s page, as two like modules to infuse, each have their own id', () => {
  const kept = item({ id: 1, kind: 25, level: 2, at: 0 });
  const twins = [item({ id: 5, kind: 25, level: 5, at: 0 }), item({ id: 6, kind: 25, level: 5, at: 0 })];
  const { presses } = itemPage({ ...context, gear: state({ items: [kept, ...twins] }) }, kept, () => {});
  const ids = presses.map((press) => press.id);
  assert.equal(ids.filter((id) => id?.startsWith('press-Hold to infuse')).length, 2);
  assert.equal(new Set(ids).size, ids.length, ids.join(', '));
});

test("a horse's page names no level, as its card does not: a horse has no stats", () => {
  const horse = item({ id: 7, kind: HORSE, name: 1 });
  assert.ok(!cardOf(horse).rows.some(([label]) => label === 'Level'), 'its card');
  const texts = textsOf(itemPage(context, horse, () => {}).page as Node);
  assert.ok(!texts.some((text) => /^Level /.test(text.words)), 'its page');
});

/** Each card the page offers, by the press it stands beside, built. */
function cardsOf(shown: Parameters<typeof itemPage>[1], gear = state({})): Map<string, Node> {
  const cards = new Map<string, Node>();
  itemPage({ ...context, gear, card: (id, content) => cards.set(id, content()) }, shown, () => {});
  return cards;
}
const column = (kind: number, traits: readonly string[], unlocks: number, aurem = 800) => ({
  kind,
  traits,
  xp: unlocks,
  aurem,
  fragments: 2,
  essence: 0,
  resource: 0,
});

test("a locked node's card says once, in its own words, that it fills as it grows; a module's too", () => {
  const hull = item({ id: 3, kind: 25, rarity: 2, level: 2, columns: [column(0, [], 9_000)] });
  const words = textsOf(cardsOf(hull).get('node-0-0')).map((text) => text.words);
  assert.equal(words.filter((said) => /fills/.test(said)).length, 1, words.join(' | '));
  assert.ok(!words.some((said) => /ring/.test(said)), 'a node is a square, never a ring');
});

test('a node not affordable says what is short, and one beside another chosen says what it replaces', () => {
  const sword = item({
    id: 4,
    kind: 2,
    rarity: 3,
    xp: 20_000,
    columns: [column(1, ['light_grip', 'heavy_head'], 10_000)],
    bought: 1,
    chosen: [0],
  });
  const poor = textsOf(cardsOf(sword, state({ aurem: 100, stocks: [9, 0, 0, 0, 0] })).get('node-0-1'));
  const short = poor.find((text) => /^Not enough/.test(text.words));
  assert.ok(short, poor.map((text) => text.words).join(' | '));
  assert.equal(short.colour, INK.loss);
  assert.ok(
    poor.some((text) => text.words === 'Replaces Light Grip'),
    'choosing it sets Light Grip aside',
  );
  const richCard = cardsOf(sword, state({ aurem: 900, stocks: [9, 0, 0, 0, 0] })).get('node-0-1');
  const hint = textsOf(richCard).map((text) => text.words);
  assert.ok(hint.includes('Hold') && hint.includes('Buy'), 'its hint, in a word');
  const spans = (node: Child): Span[] =>
    node
      ? [
          ...(node.text && typeof node.text.words !== 'string' ? node.text.words : []),
          ...(node.children ?? []).flatMap(spans),
        ]
      : [];
  assert.ok(
    spans(richCard).some((span) => span.words === '900' && span.colour === INK.gain),
    'what is had, enough',
  );
});

test('the node the keys moved to is the one tried, over the one under a pointer left resting', () => {
  const node = { label: '', words: '', bought: false, chosen: false, unlocked: true, cost: '', ask: null };
  const columns = [{ nodes: [node, node] }, { nodes: [node] }];
  const ui = (hovered: string, focused: string, keyFocused: boolean) =>
    ({
      hovered: (id: string) => id === hovered,
      focused: (id: string) => id === focused,
      keyFocused,
    }) as unknown as Interface;
  assert.deepEqual(nodeAimed(ui('node-0-1', 'node-1-0', true), columns), { column: 1, node: 0 });
  assert.deepEqual(nodeAimed(ui('node-0-1', 'node-1-0', false), columns), { column: 0, node: 1 }, 'a click’s focus');
  assert.equal(nodeAimed(ui('', '', false), columns), null);
});

test('every trait that moves Grace shows its own words on a card, short and whole, and none speaks of stamina or poise', () => {
  const graced = traits.traits.filter((each) => /grace/i.test(JSON.stringify(each)));
  assert.ok(graced.length >= 20, `the Grace traits: ${graced.length}`);
  for (const each of traits.traits) {
    const trait = traitOf(each.id);
    const shown = [
      ...textsOf(traitNode({ ...trait, kind: 1 }, 1, true)),
      ...textsOf(traitNode({ ...trait, kind: 1 }, 1)),
    ].map((text) => text.words);
    assert.ok(!shown.some((words) => /stamina|poise/i.test(words)), `${each.id}: ${shown.join(' | ')}`);
    if (!graced.includes(each)) continue;
    assert.ok(shown.includes(trait.short), `${each.id} shows "${trait.short}": ${shown.join(' | ')}`);
    assert.ok(shown.includes(trait.gives), `${each.id} shows "${trait.gives}": ${shown.join(' | ')}`);
  }
});

test("an Atheric module's intrinsic heads its perks on its page and card, marked always on", () => {
  const roar = item({ named: 'krakens_roar', kind: 24, rarity: 4 });
  assert.deepEqual(
    [cardOf(roar).traits[0]?.name, cardOf(roar).traits[0]?.note],
    ['From the Deep', 'Intrinsic: always on'],
  );
  const texts = textsOf(itemPage(context, roar, () => {}).page as Node).map((text) => text.words);
  const place = (words: string) => texts.indexOf(words);
  assert.ok(place('From the Deep') > place('PERKS') && place('PERKS') >= 0, texts.join(' | '));
  assert.ok(place('INTRINSIC: ALWAYS ON') > place('From the Deep'), 'marked always on');
});

test('hovering a node that brings a stat row of its own moves no node: the stats keep the room their most rows take', () => {
  const wasm = builtFile(new URL('../../../target/wasm32-unknown-unknown/release/room_wasm.wasm', import.meta.url));
  setItemRules(startCombatRules(new WebAssembly.Module(readFileSync(wasm))));
  // Heavy Head chosen mends nothing on a hit; Light Grip, hovered, would: its row comes and goes with the pointer.
  const sword = item({
    id: 4,
    kind: 2,
    rarity: 3,
    level: 20,
    attack: 200,
    xp: 20_000,
    columns: [column(1, ['heavy_head', 'light_grip'], 10_000)],
    bought: 1,
    chosen: [0],
  });
  const ui = new Interface(renderer);
  const hover = (id: string | null) => ((ui as unknown as { hover: string | null }).hover = id);
  const boxOf = (hovered: string | null, size: { readonly width: number; readonly height: number }) => {
    hover(hovered);
    const { page } = itemPage({ ...context, ui }, sword, () => {});
    const laid = layout(page as Node, { x: 0, y: 0, ...size }, { face });
    return laid.find((each) => each.node.id === 'node-0-1')?.box;
  };
  for (const size of [
    { width: 1280, height: 800 },
    { width: 1600, height: 900 },
    { width: 1920, height: 1080 },
  ]) {
    const still = boxOf(null, size);
    assert.ok(still, 'the node is laid');
    assert.deepEqual(boxOf('node-0-1', size), still, `hovered, it stays under the pointer at ${size.width}`);
  }
  hover(null);
  setItemRules(null);
});

test("a weapon's Craft heads its perks, its glyph twice a perk's and its words whole, a rule between it and the rest", () => {
  const sword = item({
    id: 4,
    kind: 2,
    rarity: 3,
    xp: 20_000,
    columns: [column(1, ['light_grip', 'heavy_head'], 10_000)],
    bought: 1,
    chosen: [0],
  });
  // Every node of the page in order, so what heads what reads as it is laid.
  const flat = (node: Child): Node[] => (node ? [node, ...(node.children ?? []).flatMap(flat)] : []);
  const nodes = flat(itemPage(context, sword, () => {}).page as Node);
  const said = (node: Node) =>
    node.text
      ? typeof node.text.words === 'string'
        ? node.text.words
        : node.text.words.map((span) => span.words).join('')
      : '';
  const place = (words: string) => nodes.findIndex((node) => said(node) === words);
  const agile = traits.traits.find((each) => each.id === 'agile');
  assert.ok(agile);
  assert.ok(
    place('PERKS') < place('Agile') && place('Agile') < place('CRAFT: ALWAYS ON'),
    'its name, then where it stands',
  );
  assert.ok(place(agile.words) > place('Agile'), 'its words whole');
  const glyphs = nodes.filter((node) => node.picture?.key?.startsWith('node 4 '));
  assert.equal(glyphs[0]?.width, 48, "the Craft's glyph, twice a perk's 24");
  const ruled = nodes.findIndex(
    (node, index) => index > place(agile.words) && node.height === 1 && node.fill === 'rgba(163,152,128,0.26)',
  );
  assert.ok(ruled > place(agile.words) && ruled < place('Light Grip'), 'a rule, then the rolled perks');
  const perk = nodes.filter((node) => node.picture?.key?.startsWith('node 1 '));
  assert.ok(perk.length > 0 && perk.every((node) => node.width === 24), "a rolled perk's glyph stays 24");
  const roar = flat(itemPage(context, item({ named: 'krakens_roar', kind: 24, rarity: 4 }), () => {}).page as Node);
  assert.ok(
    roar.filter((node) => node.picture?.key?.startsWith('node 4 ')).every((node) => node.width === 24),
    "a module's intrinsic as a perk",
  );
});

test("the perks' fade at the foot of their list lets the pointer through to the words under it", () => {
  const ui = new Interface(renderer);
  const { page } = itemPage({ ...context, ui }, reefwall, () => {});
  const laid = layout(page as Node, { x: 0, y: 0, width: 1280, height: 720 }, { face });
  const fade = laid.find((each) => each.node.picture?.key === 'item words fade');
  assert.ok(fade, 'the fade is laid');
  const hit = hitAt(laid, fade.box.x + fade.box.width / 2, fade.box.y + fade.box.height / 2);
  assert.notEqual(hit?.node, fade.node, 'a tipped word under it opens its tip');
});
