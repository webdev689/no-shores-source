import assert from 'node:assert/strict';
import { test } from 'node:test';
import { drawn } from '../menuForTests.ts';
import { tapsOn } from '../phoneRig.test.ts';

// The page's window and its store, which the placer and the hotbar use, are none under Node.
const listeners: ((event: Partial<KeyboardEvent>) => void)[] = [];
const stored = new Map<string, string>();
Object.assign(globalThis, {
  addEventListener: (_type: string, listen: (event: Partial<KeyboardEvent>) => void) => listeners.push(listen),
  removeEventListener: (_type: string, listen: (event: Partial<KeyboardEvent>) => void) =>
    listeners.splice(listeners.indexOf(listen), 1),
  dispatchEvent: () => true,
  localStorage: {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => stored.set(key, value),
  },
});
const { placingNow, placingStrip, letGo } = await import('../guild/decorPlacing.ts');
const { DwellingHere, standIn } = await import('./dwellingHere.ts');
const { propsHere } = await import('../guild/decorPlacing.ts');
const { DECORATE_IDS, decoratePage } = await import('./decoratePage.ts');
const { HOLDING_STRIP } = await import('../guild/decorPlacing.ts');
const { hotbar } = await import('./decorHotbar.ts');
const { CATALOGUE } = await import('./catalogue.ts');
const { wallsOf } = await import('./dwellingKeep.ts');
const { HOME } = await import('./dwellings.ts');

/** Presses a key as the page's window hears it, Shift held where asked. */
const press = (key: string, shiftKey = false) => {
  for (const listen of [...listeners]) listen({ key, shiftKey, preventDefault: () => undefined });
};

const VIEW = {
  kind: 'home' as const,
  key: 'west-3',
  owner: 'Ada',
  owned: true,
  mine: true,
  entry: 'private' as const,
  price: 12_000,
  pieces: [{ id: 'keptkept', piece: 'crate', x: 6, y: 4, z: 0, turn: 0, size: 1 }],
  purse: { aurem: 5_000, furniture: { bed: 1, chair: 3, crate: 1, table: 2 }, uniques: ['lightning-rod-lamp'] },
};

/** A home of Ada's the player stands in, what it says to its host, the walk's last course and what it tells. */
function standing(view: object = VIEW, buy = false, key = 'west-3') {
  const [said, courses, told, left]: [string[], unknown[][], string[], number[]] = [[], [], [], []];
  const into = {
    kind: 'home' as const,
    key,
    room: `home-${key}-0123456789abcdef`,
    name: 'your home',
    back: { sea: true as const },
    buy,
  };
  const here = new DwellingHere(into, {
    say: (words) => said.push(words),
    course: (blocks) => courses.push([...blocks]),
    tell: (words) => told.push(words),
    leave: () => left.push(1),
  });
  here.heard(JSON.stringify({ dwelling: view }));
  return { here, said, courses, told, left };
}

test("the host's word stands the home: its kept pieces solid in the walk, the draft begun from them", () => {
  const { here, courses } = standing();
  assert.equal(courses.length, 2, 'walled first, then with its pieces');
  assert.equal(courses.at(-1)?.length, wallsOf(HOME).length + 1, 'the crate stands as a block');
  assert.deepEqual(
    here.draft.pieces.map((placed) => placed.id),
    ['keptkept'],
  );
  assert.equal(here.mine, true);
});

test('come in to buy, the home is asked for once its host says no one owns it, and not again', () => {
  const { here, said } = standing({ ...VIEW, owned: false, mine: false, owner: null, pieces: [] }, true);
  assert.deepEqual(said, [JSON.stringify({ buy: true })]);
  here.heard(JSON.stringify({ dwelling: { ...VIEW, owned: false, mine: false, owner: null, pieces: [] } }));
  assert.equal(said.length, 1);
  here.heard(JSON.stringify({ said: 'This home costs 12,000 Aurem.' }));
  assert.equal(here.said, 'This home costs 12,000 Aurem.');
});

