import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { AccountLink, GuildFace, Roster } from '../../network/accounts.ts';
import type { UiEvent } from '../../ui/ui.ts';
import { fakeInterface, phoneMisfits, wordsOf } from '../../ui/uiForTests.ts';
import { Holds } from '../gearHold.ts';
import { sizesOf } from '../gearNodes.ts';
import { partId } from './bannerEditor.ts';
import { edgeId } from './guildHome.ts';
import { GuildPage, guildPage } from './guildPage.ts';

Object.assign(globalThis, { dispatchEvent: () => true });
const settle = () => new Promise((done) => setTimeout(done, 0));

const GUILD: GuildFace = {
  name: 'Salt Kings',
  tag: 'SALT',
  motto: 'No tithe, no master.',
  description: 'We sail from Overlook and run the Elite each week.',
  banner: {},
  rank: 0,
  members: 3,
  level: 2,
  xp: 20_000,
  levelXp: 15_000,
  nextXp: 40_000,
  week: 2_916,
  weekEnds: Date.UTC(2026, 10, 24, 9),
};
const ROSTER = {
  me: null,
  privacy: 'Friends Only',
  company: null,
  invites: [],
  nearby: [],
  guests: 0,
  friends: [],
  asking: [],
  asked: [],
  guild: null,
  guildInvites: [{ name: 'Tequila Mockingbirds', tag: 'TQMB', from: 'belghast' }],
  blocked: [],
} as unknown as Roster;

/** The Guild tab on a phone `width` by `height`, in the menu's body as a phone lays it (a column that scrolls), its
 *  presses a thumb's at least. */
async function phoneGuild(width: number, height: number, guild: GuildFace | null) {
  const link = {
    guild: async () => ({ guild }),
    roster: async () => ({ ...ROSTER, guild: guild && { ...ROSTER, members: [], invited: [] } }),
    outposts: async () => 'Not in a guild.',
    social: async () => null,
  } as unknown as AccountLink;
  const page = new GuildPage({ link, now: () => Date.UTC(2026, 10, 21, 9) });
  const { ui } = fakeInterface(width, height);
  ui.thumbs = 44;
  const holds = new Holds(() => 0);
  // The menu's body on a phone: the view less its 8 px inset, its head, banner and foot, and its padding.
  const room = { width: width - 16 - 40, height: height < 480 ? height - 160 : height - 330 };
  const frame = (events: UiEvent[] = []) => {
    ui.frame({ width, height, scale: 1 }, events, 1 / 60);
    holds.frame(ui);
    const body = guildPage({ ui, room, sizes: sizesOf(width, height, 1), holds, card: () => undefined }, page);
    holds.end();
    ui.draw({
      id: 'body',
      width: 'grow',
      height: 'grow',
      scroll: true,
      direction: 'column',
      padding: 20,
      children: [body],
    });
  };
  await settle();
  frame();
  frame();
  const tap = (id: string) => {
    let box = ui.boxOf(id);
    assert.ok(box, `${id} is laid`);
    // Its list scrolled to it first, as a finger would.
    let list = ui.laid.find((each) => each.node.id === id)?.parent ?? null;
    while (list && !list.node.scroll) list = list.parent;
    ui.scrollBy(list?.node.id ?? 'body', box.y - (list?.box.y ?? 0) - 40);
    frame();
    box = ui.boxOf(id);
    assert.ok(box);
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
    frame([
      { kind: 'pointer', x, y },
      { kind: 'down', x, y, button: 0 },
      { kind: 'up', x, y, button: 0 },
    ]);
    frame();
  };
  return { ui, tap, misfits: () => phoneMisfits(ui.laid, width, height) };
}

for (const [width, height] of [
  [390, 844],
  [844, 390],
] as const)
  test(`on a ${width} by ${height} phone the Guild's home, details, banner editor and founding stand in the view`, async () => {
    const home = await phoneGuild(width, height, GUILD);
    const found = home.misfits().map((misfit) => `home: ${misfit}`);
    for (const edge of ['details', 'banner'] as const) {
      const { ui, tap, misfits } = await phoneGuild(width, height, GUILD);
      tap(edgeId(edge));
      assert.ok(ui.boxOf(edge === 'banner' ? partId('staff') : 'guild-field-motto'), `${edge} is shown`);
      found.push(...misfits().map((misfit) => `${edge}: ${misfit}`));
    }
    const founding = await phoneGuild(width, height, null);
    found.push(...founding.misfits().map((misfit) => `found: ${misfit}`));
    assert.deepEqual(found, []);
  });

test("on the PC an invite's Join and Decline stand beside it, on its line", async () => {
  const roster = await phoneGuild(1280, 720, null);
  const [join, decline] = [roster.ui.boxOf('guild-join-TQMB'), roster.ui.boxOf('guild-decline-TQMB')];
  const said = roster.ui.laid.find((each) => wordsOf([each])[0]?.startsWith('[TQMB]'))?.box;
  assert.ok(join && decline && said);
  assert.equal(join.y, decline.y);
  assert.ok(join.y < said.y + said.height, "Join on the invite's own line");
});
