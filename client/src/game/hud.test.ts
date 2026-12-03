import assert from 'node:assert/strict';
import { test } from 'node:test';
import { glyphDrawn } from '../ui/glyphs.ts';
import { layout } from '../ui/layout.ts';
import type { Laid, Node } from '../ui/node.ts';
import { QuadList } from '../ui/quads.ts';
import { type Face, widthOf } from '../ui/text.ts';
import { Interface, type UiEvent } from '../ui/ui.ts';
import { wordsOf } from '../ui/uiForTests.ts';
import { BINDS } from '../player/input.ts';
import type { FightVessel } from '../rules/fightRules.ts';
import { shipAbilities } from '../ships/shipAbilities.ts';
import type { Box } from '../ui/quads.ts';
import type { UiRenderer } from '../ui/uiRenderer.ts';
import { type OnFoot, type StripHint, footStrip, stripOf, withMapAndChat } from './hints.ts';
import { Hud } from './hud.ts';
import { PAPER } from './dungeonMap/mapPaper.ts';
import { setGearScreenOpen } from './gearScreen.ts';
import { placeNode } from './hudPieces.ts';
import { forwardOf, poseOf } from '../overworld/overworldCamera.ts';
import { onPhone } from '../player/fingersForTests.ts';
import { PHONE } from '../player/phone.ts';
import { topButtonsOf } from '../player/phoneLayout.ts';

const block = glyphDrawn({ rows: ['##', '##'], advance: 600 });
const face: Face = { glyph: () => block };
const VIEW = { width: 1280, height: 720, scale: 1 };

/** A renderer that lays quads and measures words, with an atlas that never has room: enough to lay and hit. */
function renderer(): UiRenderer {
  return {
    face,
    quads: new QuadList(),
    tileTexels: () => null,
    glyphTexels: () => null,
    picture: () => undefined,
    text: () => undefined,
    measure: (words: string, size: number) => widthOf(face, words, size),
  } as unknown as UiRenderer;
}

/** A frame of `hud` over a view `width` by `height`; answers the nodes laid. */
function laidAt(ui: Interface, hud: Hud, width: number, height: number): Laid[] {
  ui.frame({ width, height, scale: 1 }, [], 1 / 60, true);
  const root: Node = hud.node(ui);
  ui.draw(root);
  return layout(root, { x: 0, y: 0, width, height }, { face });
}

/** A frame of `hud` hearing `events`; answers the nodes laid. */
function frame(ui: Interface, hud: Hud, events: UiEvent[] = [], free = true): Laid[] {
  ui.frame(VIEW, events, 1 / 60, free);
  const root: Node = hud.node(ui);
  ui.draw(root);
  return layout(root, { x: 0, y: 0, width: VIEW.width, height: VIEW.height }, { face });
}

const boxOf = (laid: Laid[], id: string) => laid.find((each) => each.node.id === id)?.box;
const meets = (one: Box, two: Box) =>
  one.x < two.x + two.width && two.x < one.x + one.width && one.y < two.y + two.height && two.y < one.y + one.height;
const words = (laid: Laid[]) =>
  laid.flatMap((each) =>
    each.node.text ? [each.lines.map((line) => line.map((span) => span.words).join('')).join(' ')] : [],
  );

/** A click in the middle of `id` as last laid. */
function clickOn(ui: Interface, hud: Hud, laid: Laid[], id: string): Laid[] {
  const box = boxOf(laid, id);
  assert.ok(box, `${id} is laid`);
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  frame(ui, hud, [{ kind: 'pointer', x, y }]);
  return frame(ui, hud, [
    { kind: 'down', x, y, button: 0 },
    { kind: 'up', x, y, button: 0 },
  ]);
}

test("death's rules give way to its word in a phone's view, and stand at their length in a wide one", () => {
  const [ui, hud] = [new Interface(renderer()), new Hud()];
  hud.veil(null);
  hud.reach({ kind: 'dead', secondsDead: 1, canRespawn: false, respawnIn: 3, fell: true, told: true });
  const narrow = laidAt(ui, hud, 390, 844);
  const row = ['death-rule-left', 'death-rule-right'].map((id) => boxOf(narrow, id));
  const word = narrow.find((each) => each.node.text && words([each]).includes('FALLEN'))?.box;
  for (const box of [...row, word]) {
    assert.ok(box, 'laid');
    assert.ok(box.x >= 0 && box.x + box.width <= 390, `${box.x}..${box.x + box.width} in 390`);
  }
  const wide = laidAt(ui, hud, 1280, 720);
  assert.equal(boxOf(wide, 'death-rule-left')?.width, 256, 'a fifth of the view');
});