test("the placer's keys turn, lift, size, nudge and grid a held piece's ghost, and Place puts it in the draft", () => {
  const { here, said } = standing();
  here.hold('chair');
  assert.equal(placingStrip(), HOLDING_STRIP, 'every way to hold it is shown');
  const feet = [3.1, 3.05] as const;
  here.props(undefined, feet, Math.PI / 2);
  assert.deepEqual([here.ghost?.x, here.ghost?.y, here.ghost?.turn], [4.75, 3, 0], 'on the grid ahead, east');
  press(']');
  press('}', true);
  press('PageUp');
  press('PageDown', true);
  press('=');
  press('\\');
  press('p');
  here.props(undefined, feet, Math.PI / 2);
  const ghost = here.ghost;
  assert.deepEqual([ghost?.turn, ghost?.z, ghost?.size], [16, 0.04, 1.1], 'turned 15 and 1, lifted 5 and lowered 1 cm');
  const ahead = 3.1 + Math.hypot(0.825, 0.75) * 0.55 + 1 + 0.05;
  assert.ok(Math.abs((ghost?.x ?? 0) - Math.round(ahead * 100) / 100) < 0.011, 'off the grid, nudged forward');
  assert.equal(here.refusal, null);
  assert.equal(here.use(...feet)?.words, 'Place Chair');
  here.place();
  assert.equal(here.draft.pieces.length, 2);
  assert.equal(placingNow()?.piece, 'chair', 'held again for another');
  letGo();
  here.confirm();
  const sent = JSON.parse(said.at(-1) ?? '{}') as { decor: { put?: { piece: string; size: number } }[] };
  assert.deepEqual(
    sent.decor.map((change) => change.put?.piece),
    ['chair'],
  );
  assert.equal(sent.decor[0]?.put?.size, 1.1);
});

test('a held piece is placed while one is left and refused once none is; a unique one found, as often as liked', () => {
  const { here } = standing();
  here.hold('bed');
  here.props(undefined, [2.5, 2], Math.PI);
  here.place();
  here.props(undefined, [5.5, 2], Math.PI);
  assert.equal(here.use(5.5, 2)?.words, 'You hold none of it.');
  here.place();
  letGo();
  assert.equal(here.draft.pieces.filter((placed) => placed.piece === 'bed').length, 1, 'the one bed held');
  here.hold('lightning-rod-lamp');
  for (const x of [2.5, 4.5, 6.5]) {
    here.props(undefined, [x, 2], Math.PI);
    here.place();
  }
  letGo();
  assert.equal(here.draft.pieces.filter((placed) => placed.piece === 'lightning-rod-lamp').length, 3);
  here.hold('squall-banner');
  here.props(undefined, [2.5, 4], Math.PI);
  assert.equal(here.use(2.5, 4)?.words, 'You hold none of it.', 'a unique piece not found');
  letGo();
});

test('E at the door leaves, facing a piece moves it, and anywhere else opens Decorate; a visitor only leaves', () => {
  const { here, left } = standing();
  here.use(4, 0.6)?.run();
  assert.equal(left.length, 1, 'Leave by the door');
  const faced = here.use(6, 2.9, Math.PI);
  assert.equal(faced?.words, 'Move Crate');
  faced?.run();
  assert.equal(placingNow()?.moving, 'keptkept');
  press('Backspace');
  assert.equal(placingNow(), null);
  assert.equal(here.draft.piece('keptkept'), undefined, 'taken down in the draft');
  here.draft.discard();
  here.pickUp('keptkept');
  press('Home');
  assert.equal(here.draft.pieces.length, 2, 'copied where it stands');
  assert.notEqual(placingNow()?.moving, 'keptkept', 'and the copy held');
  letGo();
  assert.equal(here.use(2, 4)?.words, 'Decorate');
  const visit = standing({ ...VIEW, mine: false });
  assert.equal(visit.here.use(2, 4), null);
  assert.equal(visit.here.use(4, 0.6)?.words, 'Leave');
});

