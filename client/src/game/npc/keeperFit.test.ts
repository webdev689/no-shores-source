// A keeper's page and the phone's tabs hold their words whole: the Art's bar's words at a house's leader within the
// column, every keeper's name on a phone, and the phone's strip of tabs ending on a whole tab, each measured against
// the longest words it shows.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import arts from '../../../../content/arts/arts.json' with { type: 'json' };
import type { GearState } from '../../network/gearMessages.ts';
import { standing } from '../../network/gearForTests.ts';
import { PHONE } from '../../player/phone.ts';
import type { Laid, Node } from '../../ui/node.ts';
import { widthOf } from '../../ui/text.ts';
import type { Interface } from '../../ui/ui.ts';
import { fakeInterface } from '../../ui/uiForTests.ts';
import { Holds } from '../gearHold.ts';
import { sizesOf } from '../gearNodes.ts';
import { STRIP_ROOM, tabsNode, topNode } from '../gearShell.ts';
import { GEAR } from '../journalShots.ts';
import { KEEPER_KINDS, type KeeperKind, keeperOf } from '../keepers.ts';
import type { MenuContext } from '../menuPage.ts';
import { QUESTS } from '../quests/questBook.ts';
import { nameOf } from './npcLines.ts';
import { npcOpened, npcPage } from './npcScreen.ts';

// The keeper's thanks are typed a frame at a time, and no frame comes here.
globalThis.requestAnimationFrame ??= () => 0;

/** As a phone of `across` by `down` (or none), the flags the game's frame sets. */
function asPhone(phone: boolean, across: number, down: number): void {
  [PHONE.on, PHONE.width, PHONE.height, PHONE.upright] = [phone, across, down, down >= across];
}

/** A keeper's page over `gear`, laid a few frames in a view `across` by `down`. */
function pageOf(kind: KeeperKind, gear: GearState, [across, down]: readonly [number, number]): Interface {
  const { ui, step } = fakeInterface(across, down);
  const holds = new Holds(() => 0);
  const context = (): MenuContext =>
    ({
      ui,
      gear,
      sizes: sizesOf(across, down, 1),
      room: { width: across - 64, height: down - 140 },
      holds,
      ask: () => undefined,
      card: () => undefined,
      picture: () => null,
      forge: null,
    }) as unknown as MenuContext;
  npcOpened(kind);
  for (let frame = 0; frame < 4; frame++)
    step(() => {
      holds.frame(ui);
      const page = npcPage(context(), kind);
      holds.end();
      return page;
    });
  return ui;
}

/** Where `words` are laid whole: shown on one line within their box and within what clips them. */
function whole(ui: Interface, laid: Laid, words: string): boolean {
  const need = widthOf(ui.renderer.face, words, laid.node.text?.size ?? 1);
  const right = laid.clip ? laid.clip.x + laid.clip.width : Infinity;
  return need <= laid.box.width + 0.5 && laid.box.x + need <= right + 0.5;
}

/** The laid words that read `words`. */
const laidWords = (ui: Interface, words: string): Laid | undefined =>
  ui.laid.find((each) => {
    const said = each.node.text?.words;
    return (typeof said === 'string' ? said : said?.map((span) => span.words).join('')) === words;
  });

test("a house's leader's Art bar keeps its longest words within the column, an offered quest beside it", () => {
  asPhone(false, 1280, 720);
  // The bar's longest words: a point short of the largest step's end.
  const levels = arts.levels.xp.slice(0, -1);
  const bar = Math.max(...levels);
  const level = levels.indexOf(bar) + 1;
  const said = `${(bar - 1).toLocaleString('en')} of ${bar.toLocaleString('en')} to level ${level + 1}`;
  const quest = QUESTS.findIndex((each) => each.id === 'lamplighters-quest') + 1;
  const gear: GearState = {
    ...GEAR,
    standing: standing({ pledge: 2, artLevels: [level, level, level], artXp: [bar - 1, bar - 1, bar - 1] }),
    quest: { quest, task: 0, counts: [], done: [1, 0, 0, 0], choices: [0, 0, 0], at: null, offered: 2 },
  };
  for (const view of [
    [1280, 720],
    [1024, 640],
    [1920, 1080],
  ] as const) {
    const ui = pageOf('lamplighters', gear, view);
    const laid = laidWords(ui, said);
    assert.ok(laid, `${view.join(' by ')}: "${said}" shown`);
    assert.ok(whole(ui, laid, said), `${view.join(' by ')}: "${said}" cut at ${JSON.stringify(laid.box)}`);
  }
});

test("on a phone either way up every keeper's own name stands whole under their figure", () => {
  for (const view of [
    [390, 844],
    [844, 390],
  ] as const) {
    asPhone(true, view[0], view[1]);
    for (const kind of KEEPER_KINDS) {
      const keeper = keeperOf(kind);
      const name = nameOf(keeper?.speaker ?? '').toUpperCase();
      // A name that is the keeper's title stands once, on the window's top line.
      if (name === '' || name === keeper?.title.toUpperCase()) continue;
      const ui = pageOf(kind, GEAR, view);
      const laid = laidWords(ui, name);
      assert.ok(laid, `${kind} at ${view.join(' by ')}: ${name} shown`);
      assert.ok(whole(ui, laid, name), `${kind} at ${view.join(' by ')}: ${name} cut at ${JSON.stringify(laid.box)}`);
    }
  }
  asPhone(false, 1280, 720);
});

test("a phone's strip of tabs ends on a whole tab beside the BETA mark, so no tab's name is cut", () => {
  for (const [across, down] of [
    [844, 390],
    [740, 360],
    [390, 844],
  ] as const) {
    asPhone(true, across, down);
    const { ui, step } = fakeInterface(across, down);
    const top = (): Node => ({
      width: across,
      children: [
        topNode(
          tabsNode(ui, 'journal', across, { width: across, height: down }),
          { width: 44, height: 44 },
          across,
          true,
        ),
      ],
    });
    for (let frame = 0; frame < 3; frame++) step(top);
    const strip = ui.boxOf('gear-tabs');
    const room = ui.boxOf(STRIP_ROOM);
    assert.ok(strip && room, 'the strip laid');
    const shown = ui.laid.filter((each) => each.node.id?.startsWith('tab-') && each.box.x < strip.x + strip.width);
    assert.ok(shown.length > 0, `${across}: some tab shown`);
    for (const tab of shown)
      assert.ok(tab.box.x + tab.box.width <= strip.x + strip.width + 0.5, `${across}: ${tab.node.id} cut by the strip`);
    assert.ok(strip.width <= room.width + 0.5, `${across}: the strip within its room`);
  }
  asPhone(false, 1280, 720);
});