test('the warning counts down, death offers Respawn only once it may, and the vignette lets clicks reach the world', () => {
  const [ui, hud] = [new Interface(renderer()), new Hud()];
  hud.veil(null);
  hud.reach({ kind: 'warned', secondsLeft: 4.2 });
  let laid = frame(ui, hud, [{ kind: 'pointer', x: 5, y: 700 }]);
  assert.ok(words(laid).includes('RETURN TO THE AREA') && words(laid).includes('5'));
  assert.equal(ui.takes(5, 700), false, 'the darkened edge is not the interface’s');
  let risen = 0;
  hud.onRespawn(() => (risen += 1));
  // A fall plays out before death is told; then the words say how.
  hud.reach({ kind: 'dead', secondsDead: 1, canRespawn: false, respawnIn: 3, fell: true, told: false });
  assert.ok(!words(frame(ui, hud)).includes('FALLEN'));
  // Told, the seconds before Respawn may be pressed are counted.
  hud.reach({ kind: 'dead', secondsDead: 1, canRespawn: false, respawnIn: 3, fell: true, told: true });
  laid = frame(ui, hud);
  assert.ok(words(laid).includes('FALLEN') && words(laid).includes('You fell. Respawn in 3 s'));
  hud.reach({ kind: 'dead', secondsDead: 1, canRespawn: false, respawnIn: 3, fell: false, told: true });
  laid = frame(ui, hud);
  assert.ok(words(laid).includes('LOST') && words(laid).includes('You strayed too far. Respawn in 3 s'));
  assert.ok(words(laid).includes('Respawn') && !words(laid).includes('Respawn…'), 'no dots while it waits');
  laid = clickOn(ui, hud, laid, 'hud:respawn');
  assert.equal(risen, 0);
  hud.reach({ kind: 'dead', secondsDead: 5, canRespawn: true, respawnIn: 0, fell: false, told: true });
  laid = frame(ui, hud);
  clickOn(ui, hud, laid, 'hud:respawn');
  assert.equal(risen, 1);
  // Where the place stands them again itself, no Respawn waits greyed: the words say when.
  hud.reach({ kind: 'dead', secondsDead: 50, canRespawn: false, respawnIn: 0, fell: true, told: true, waits: true });
  laid = frame(ui, hud);
  assert.ok(!words(laid).includes('Respawn'));
  assert.ok(words(laid).includes('You fell. You stand again when the encounter ends.'));
});

test('a fall in the fight names what struck it, and Respawn fills as the wait runs out, then is pressed', () => {
  const [ui, hud] = [new Interface(renderer()), new Hud()];
  hud.veil(null);
  let risen = 0;
  hud.onRespawn(() => (risen += 1));
  const fallen = { offered: true, canRespawn: false, waited: 0.5, line: 'Respawn in 2 s', cause: 'Slain by Ada' };
  hud.reach({ kind: 'inside' }, fallen);
  let laid = frame(ui, hud);
  assert.ok(['FALLEN', 'Slain by Ada', 'Respawn in 2 s', 'Respawn'].every((each) => words(laid).includes(each)));
  const press = laid.find((each) => each.node.id === 'hud:respawn');
  assert.ok(press?.node.disabled && press.node.draw, 'greyed, its face filling');
  clickOn(ui, hud, laid, 'hud:respawn');
  assert.equal(risen, 0);
  hud.reach({ kind: 'inside' }, { ...fallen, canRespawn: true, waited: 1, line: 'You fell.', cause: null });
  laid = frame(ui, hud);
  assert.ok(!words(laid).includes('Slain by Ada'), 'nothing where the page cannot tell');
  assert.equal(laid.find((each) => each.node.id === 'hud:respawn')?.node.draw, undefined, 'full: the primary face');
  clickOn(ui, hud, laid, 'hud:respawn');
  assert.equal(risen, 1);
  // An ally reviving: no Respawn at all, the line saying who.
  hud.reach({ kind: 'inside' }, { offered: false, canRespawn: false, line: 'Cal is reviving you  40%' });
  laid = frame(ui, hud);
  assert.ok(!words(laid).includes('Respawn') && words(laid).includes('Cal is reviving you  40%'));
});

test('a mark is pressed by its ring, its name and note under it; a held one points and hides its note', () => {
  const [ui, hud] = [new Interface(renderer()), new Hud()];
  hud.veil(null);
  const chosen: string[] = [];
  hud.onMark((id) => chosen.push(id));
  const mark = {
    kind: 'port',
    x: 300,
    y: 300,
    sizePx: 28,
    note: '900 m',
    chosen: false,
    named: true,
    locked: false,
  } as const;
  hud.marks([
    { ...mark, id: 'a', name: 'Saltmere', arrowDegrees: null },
    { ...mark, id: 'b', name: 'Far', x: 600, arrowDegrees: 90 },
  ]);
  const laid = frame(ui, hud);
  assert.deepEqual(boxOf(laid, 'mark:a'), { x: 286, y: 286, width: 28, height: 28 });
  assert.ok(words(laid).includes('Port · 900 m'));
  assert.equal(words(laid).filter((each) => each.includes('900 m')).length, 1, 'the held mark shows no note');
  const arrow = laid.find((each) => each.node.picture?.turn === 90);
  assert.deepEqual(arrow?.box, { x: 617, y: 294, width: 12, height: 12 }, 'on its ring’s right, pointing right');
  clickOn(ui, hud, laid, 'mark:a');
  assert.deepEqual(chosen, ['a']);
});