test('the Decorate page: only the pieces held and found, chosen held, Confirm sending the draft', async () => {
  const { here, said } = standing();
  // The game finds the dwelling by the player on foot it draws there.
  const foot = { outpost: null };
  standIn(foot, here);
  assert.equal(propsHere(foot, [], [3, 3], 0)[0]?.module, 'dwelling-home', 'its room drawn first');
  const page = drawn((context) => decoratePage(context));
  page.frame();
  const shown = page.shows();
  for (const words of ['Bed ×1', 'Chair ×3', 'Table ×2', 'Lightning Rod Lamp · unique'])
    assert.ok(shown.includes(words), `${words} is offered`);
  const held = new Set(['bed', 'chair', 'crate', 'table']);
  for (const piece of CATALOGUE.filter((each) => !held.has(each.id)))
    assert.ok(!shown.includes(`${piece.name} ×`), `${piece.name} is not held`);
  assert.ok(!shown.includes('Squall Banner'), 'nor a unique piece not found');
  assert.ok(shown.includes('No changes yet.'));
  page.click(DECORATE_IDS.piece('table'));
  assert.equal(placingNow()?.piece, 'table', 'chosen, it is held before the player');
  assert.equal(hotbar()[0], 'table', 'and first on the hotbar');
  page.click(DECORATE_IDS.piece('chair'));
  assert.deepEqual(hotbar().slice(0, 2), ['chair', 'table'], 'the last chosen first');
  press('2');
  assert.equal(placingNow()?.piece, 'table', "the hotbar's second key holds its second piece");
  letGo();
  here.draft.drop('keptkept');
  page.frame();
  assert.ok(page.shows().includes('Confirm to keep your changes.'), page.shows());
  page.click(DECORATE_IDS.confirm);
  assert.deepEqual(JSON.parse(said.at(-1) ?? '{}'), { decor: [{ drop: 'keptkept' }] });
  page.click(DECORATE_IDS.entry('guild'));
  assert.deepEqual(JSON.parse(said.at(-1) ?? '{}'), { entry: 'guild' });
  here.heard(JSON.stringify({ dwelling: { ...VIEW, pieces: [] } }));
  page.frame();
  page.click(DECORATE_IDS.sell);
  assert.ok(page.shows().includes('Press again to sell for 10,200 Aurem'), page.shows());
  page.click(DECORATE_IDS.sell);
  assert.deepEqual(JSON.parse(said.at(-1) ?? '{}'), { sell: true });
});

test("upstairs in a house of Underbough's, a held piece stands on the floor the player stands on, and only that storey's pieces are faced", () => {
  const crate = { piece: 'crate', x: 6, y: 4, turn: 0, size: 1 };
  const pieces = [
    { ...crate, id: 'keptkept', z: 0 },
    { ...crate, id: 'overover', z: 2.95 },
  ];
  const { here } = standing({ ...VIEW, key: 'villa-1', pieces }, false, 'villa-1');
  here.hold('chair');
  here.props(undefined, [3.1, 3.05], Math.PI / 2, 2.95);
  assert.deepEqual([here.ghost?.z, here.refusal], [2.95, null], 'on the upper floor');
  here.props(undefined, [3.1, 3.05], Math.PI / 2, 0);
  assert.equal(here.ghost?.z, 0, 'on the ground');
  letGo();
  here.use(6, 2.9, Math.PI, 2.95)?.run();
  assert.deepEqual(
    [placingNow()?.moving, placingNow()?.holding?.lift],
    ['overover', 0],
    'the one upstairs, on its floor',
  );
  letGo();
  here.use(6, 2.9, Math.PI, 0)?.run();
  assert.equal(placingNow()?.moving, 'keptkept', 'the one downstairs');
  letGo();
  // Lifted from the ground through its ceiling, or lowered from upstairs through its floor, it is not placed.
  here.hold('chair');
  const lifted = (lift: number) => Object.assign(placingNow()?.holding ?? {}, { lift });
  lifted(2.8);
  here.props(undefined, [3.1, 3.05], Math.PI / 2, 0);
  assert.deepEqual([here.ghost?.z, here.refusal], [2.8, 'It would go through the ceiling.'], 'from the ground');
  lifted(-0.5);
  here.props(undefined, [3.1, 3.05], Math.PI / 2, 2.95);
  assert.deepEqual([here.ghost?.z, here.refusal], [2.45, 'It would go through the floor.'], 'from upstairs');
  letGo();
  const [doorX, doorY] = here.dwelling.door;
  assert.equal(here.use(doorX, doorY + 0.7, Math.PI, 2.95)?.words, 'Decorate', 'upstairs over the door, no way out');
  assert.equal(here.use(doorX, doorY + 0.7, Math.PI, 0)?.words, 'Leave', 'at the door, downstairs');
});

