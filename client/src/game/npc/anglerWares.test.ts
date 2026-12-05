import assert from 'node:assert/strict';
import { test } from 'node:test';
import angler from '../../../../content/fishing/angler.json' with { type: 'json' };
import keepers from '../../../../content/story/keepers.json' with { type: 'json' };
import { ASKS, type GearState } from '../../network/gearMessages.ts';
import { state } from '../../network/gearForTests.ts';
import { answerText } from '../../player/gear.ts';
import { fakeInterface } from '../../ui/uiForTests.ts';
import { FISH } from '../fishing/fishWords.ts';
import { ROD_SKINS } from '../fishing/rodSkins.ts';
import { Holds } from '../gearHold.ts';
import { sizesOf } from '../gearNodes.ts';
import type { MenuContext } from '../menuPage.ts';
import { ANGLER_WARES } from './anglerWares.ts';
import { LineTurns, answeredWith } from './npcLines.ts';
import { npcOpened, npcPage } from './npcScreen.ts';
import { purseOf, rowsOf } from './npcWares.ts';

// The keeper's lines are typed a frame at a time, and no frame comes here.
globalThis.requestAnimationFrame ??= () => 0;

const fishAt = (id: string) => FISH.findIndex((fish) => fish.id === id);
/** Gear holding two Copper Bream and a Storm Marlin, the Driftwood and the Gilded skins bought, the Gilded worn. */
const fished = (): GearState =>
  state({
    fish: FISH.map((fish) => (fish.id === 'copper_bream' ? 2 : fish.id === 'storm_marlin' ? 1 : 0)),
    fishBiggest: FISH.map((fish) => (fish.id === 'copper_bream' ? 44 : fish.id === 'storm_marlin' ? 488 : 0)),
    rodSkins: [1, 5],
    rodSkin: 5,
  });

test("the Angler's wares are priced in the player's fish counts, held ones held, and each asks by its place", () => {
  const rows = rowsOf('angler', fished());
  assert.deepEqual(
    rows.map((row) => row.heading),
    ['For a home', 'For the ship', 'Dyes', 'Emblem', 'Rod skins'],
  );
  const wares = rows.flatMap((row) => row.wares);
  assert.equal(wares.length, angler.wares.length, 'every ware once');
  const marlin = wares.find((ware) => ware.name === 'Mounted Storm Marlin');
  assert.deepEqual(marlin?.fish, [
    { fish: fishAt('storm_marlin'), count: 1, held: 1 },
    { fish: fishAt('pale_swordfish'), count: 1, held: 0 },
  ]);
  assert.equal(marlin?.short, true, 'no Pale Swordfish: short, red');
  const place = ANGLER_WARES.findIndex((ware) => ware.id === 'mounted-storm-marlin');
  assert.deepEqual(marlin?.ask, { kind: ASKS.buyFromAngler, column: place });
  for (const name of ['Driftwood', 'Gilded']) {
    const held = wares.find((ware) => ware.name === name);
    assert.deepEqual([held?.note, held?.ask, held?.fish], ['Held', null, undefined], `${name} held once`);
  }
  const whalebone = wares.find((ware) => ware.name === 'Whalebone');
  assert.deepEqual(whalebone?.picture, { kind: 'rod', skin: ROD_SKINS.findIndex((skin) => skin.id === 'whalebone') });
  assert.ok(whalebone?.ask, 'a skin not held is bought');
});

test("her purse is the player's fish, each kind held with its count, and no Aurem", () => {
  assert.deepEqual(
    purseOf('angler', fished()).map((coin) => [coin.glyph, coin.name, coin.amount, coin.fish]),
    [
      ['fish', 'Copper Bream', 2, fishAt('copper_bream')],
      ['fish', 'Storm Marlin', 1, fishAt('storm_marlin')],
    ],
  );
  assert.deepEqual(purseOf('angler', state({})), [], 'no fish, an empty purse');
});

test('too few fish is "Not enough fish." and she says her own line for it; a trade, her thanks', () => {
  assert.equal(answerText(204), 'Not enough fish.', 'gear::Refusal::FishShort, plus one');
  assert.equal(answeredWith({ from: 0, asked: 1 }, 1, 204), 'Short');
  const turns = new LineTurns(keepers.scenes);
  assert.equal(turns.next('angler', 'Short')?.say, keepers.scenes.anglerShort1[0]?.say);
  assert.equal(turns.next('angler', 'Thanks')?.say, keepers.scenes.anglerThanks1[0]?.say);
});

test("her page shows the player's fish in its purse, each price's fish on one line, and a fade where it runs on", () => {
  const [across, down] = [1280, 720];
  const { ui, step } = fakeInterface(across, down);
  const holds = new Holds(() => 0);
  const gear = fished();
  const context = (): MenuContext =>
    ({
      ui,
      gear,
      sizes: sizesOf(across, down, 1),
      room: { width: across, height: down - 120 },
      holds,
      ask: () => undefined,
      card: () => undefined,
      picture: () => null,
      forge: null,
    }) as unknown as MenuContext;
  npcOpened('angler');
  const frame = () =>
    step(() => {
      holds.frame(ui);
      const page = npcPage(context(), 'angler');
      holds.end();
      return page;
    });
  frame();
  frame();
  assert.deepEqual(
    ['npc-coin-0', 'npc-coin-1'].map((id) => ui.laid.find((laid) => laid.node.id === id)?.node.label),
    ['2 Copper Bream', '1 Storm Marlin'],
  );
  // The Angler's Mark takes four kinds of fish: their pictures stand on one line, each at the same height.
  const mark = ANGLER_WARES.findIndex((ware) => ware.id === 'anglers_mark');
  const tile = ui.boxOf(`npc-angler-${mark}`);
  assert.ok(tile, 'her emblem is laid');
  const fishKeys = new Set(angler.wares[mark]?.price.map(([id]) => `fish ${fishAt(String(id))} 16`));
  const pictures = ui.laid.filter(
    (laid) => fishKeys.has(laid.node.picture?.key ?? '') && laid.box.y > tile.y && laid.box.y < tile.y + 140,
  );
  assert.equal(pictures.length, 4, 'four fish under the tile');
  assert.equal(new Set(pictures.map((laid) => Math.round(laid.box.y))).size, 1, 'on one line');
  assert.ok(ui.boxOf('npc-rows-fade-foot'), 'her wares run past the screen: a fade at its foot says so');
});