test('the veil stands over all and takes the pointer until it is lifted', () => {
  const [ui, hud] = [new Interface(renderer()), new Hud()];
  frame(ui, hud, [{ kind: 'pointer', x: 640, y: 360 }]);
  assert.equal(ui.takes(640, 360), true, 'the HUD starts veiled');
  hud.veil(null);
  frame(ui, hud);
  frame(ui, hud);
  assert.equal(ui.takes(640, 360), false);
});

test('a trip’s veil is the loading screen: the logo, LOADING and its words; failed, its words alone', () => {
  const [ui, hud] = [new Interface(renderer()), new Hud()];
  hud.veil('Landing at The Saltgrass Downs');
  let laid = frame(ui, hud);
  const logo = laid.some((each) => each.node.picture?.key === 'logo');
  assert.ok(logo, 'the logo');
  assert.ok(words(laid).includes('LOADING'));
  assert.ok(words(laid).includes('LANDING AT THE SALTGRASS DOWNS'));
  hud.veil('Landing at The Saltgrass Downs failed: the room is full. Press Enter to try again.', false);
  laid = frame(ui, hud);
  assert.ok(!words(laid).includes('LOADING'), 'nothing loads while the trip waits on the player');
  assert.ok(words(laid).some((each) => each.startsWith('LANDING AT THE SALTGRASS DOWNS FAILED')));
});

test('a trip’s veil is said to a screen reader as it comes up, once, and again for a later trip in the same words', () => {
  const said: string[] = [];
  const page = globalThis as { document?: unknown };
  const before = page.document;
  page.document = { ariaNotify: (words: string) => said.push(words) };
  try {
    const hud = new Hud();
    hud.veil(null);
    hud.veil('Returning to your ship');
    hud.veil('Returning to your ship');
    hud.veil(null);
    hud.veil('Returning to your ship');
    assert.deepEqual(said, ['Returning to your ship', 'Returning to your ship']);
  } finally {
    page.document = before;
  }
});

test('the leave held stands where the use prompt does, ringed as far as held, naming the place; let go, it drains', () => {
  const [ui, hud] = [new Interface(renderer()), new Hud()];
  hud.veil(null);
  hud.place('Overlook', 'Social space');
  hud.usePrompt.show('Talk to the Quartermaster');
  assert.ok(words(frame(ui, hud)).includes('Talk to the Quartermaster'));
  hud.leaving.frame(true, true, null, 0.5);
  let said = words(frame(ui, hud));
  assert.ok(said.includes('Return to ship') && said.includes('Leave Overlook'), said.join(', '));
  assert.ok(!said.includes('Talk to the Quartermaster'), 'the use prompt stands aside');
  hud.leaving.frame(false, true, null, 1);
  said = words(frame(ui, hud));
  assert.ok(said.includes('Talk to the Quartermaster') && !said.includes('Return to ship'), 'drained, it goes');
  hud.leaving.frame(true, true, 'Not while fallen.', 0.1);
  assert.ok(words(frame(ui, hud)).includes('Not while fallen.'));
});

test('on foot beside the fight’s display the place’s name stands at the right, and gives way to a boss’s bar', () => {
  const [ui, hud] = [new Interface(renderer()), new Hud()];
  hud.veil(null);
  hud.place('Overlook', 'Social space');
  let besides = { fight: false, bossed: false, speaking: false, map: false };
  hud.onBesides(() => besides);
  const nameBox = () => frame(ui, hud).find((each) => each.node.text?.words === 'Overlook')?.box;
  assert.equal(nameBox()?.x, 28);
  besides = { ...besides, fight: true };
  const right = nameBox();
  assert.equal((right?.x ?? 0) + (right?.width ?? 0), VIEW.width - 28);
  besides = { ...besides, bossed: true };
  assert.equal(nameBox(), undefined);
});

/** The words in the key strip's panel, its head first, as laid. */
function stripWords(laid: Laid[]): string[] {
  const inStrip = (each: Laid): boolean => each.node.id === 'hud:hints' || (!!each.parent && inStrip(each.parent));
  return words(laid.filter(inStrip));
}

