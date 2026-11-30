import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { CATALOGUE } from '../decor/catalogue.ts';
import { decorPrice } from '../decor/decorLaw.ts';
import { rowsOf } from './npcWares.ts';
import { answerText } from '../../player/gear.ts';
import { ASKS } from '../../network/gearMessages.ts';
import { readFromRoom } from '../../network/messages.ts';
import props from '../../../../content/forged/props.json' with { type: 'json' };
import type { PropTable } from '../../models/tables.ts';
import { state } from '../../network/gearForTests.ts';
import type { Node } from '../../ui/node.ts';
import { fakeInterface, nodesOf } from '../../ui/uiForTests.ts';
import { codeDwellings } from '../decor/dwellingLooks.ts';
import { piecePicture } from '../decor/piecePicture.ts';
import { furnitureSections } from '../compendium/furnitureTab.ts';
import { Holds } from '../gearHold.ts';
import { sizesOf } from '../gearNodes.ts';
import type { MenuContext } from '../menuPage.ts';
import { npcOpened, npcPage } from './npcScreen.ts';

// The keeper's greeting is spoken on the page's next frame.
globalThis.requestAnimationFrame ??= () => 0;

const written = async (name: string) =>
  new Uint8Array(
    await readFile(new URL(`../../../../target/protocol/${name}`, import.meta.url)).catch(() => {
      throw new Error(`run \`cargo test -p protocol\` first: it writes target/protocol/${name}`);
    }),
  );

test('the furniture held and the unique pieces found read back as the room wrote them, and the Cabinetmaker sells by them', async () => {
  // furniture_wire_tests.rs writes it: three beds and a chair held, the Squall Banner found, 1,000 Aurem.
  const gear = readFromRoom(await written('gear_furniture.bin'));
  if (gear?.kind !== 'gear') return assert.fail('gear');
  assert.deepEqual(gear.furniture, { bed: 3, chair: 1 });
  assert.deepEqual(gear.uniques, ['squall-banner']);
  const wares = rowsOf('cabinetmaker', gear).flatMap((row) => row.wares);
  assert.deepEqual(
    wares.map((ware) => ware.key).sort(),
    CATALOGUE.map((piece) => `furniture-${piece.id}`).sort(),
    'every ordinary piece once, and no unique one',
  );
  const bed = wares.find((ware) => ware.key === 'furniture-bed');
  assert.equal(bed?.note, 'Held ×3');
  assert.deepEqual(bed?.price, { amount: 68, currency: 'aurem' }, 'the gear crate’s furniture_price');
  assert.deepEqual(bed?.ask, { kind: ASKS.buyFurniture, item: CATALOGUE.findIndex((piece) => piece.id === 'bed') });
  const full = rowsOf('cabinetmaker', { ...gear, furniture: { bed: 99 } }).flatMap((row) => row.wares);
  const most = full.find((ware) => ware.key === 'furniture-bed');
  assert.equal(most?.ask, null, 'one held to the most is sold no more');
  assert.equal(most?.note, 'Most held');
  const short = rowsOf('cabinetmaker', { ...gear, aurem: 10 }).flatMap((row) => row.wares);
  assert.ok(short.find((ware) => ware.key === 'furniture-bed')?.short, 'short of Aurem, red');
});

test('the Cabinetmaker’s ask carries the number the protocol reads it by, and its refusal reads', async () => {
  // asks_written_tests.rs writes each ask's number by its name in the protocol.
  const asks = JSON.parse(new TextDecoder().decode(await written('asks.json'))) as Record<string, number>;
  assert.equal(ASKS.buyFurniture, asks.BUY_FURNITURE);
  assert.equal(answerText(186), 'You hold the most of that piece.', 'gear::Refusal::FurnitureFull, plus one');
});

test('every piece costs on the page what the Cabinetmaker charges in the room', async () => {
  // furniture_wire_tests.rs writes each price by gear::furniture::furniture_price.
  const charged = JSON.parse(new TextDecoder().decode(await written('furniture_prices.json'))) as Record<
    string,
    number
  >;
  assert.equal(Object.keys(charged).length, CATALOGUE.length);
  for (const piece of CATALOGUE) assert.equal(decorPrice(piece), charged[piece.id], piece.id);
});

test('the Cabinetmaker’s wares and the Compendium’s Furniture tab show each piece by the one picture of its own model', () => {
  codeDwellings(props as unknown as PropTable);
  const gear = state({ aurem: 5_000 });
  const { ui, step } = fakeInterface(1280, 720);
  const context = {
    ui,
    gear,
    sizes: sizesOf(1280, 720, 1),
    room: { width: 1280, height: 600 },
    holds: new Holds(() => 0),
    ask: () => undefined,
    card: () => undefined,
    picture: () => null,
    forge: null,
  } as unknown as MenuContext;
  npcOpened('cabinetmaker');
  let page: Node = {};
  step(() => (page = npcPage(context, 'cabinetmaker')));
  const shown = nodesOf(page).flatMap((node) =>
    node.picture?.key.startsWith('furniture piece ') ? [node.picture] : [],
  );
  const entries = furnitureSections({ gear }).flatMap((section) => section.entries);
  for (const piece of CATALOGUE.filter((each) => each.forged !== undefined)) {
    const picture = piecePicture(piece.id);
    assert.ok(picture, `${piece.id} is pictured`);
    assert.ok(shown.includes(picture), `${piece.id} on the Cabinetmaker's screen`);
    const icon = entries.find((entry) => entry.id === `compendium-furniture-${piece.id}`)?.icon(48);
    assert.equal(icon?.picture, picture, `${piece.id} the same in the Compendium`);
  }
});