test('a hung piece is first held as high as it fits under the ceiling of the storey the player stands in, 1.6 m at most', () => {
  const { here } = standing({ ...VIEW, key: 'villa-1', pieces: [] }, false, 'villa-1');
  for (const [z, ceiling] of [
    [0, 2.7],
    [2.95, 2.5],
  ] as const)
    for (const piece of CATALOGUE.filter((each) => each.hangs && each.size[2] <= ceiling)) {
      here.props(undefined, [3.1, 3.05], Math.PI / 2, z);
      here.hold(piece.id);
      here.props(undefined, [3.1, 3.05], Math.PI / 2, z);
      assert.notEqual(here.refusal, 'It would go through the ceiling.', `${piece.id} from ${z} m`);
      assert.ok((placingNow()?.holding?.lift ?? 0) <= 1.6, piece.id);
      letGo();
    }
});

test("the host's word of the home as it stands keeps the player's unconfirmed draft on it", () => {
  const { here, said } = standing();
  here.hold('chair');
  here.props(undefined, [3.1, 3.05], Math.PI / 2);
  here.place();
  letGo();
  here.draft.drop('keptkept');
  const foot = { outpost: null };
  standIn(foot, here);
  propsHere(foot, [], [3, 3], 0);
  const page = drawn((context) => decoratePage(context));
  page.frame();
  page.click(DECORATE_IDS.entry('guild'));
  assert.deepEqual(JSON.parse(said.at(-1) ?? '{}'), { entry: 'guild' });
  here.heard(JSON.stringify({ done: 'entry' }));
  here.heard(JSON.stringify({ dwelling: { ...VIEW, entry: 'guild' } }));
  const kept = (changes: readonly object[]) => changes.map((change) => Object.keys(change)[0]);
  assert.deepEqual(kept(here.draft.changes()), ['put', 'drop'], 'the chair put and the crate taken down still wait');
  here.confirm();
  const chair = here.draft.pieces.find((placed) => placed.piece === 'chair');
  here.hold('table');
  here.props(undefined, [3.1, 3.05], Math.PI / 2);
  here.place();
  letGo();
  here.heard(JSON.stringify({ done: 'decor' }));
  here.heard(JSON.stringify({ dwelling: { ...VIEW, pieces: [chair] } }));
  assert.deepEqual(
    here.draft.changes().map((change) => ('put' in change ? change.put.piece : change.drop)),
    ['table'],
    'once kept, only the table put while Confirm waited is still a change',
  );
});

test('a piece moved in the draft that the home no longer holds is gone, never put again as a new one', () => {
  const { here } = standing();
  here.pickUp('keptkept');
  here.props(undefined, [3.1, 3.05], Math.PI / 2);
  here.place();
  assert.notEqual(here.draft.piece('keptkept')?.x, 6, 'moved');
  here.heard(JSON.stringify({ dwelling: { ...VIEW, pieces: [] } }));
  assert.equal(here.draft.piece('keptkept'), undefined, 'gone with the home');
  assert.deepEqual(here.draft.changes(), []);
});

test("a rejoin's word of the home ends an ask its answer was lost with, so Confirm can be pressed again", () => {
  const { here, said } = standing();
  here.draft.drop('keptkept');
  here.confirm();
  assert.equal(here.asking, true);
  // The socket dropped: the answer went to the old one, and the rejoined room says only how the home stands.
  here.heard(JSON.stringify({ dwelling: VIEW }));
  assert.equal(here.asking, false, 'the ask is over');
  here.confirm();
  assert.equal(said.length, 2, 'and the draft may be confirmed again');
});

test("on a phone a tap on the door leaves, one on a piece moves it, and one on the held piece's ghost places it", () => {
  const { here } = standing();
  const [doorX, doorY] = HOME.door;
  const leave = here.use(4, 0.6);
  assert.deepEqual([leave?.words, leave?.at], ['Leave', [doorX, doorY]]);
  assert.ok(tapsOn(leave ?? null, [doorX, doorY], [4, 0.6]).thing);
  const move = here.use(6, 2.9, Math.PI);
  assert.deepEqual([move?.words, move?.at], ['Move Crate', [6, 4]]);
  assert.deepEqual(tapsOn(move ?? null, [6, 4], [3, 2.9]), { thing: true, own: false });
  assert.equal(here.use(2, 4)?.at, undefined, "Decorate is the room's, used by its prompt alone");
  here.hold('chair');
  here.props(undefined, [2.5, 2], Math.PI);
  const place = here.use(2.5, 2);
  assert.deepEqual([place?.words, place?.at], ['Place Chair', [here.ghost?.x, here.ghost?.y]]);
  letGo();
});