test('the key strip is a panel at the bottom right, the moment named over its rows, gone while someone speaks', () => {
  const [ui, hud] = [new Interface(renderer()), new Hud()];
  hud.veil(null);
  hud.strip(stripOf('dead'));
  frame(ui, hud);
  const box = hud.hintsBox(ui);
  assert.ok(box);
  assert.deepEqual([box.x + box.width, box.y + box.height], [VIEW.width - 28, VIEW.height - 22]);
  assert.ok(box.width < 300 && box.height < 120, `compact: ${JSON.stringify(box)}`);
  assert.deepEqual(stripWords(frame(ui, hud)), ['FALLEN', 'Enter', 'K', 'Respawn', 'All controls']);
  hud.onBesides(() => ({ fight: false, bossed: false, speaking: true, map: false }));
  frame(ui, hud);
  assert.equal(hud.hintsBox(ui), null);
});

/** On foot at rest, the mouse free, Shadow worn. */
const REST: OnFoot = {
  worn: 3,
  drawn: false,
  ranged: false,
  aiming: false,
  daggers: false,
  mounted: false,
  mode: 'ground',
  free: true,
};

test('the key strip stands clear of the prompt in the middle where a narrow view would bring them together', () => {
  const [ui, hud] = [new Interface(renderer()), new Hud()];
  hud.veil(null);
  hud.strip(withMapAndChat(footStrip(REST)));
  hud.usePrompt.show('Talk to the Quartermaster');
  for (const [width, height] of [
    [1280, 720],
    [480, 800],
    [390, 844],
  ] as const) {
    laidAt(ui, hud, width, height);
    const laid = laidAt(ui, hud, width, height);
    const [strip, prompt] = [boxOf(laid, 'hud:hints'), boxOf(laid, 'hud:prompt')];
    assert.ok(strip && prompt, `${width}: both shown`);
    const apart =
      strip.x >= prompt.x + prompt.width || strip.y + strip.height <= prompt.y || prompt.y + prompt.height <= strip.y;
    assert.ok(apart, `${width}: ${JSON.stringify([strip, prompt])}`);
    if (width === 1280) assert.equal(strip.y + strip.height, height - 22, 'a wide view keeps its corner');
  }
});

test('the key strip fits under the tracker and the feed of gains: its head goes first, then rows, never All controls', () => {
  const quest = { name: 'The Opening', task: 'Meet the houses', steps: [{ text: 'Hear the three houses' }] };
  const strip = withMapAndChat(footStrip(REST));
  for (const [width, height, tracked] of [
    [1280, 720, false],
    [1280, 720, true],
    [800, 600, false],
    [800, 600, true],
    [1366, 650, false],
    [844, 390, true],
  ] as const) {
    const [ui, hud] = [new Interface(renderer()), new Hud()];
    hud.veil(null);
    hud.strip(strip);
    hud.tasks.show(tracked ? quest : null);
    laidAt(ui, hud, width, height);
    const laid = laidAt(ui, hud, width, height);
    const box = boxOf(laid, 'hud:hints');
    assert.ok(box, `${width} by ${height}: shown`);
    const said = stripWords(laid);
    assert.equal(said.at(-1), 'All controls', `${width} by ${height}: the way to the rest kept`);
    const tracker = boxOf(laid, 'hud:tracker');
    const feedFoot = height - Math.round(height * 0.3);
    if (width === 1280 && height === 720) assert.equal(said[0], 'ON FOOT', 'room for all of it at 720 lines');
    if (height >= 600) assert.ok(box.y >= feedFoot + 8, `${width} by ${height}: under the feed's foot`);
    if (tracker && tracker.x + tracker.width > box.x && height >= 600)
      assert.ok(box.y >= tracker.y + tracker.height + 8, `${width} by ${height}: under the tracker`);
  }
});

test('the key strip stands over the offers and the Arts and weapons where they would meet', () => {
  const [ui, hud] = [new Interface(renderer()), new Hud()];
  hud.veil(null);
  hud.strip(footStrip(REST));
  hud.passageOffer('Enter the Burned Mill  E');
  hud.wheelOffer('Take the helm');
  for (const [width, height] of [
    [1280, 720],
    [480, 800],
  ] as const) {
    laidAt(ui, hud, width, height);
    const laid = laidAt(ui, hud, width, height);
    const strip = boxOf(laid, 'hud:hints');
    assert.ok(strip);
    for (const id of ['hud:wheel', 'hud:passage']) {
      const offer = boxOf(laid, id);
      assert.ok(offer, id);
      const apart = strip.x >= offer.x + offer.width || strip.y + strip.height <= offer.y;
      assert.ok(apart, `${width}: ${id} ${JSON.stringify([strip, offer])}`);
    }
  }
});

test('the key strip as shown holds eight entries at most, the key to every control last', () => {
  const [ui, hud] = [new Interface(renderer()), new Hud()];
  hud.veil(null);
  const rest = REST;
  const away = withMapAndChat(footStrip(rest));
  const drawn = withMapAndChat(footStrip({ ...rest, worn: 1, drawn: true }));
  const melee = footStrip({ ...rest, drawn: true });
  const boarded: StripHint[] = [['use', 'Back to your ship · 30 s'], ...melee.hints];
  for (const strip of [away, drawn, { ...melee, hints: boarded }]) {
    assert.ok(strip.hints.length > 8, 'more than the strip holds');
    hud.strip(strip);
    const said = stripWords(frame(ui, hud));
    // The head, then the keys' column (eight rows of caps), then the words' column.
    const rows = said.slice(said.length - 8);
    assert.equal(said[0], strip.title.toUpperCase());
    assert.equal(rows.at(-1), 'All controls');
    assert.equal(rows[strip.hints[0]?.[0] === 'use' ? 1 : 0], 'Look round', 'the click to look round kept');
  }
  hud.strip(away);
  const said = stripWords(frame(ui, hud));
  assert.ok(said.includes('Hold to aim daggers'), 'the Arts kept');
  assert.ok(!said.includes('Hold to leave'), 'the leave’s key gave way');
  BINDS.device = 'pad';
  try {
    assert.ok(stripWords(frame(ui, hud)).includes('Leave'), 'the pad has no way to the click or the map');
  } finally {
    BINDS.device = 'keys';
  }
});

test('the leave’s cap in the strip is ringed as far as it is held', () => {
  const [ui, hud] = [new Interface(renderer()), new Hud()];
  hud.veil(null);
  hud.strip(footStrip({ ...REST, worn: 0 }));
  /** How many device pixels of the strip are drawn in the ring's lit brass, `#f3cf86`. */
  const lit = () => {
    const laid = frame(ui, hud).filter((each) => each.node.id === 'hud:hints' || each.parent);
    let area = 0;
    const counting = {
      ...renderer(),
      quads: {
        add: (box: Box, colour: readonly number[]) => {
          const [red = 0, green = 0, blue = 0] = colour.map((channel) => Math.round(channel * 255));
          if (red === 0xf3 && green === 0xcf && blue === 0x86) area += box.width * box.height;
        },
      },
    } as unknown as UiRenderer;
    const strip = laid.find((each) => each.node.id === 'hud:hints');
    const inStrip = (each: Laid): boolean => each === strip || (!!each.parent && inStrip(each.parent));
    for (const each of laid.filter(inStrip)) each.node.draw?.(counting, each.box, 1, each.box, 1);
    return area;
  };
  const brass = (share: number) => {
    hud.leaving.frame(false, false, null, 1);
    if (share > 0) hud.leaving.frame(true, true, null, share * 1.5);
    return lit();
  };
  // Not held, only the head's diamond is lit brass; the ring is faint all round.
  const [none, part, more] = [brass(0), brass(0.25), brass(0.75)];
  assert.ok(part > none && more > part, `traced as far as held: ${[none, part, more].join(' < ')}`);
  BINDS.device = 'pad';
  try {
    const [padNone, padMore] = [brass(0), brass(0.75)];
    assert.ok(padMore > padNone, "the pad's View held is ringed too");
  } finally {
    BINDS.device = 'keys';
  }
});

test('a strip whose last row is not the key to every control draws it as any other, with no rule over it', () => {
  const [ui, hud] = [new Interface(renderer()), new Hud()];
  hud.veil(null);
  hud.strip({ title: '', hints: [['use', 'Back to your ship']] });
  const laid = frame(ui, hud);
  const said = laid.find((each) => each.node.text?.words === 'Back to your ship');
  assert.equal(said?.node.text?.colour, '#f2efe6', "in the strip's ink, not the faint of All controls");
});

test('the sheet of every control is offered only while the key strip shows', () => {
  const [ui, hud] = [new Interface(renderer()), new Hud()];
  hud.veil(null);
  hud.strip({ title: '', hints: [['controls', 'All controls']] });
  frame(ui, hud);
  assert.ok(hud.keysOffered);
  hud.onBesides(() => ({ fight: false, bossed: false, speaking: true, map: false }));
  frame(ui, hud);
  assert.equal(hud.hintsBox(ui), null, 'speech hides the strip');
  assert.ok(!hud.keysOffered);
});

test('Manage’s panel lists each part, and its way back runs Manage', () => {
  const [ui, hud] = [new Interface(renderer()), new Hud()];
  hud.veil(null);
  let managed = 0;
  hud.onManage(() => (managed += 1));
  hud.shipPanel({
    title: 'The Sloop',
    parts: [
      { heading: 'Build', rows: [['Hull', '100']] },
      { heading: 'Crew', rows: [] },
    ],
  });
  const laid = frame(ui, hud);
  for (const said of ['The Sloop', 'BUILD', 'Hull', '100', 'CREW']) assert.ok(words(laid).includes(said), said);
  clickOn(ui, hud, laid, 'ship:back');
  assert.equal(managed, 1);
});

test('a mark growing as the ship nears it reuses its picture across a few pixels, so the atlas never fills', () => {
  const [ui, hud] = [new Interface(renderer()), new Hud()];
  hud.veil(null);
  const mark = {
    id: 'a',
    kind: 'port',
    name: 'Saltmere',
    x: 300,
    y: 300,
    note: '',
    chosen: false,
    named: false,
  } as const;
  const keyAt = (sizePx: number) => {
    hud.marks([{ ...mark, sizePx, arrowDegrees: null, locked: false }]);
    return frame(ui, hud).find((each) => each.node.id === 'mark:a')?.node.picture?.key;
  };
  assert.equal(keyAt(21), keyAt(23));
  assert.notEqual(keyAt(23), keyAt(40));
});

test('the notices stand at the top right, 28 px in and 64 down, newest last, sliding in from the right', () => {
  const [ui, hud] = [new Interface(renderer()), new Hud()];
  hud.veil(null);
  hud.notices(['The Tithe Brig surrenders!', 'No guns bear there.']);
  frame(ui, hud);
  const rows = () => frame(ui, hud).filter((each) => each.node.id?.startsWith('notice:'));
  const [first, last] = rows();
  assert.ok(first && last);
  const slid = first.node.offset?.[0] ?? 0;
  assert.ok(slid > first.box.width, 'just come, it stands off past the right edge');
  assert.equal(first.box.x + first.box.width - slid, VIEW.width - 28, 'come in, its right edge stands 28 px in');
  assert.equal(first.box.y, 64);
  assert.ok(last.box.y > first.box.y, 'the newest under the older');
  assert.equal(first.node.opacity, 0, 'a notice just come has yet to slide in');
  hud.notices([]);
  assert.deepEqual(rows(), []);
});

test('in a sea fight the place gives way and the status line stands in the top right corner', () => {
  const [ui, hud] = [new Interface(renderer()), new Hud()];
  hud.veil(null);
  hud.place('At sea', 'The Pale Expanse');
  hud.note('Under way');
  const named = (laid: Laid[], said: string) => laid.find((each) => each.node.text?.words === said);
  let laid = frame(ui, hud);
  assert.ok(named(laid, 'At sea'));
  hud.seaFight({ ship: null, card: null, tally: null, warn: null });
  laid = frame(ui, hud);
  assert.equal(named(laid, 'At sea'), undefined);
  const status = named(laid, 'Under way')?.parent?.box;
  assert.ok(status);
  assert.equal(status.x + status.width, VIEW.width - 28);
  assert.equal(status.y, 22);
});

test('while the held map is up the place’s kind stands as written', () => {
  const [ui, hud] = [new Interface(renderer()), new Hud()];
  hud.veil(null);
  hud.place('At the helm', 'Saltmere Reach');
  let besides = { fight: false, bossed: false, speaking: false, map: false };
  hud.onBesides(() => besides);
  assert.ok(words(frame(ui, hud)).includes('SALTMERE REACH'));
  besides = { ...besides, map: true };
  assert.ok(words(frame(ui, hud)).includes('Saltmere Reach'));
});

test('a hostile ship’s mark wears its rank’s colour, its faction’s emblem and a Miniboss’s mark over its ring', () => {
  const [ui, hud] = [new Interface(renderer()), new Hud()];
  hud.veil(null);
  const look = {
    emblem: 'data:image/svg+xml,%3Csvg%2F%3E',
    colour: '#ff0000',
    badge: 'data:image/svg+xml,%3Csvg%2F%3E',
  };
  hud.marks([
    {
      id: 'hostile',
      kind: 'hostile',
      name: 'Tithe Brig',
      x: 300,
      y: 300,
      sizePx: 28,
      note: '900 m',
      chosen: false,
      named: true,
      arrowDegrees: null,
      locked: false,
      hostile: look,
    },
  ]);
  const laid = frame(ui, hud);
  const ring = laid.find((each) => each.node.id === 'mark:hostile');
  assert.match(ring?.node.picture?.key ?? '', /#ff0000/);
  const emblem = laid.find((each) => each.node.picture?.key.startsWith('mark emblem'));
  assert.equal(emblem?.box.width, 17, '62% of its ring');
  const badge = laid.find((each) => each.node.picture?.key.startsWith('mark badge'));
  assert.ok(badge && badge.box.y < 286, 'over the ring');
});

test("at a phone's width the place's name gives way to a public event's banner, but not to the next event's line", () => {
  const view = { width: 500, height: 900, big: false, doubled: false, fight: true, bossed: false };
  const rest = { plates: false, seaFight: false, speaking: false, map: false };
  assert.equal(placeNode({ ...view, ...rest, banner: 'running' }, 'Saltgrass Downs', 'Wilds'), null);
  assert.ok(placeNode({ ...view, ...rest, banner: 'next' }, 'Saltgrass Downs', 'Wilds'));
  assert.ok(placeNode({ ...view, ...rest, width: 800, banner: 'heroic' }, 'Saltgrass Downs', 'Wilds'));
});

test('under 1024 px the tracker gives way to a running event’s banner, but not to the next event’s line', () => {
  const narrow = { width: 900, height: 600, scale: 1 };
  const shown = (banner: 'running' | 'next') => {
    const [ui, hud] = [new Interface(renderer()), new Hud()];
    hud.onBesides(() => ({ fight: false, bossed: false, speaking: false, map: false, banner }));
    hud.tasks.show(
      { name: 'The Fissure', task: 'Saltgrass Downs', steps: [{ text: 'Open your chest', clock: 108 }] },
      0,
    );
    ui.frame(narrow, [], 1 / 60, true);
    const root = hud.node(ui);
    return words(layout(root, { x: 0, y: 0, width: narrow.width, height: narrow.height }, { face }));
  };
  assert.ok(!shown('running').includes('Open your chest'));
  assert.ok(shown('next').includes('Open your chest') && shown('next').includes('1:48'));
});

test("in a sea fight the ship's bar stands at the bottom left, clear of the key strip on every screen, and goes with the readout", () => {
  const vessel: FightVessel = {
    ship: [0, 0, 0, 0, 0, 0, 0, 2],
    pose: [0, 0, 0, 0],
    hull: 60,
    max_hull: 60,
    sail: 40,
    max_sail: 40,
    crew: 10,
    max_crew: 10,
    state: 'afloat',
    fires: 0,
    guns: { left: [3, 0, 0, 0], progress: [0.5, 1, 1, 1], load: 'round', braced: false, barrels: 4 },
    boost: [0, 1],
  };
  const ship = {
    name: 'Your Sloop',
    hull: 1,
    sail: 1,
    crew: 1,
    fire: false,
    helm: 'Stop',
    abilities: shipAbilities(vessel, null),
  };
  const apart = (one: Box, other: Box) =>
    one.x + one.width <= other.x ||
    other.x + other.width <= one.x ||
    one.y + one.height <= other.y ||
    other.y + other.height <= one.y;
  const sizes = [
    [1280, 720, 1],
    [1920, 1080, 1],
    [2560, 1440, 2],
    [800, 600, 1],
    [480, 800, 1],
    [400, 700, 1],
  ] as const;
  for (const [width, height, zoom] of sizes) {
    const [ui, hud] = [new Interface(renderer()), new Hud()];
    hud.veil(null);
    for (const name of ['fight', 'aim'] as const) {
      hud.strip(stripOf(name));
      hud.seaFight({ ship, card: null, tally: null, warn: null });
      // The strip stands clear of what stood under it the frame before.
      laidAt(ui, hud, width, height);
      const laid = laidAt(ui, hud, width, height);
      const [bar, strip] = [boxOf(laid, 'fight-ship'), boxOf(laid, 'hud:hints')];
      assert.ok(bar && strip, `${width} by ${height}: both shown`);
      assert.deepEqual(
        [bar.x, bar.y + bar.height],
        [28 * zoom, height - 22 * zoom],
        `${width} by ${height}: its corner`,
      );
      assert.ok(apart(bar, strip), `${width} by ${height}: ${JSON.stringify([bar, strip])}`);
    }
    hud.seaFight(null);
    assert.equal(boxOf(laidAt(ui, hud, width, height), 'fight-ship'), undefined, 'gone with the readout');
  }
});

test("at sea another player's ship wears their plate over its masthead, and on land none is left", () => {
  const ui = new Interface(renderer());
  const hud = new Hud();
  // The camera 300 m west of the ship and 120 m up, looking east and a little down.
  hud.shipBars([], poseOf({ eye: [-300, 0, 120], forward: forwardOf(Math.PI / 2, -0.2) }, 0.9));
  const plate = { player: 98, name: 'Wooden_Osprey', level: 12, menu: false, tag: '' };
  hud.seaPlayers([{ id: 98, feet: [0, 0, 80], plate, company: false }]);
  const laid = frame(ui, hud);
  const box = boxOf(laid, 'player-plate-98');
  assert.ok(box, 'the plate is laid');
  assert.ok(box.x > 0 && box.x < VIEW.width && box.y > 0 && box.y < VIEW.height / 2, 'over the ship, in view');
  assert.ok(words(laid).includes('Wooden_Osprey'));
  hud.seaPlayers([]);
  assert.equal(boxOf(frame(ui, hud), 'player-plate-98'), undefined);
});

test('each frame the HUD tells the tracker whether the menu is open and whether the veil or a dungeon map covers it', () => {
  const [ui, hud] = [new Interface(renderer()), new Hud()];
  const heard: string[] = [];
  hud.tasks.menu = (open) => void heard.push(`menu ${open}`);
  hud.tasks.covered = (covered) => void heard.push(`covered ${covered}`);
  setGearScreenOpen(true);
  frame(ui, hud, []);
  setGearScreenOpen(false);
  hud.veil(null);
  frame(ui, hud, []);
  PAPER.node = { width: 'grow' };
  frame(ui, hud, []);
  PAPER.node = null;
  assert.deepEqual(heard, [
    ...['menu true', 'covered true'],
    ...['menu false', 'covered false'],
    ...['menu false', 'covered true'],
  ]);
});

test('the display says whether the loading screen covers the view, as a fast travel raises and lifts it', () => {
  const hud = new Hud();
  hud.veil(null);
  assert.equal(hud.veiled, false);
  hud.veil('Travelling to Saltmere');
  assert.equal(hud.veiled, true);
  hud.veil(null);
  assert.equal(hud.veiled, false);
});

test("a piece held in a home or a cabin shows every one of its placer's controls, All controls last", async () => {
  const { HOLDING_STRIP } = await import('./guild/decorPlacing.ts');
  const [ui, hud] = [new Interface(renderer()), new Hud()];
  hud.veil(null);
  hud.strip(HOLDING_STRIP);
  const said = stripWords(frame(ui, hud));
  for (const [, doing] of HOLDING_STRIP.hints) assert.ok(said.includes(doing), `${doing} is shown: ${said.join(', ')}`);
  assert.equal(said.at(-1), 'All controls');
});

test("at sea on a phone the compass and its knots stand clear of the top's buttons, the column under them", () =>
  onPhone(() => {
    const [ui, hud] = [new Interface(renderer()), new Hud()];
    hud.veil(null);
    hud.place('At sea', 'Off Saltmere');
    hud.compass({ heading: 0.5, from: [0, 0], ships: [], knots: 3 });
    for (const [width, height] of [
      [390, 844],
      [360, 640],
      [844, 390],
      [667, 375],
    ] as const) {
      Object.assign(PHONE, { width, height, upright: height >= width });
      laidAt(ui, hud, width, height);
      const laid = laidAt(ui, hud, width, height);
      const knots = laid.find((each) => words([each]).join() === '3 kn')?.box;
      assert.ok(knots, `${width}: the knots laid`);
      for (const top of topButtonsOf(width, height, 2))
        assert.ok(!meets(knots, top), `${width}: the knots ${JSON.stringify(knots)} on ${JSON.stringify(top)}`);
      const compass = boxOf(laid, 'hud:compass');
      const place = boxOf(laid, 'hud:rail');
      assert.ok(knots && compass && place, `${width}: laid`);
      // Two buttons stand at sea: the menu and the chat.
      for (const top of topButtonsOf(width, height, 2))
        for (const box of [knots, compass, place])
          assert.ok(!meets(box, top), `${width}: ${JSON.stringify(box)} on a top button ${JSON.stringify(top)}`);
      assert.ok(place.y >= compass.y + compass.height, `${width}: the column under the compass`);
    }
  }));

test("on a phone the place's name keeps to its column's edge, the map up or not, upright and sideways", () =>
  onPhone(() => {
    for (const [width, height] of [
      [390, 844],
      [844, 390],
    ] as const)
      for (const fight of [true, false]) {
        Object.assign(PHONE, { width, height, upright: height >= width, left: false });
        const view = { width, height, big: false, doubled: false, fight, map: !fight, bossed: false, speaking: false };
        const place = placeNode(view as Parameters<typeof placeNode>[0], 'The Saltgrass Downs', 'Patrol · Saltmere');
        const texts = (node: Node): Node[] => [
          ...(node.text ? [node] : []),
          ...(node.children ?? []).flatMap((child) => (child && typeof child === 'object' ? texts(child) : [])),
        ];
        const aligned = (place ? texts(place) : []).map((child) => child.text?.align);
        const where = `${width}x${height}, ${fight ? 'fighting' : 'the map up'}`;
        assert.ok(aligned.length >= 2 && aligned.every((align) => align === 'end'), `${where}: ${aligned}`);
      }
  }));

test("on a phone the held map's parchment and its legend's press have no column, place nor compass by them", () =>
  onPhone(() => {
    for (const [width, height] of [
      [390, 844],
      [844, 390],
    ] as const)
      for (const left of [false, true]) {
        const [ui, hud] = [new Interface(renderer()), new Hud()];
        hud.veil(null);
        hud.place('At sea', 'Off Saltmere');
        hud.compass({ heading: 0.5, from: [0, 0], ships: [], knots: 3 });
        hud.onBesides(() => ({ fight: false, bossed: false, speaking: false, map: true }));
        Object.assign(PHONE, { width, height, upright: height >= width, left });
        laidAt(ui, hud, width, height);
        const laid = laidAt(ui, hud, width, height);
        for (const id of ['hud:rail', 'hud:compass'])
          assert.equal(Boolean(boxOf(laid, id)), false, `${width}x${height} (left hand: ${left}): ${id}`);
        assert.ok(!wordsOf(laid).includes('At sea'), `${width}x${height} (left hand: ${left}): the place's name`);
      }
  }));
