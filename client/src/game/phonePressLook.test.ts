// How every press on a phone looks in each of its four states, at rest, pressed, held and unable, through the real
// controls, the real interface and the real paint; and what each says to a screen reader.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { stickHome } from '../player/touch.ts';
import type { Laid, Node } from '../ui/node.ts';
import { LOOKS, lookOf, type PaintedRole, type State } from '../ui/paint.ts';
import { hudPress } from './hudParts.ts';
import type { PhoneNow } from './phoneControls.ts';
import { drawnUi, fingersOn, footControls, middleOf, onPhone } from './phoneRig.test.ts';
import { FingerPresses, phoneFightNode } from './phoneSea.ts';

/** The disc picture's key and the face's offset and opacity of round button `id` as last laid. */
function roundOf(laid: readonly Laid[], id: string) {
  const root = laid.find((each) => each.node.id === id);
  const [disc, face] = laid.filter((each) => each.parent === root);
  return {
    look: disc?.node.picture?.key.split(' ')[3],
    offset: face?.node.offset?.[1] ?? 0,
    opacity: face?.node.opacity ?? 1,
    whole: root?.node.opacity ?? 1,
  };
}

test('on a phone a round button shows rest, pressed (a tap button), held (a hold button) and unable apart', () =>
  onPhone(() => {
    const [width, height] = [390, 844];
    const { ui, phone, relay } = footControls(width, height);
    const page = fingersOn(width, height, (x, y) => ui.takes(x, y));
    try {
      const { input, finger } = page;
      const frame = () => {
        input.buttonsHeld = phone.held(input.touch.taken());
        input.frame();
        relay();
      };
      frame();
      assert.equal(roundOf(ui.laid, 'phone:menu').look, 'rest');
      assert.equal(roundOf(ui.laid, 'phone:tenetOne').look, 'rest');
      const home = stickHome(width, height);
      finger('pointerdown', 1, home.x, home.y);
      const menu = middleOf(ui.boxOf('phone:menu'));
      finger('pointerdown', 2, menu.x, menu.y);
      frame();
      assert.deepEqual(roundOf(ui.laid, 'phone:menu'), { look: 'pressed', offset: 1, opacity: 1, whole: 1 });
      finger('pointerup', 2, menu.x, menu.y);
      frame();
      frame();
      assert.deepEqual(roundOf(ui.laid, 'phone:menu'), { look: 'rest', offset: 0, opacity: 1, whole: 1 }, 'lifted');
      const tenet = middleOf(ui.boxOf('phone:tenetOne'));
      finger('pointerdown', 3, tenet.x, tenet.y);
      frame();
      frame();
      assert.equal(roundOf(ui.laid, 'phone:tenetOne').look, 'held', 'a hold button kept down shows held');
      assert.equal(roundOf(ui.laid, 'phone:tenetOne').offset, 1);
      finger('pointerup', 3, tenet.x, tenet.y);
      // The Second Tenet recharging: unable, its glass and rim as at rest, its face dimmed, the button whole.
      const now = (phone as unknown as { now: PhoneNow }).now;
      const arms = now.arms;
      assert.ok(arms);
      phone.show({ ...now, arms: { ...arms, ready: [true, true, false] } });
      frame();
      frame();
      const unable = roundOf(ui.laid, 'phone:tenetTwo');
      assert.equal(unable.look, 'rest', 'its disc is drawn as at rest');
      assert.equal(unable.whole, 1);
      assert.ok(unable.opacity < 0.6, `its face dims: ${unable.opacity}`);
    } finally {
      page.done();
    }
  }));

test("a phone's rectangular press sinks while the finger is on it and keeps no lit look once it lifts", () => {
  const view = { width: 390, height: 844, scale: 1 };
  const press = (ui: ReturnType<typeof drawnUi>): Node => ({
    width: 'grow',
    height: 'grow',
    children: [hudPress(ui, 'oversea', 'Oversea view', () => undefined, { float: { to: 'screen', x: 100, y: 100 } })],
  });
  const states = (thumbs: number, touch: boolean): State[] => {
    const ui = drawnUi();
    ui.thumbs = thumbs;
    const seen: State[] = [];
    const finger = touch ? { touch: true, finger: 1 } : {};
    for (const events of [
      [],
      [{ kind: 'down', x: 110, y: 110, button: 0, ...finger }],
      [],
      [{ kind: 'up', x: 110, y: 110, button: 0, ...finger }],
      [],
    ]) {
      ui.frame(view, events as never, 1 / 60);
      ui.draw(press(ui));
      seen.push(ui.stateOf('oversea'));
    }
    return seen;
  };
  assert.deepEqual(states(44, true), ['rest', 'active', 'active', 'rest', 'rest'], 'a phone');
  assert.deepEqual(states(0, false), ['rest', 'active', 'active', 'hover', 'hover'], 'a computer, as it was');
});

const luminance = (css: string): number => {
  const hex = css.match(/^#([0-9a-f]{6})$/i)?.[1];
  const parts = hex ? [0, 2, 4].map((start) => Number.parseInt(hex.slice(start, start + 2), 16)) : [];
  const [red = 0, green = 0, blue = 0] = parts.map((channel) => {
    const share = channel / 255;
    return share <= 0.03928 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
};

test("a phone's press looks: pressed darker and lit, held apart from a primary at rest, unable keeps its edge", () => {
  for (const role of ['button', 'primary', 'warn'] as PaintedRole[]) {
    const [rest, pressed, held, unable] = (['rest', 'active', 'held', 'disabled'] as State[]).map((state) =>
      lookOf(role, state, true),
    );
    assert.ok(rest && pressed && held && unable);
    assert.ok(luminance(pressed.ground ?? '') < luminance(rest.ground ?? ''), `${role}: the ground darkens`);
    assert.notEqual(pressed.bevel, rest.bevel, `${role}: the edge lights`);
    assert.equal(pressed.shift, 1, `${role}: it sinks a pixel`);
    assert.ok((held.insets?.length ?? 0) > (pressed.insets?.length ?? 0), `${role}: held has a lit inner edge`);
    assert.equal(unable.ground, rest.ground, `${role}: unable keeps its ground`);
    assert.equal(unable.bevel, rest.bevel, `${role}: and its edge`);
    assert.notEqual(unable.word, rest.word, `${role}: only its words dim`);
  }
  const board = lookOf('primary', 'rest', true);
  const brace = lookOf('button', 'held', true);
  assert.notDeepEqual([brace.bevel, brace.insets], [board.bevel, board.insets], 'Brace held is not Board at rest');
  for (const role of Object.keys(LOOKS) as PaintedRole[])
    for (const state of ['rest', 'hover', 'active', 'disabled'] as State[])
      assert.equal(lookOf(role, state), LOOKS[role][state], `${role} ${state} on a computer as it was`);
});

/** Every node in `node`'s tree with an id, by id. */
function byId(node: Node, found = new Map<string, Node>()): Map<string, Node> {
  if (node.id) found.set(node.id, node);
  for (const child of node.children ?? []) if (child) byId(child, found);
  return found;
}

test("in a sea fight Brace kept down shows held, not Board's primary, and a finger on Burst shows it pressed", () => {
  const ui = { size: { width: 844, height: 390 }, clicked: () => false, focusOn: () => undefined } as never;
  const presses = new FingerPresses();
  const boxes = new Map([
    ['phone:brace', { x: 500, y: 300, width: 148, height: 44 }],
    ['phone:burst', { x: 660, y: 300, width: 148, height: 44 }],
  ]);
  const fight = (fingers: { id: number; x: number; y: number }[]) => {
    presses.frame(fingers, (id) => boxes.get(id) ?? null);
    const node = phoneFightNode(ui, presses, {
      aiming: false,
      load: 'round',
      boardable: true,
      act: () => undefined,
      board: () => undefined,
    });
    return byId(node);
  };
  fight([]);
  // Each a plate of the discs' family, its look in its picture (`platePicture`): lit, a finger's look, rest.
  const look = (node: Node | undefined) => String(node?.picture?.key);
  const down = fight([
    { id: 1, x: 510, y: 310 },
    { id: 2, x: 670, y: 310 },
  ]);
  assert.match(look(down.get('phone:brace')), /^phone plate false .* held$/);
  assert.match(look(down.get('phone:burst')), / held$/, 'Burst is a hold too');
  assert.match(look(down.get('phone:board')), /^phone plate true .* rest$/, "Board lit, a primary's, at rest");
  const up = fight([]);
  assert.match(look(up.get('phone:brace')), / rest$/, 'let go, it stands at rest');
  const shot = boxes.set('phone:shot', { x: 500, y: 250, width: 148, height: 44 });
  void shot;
  fight([]);
  assert.match(look(fight([{ id: 3, x: 510, y: 260 }]).get('phone:shot')), / pressed$/, 'a tap button pressed');
});

test("a phone's buttons name their acts, an Art's label has no empty key, and Follow next and Try again have labels", () =>
  onPhone(() => {
    const { ui, phone, relay } = footControls(390, 844);
    const labels = new Map(ui.laid.flatMap((each) => (each.node.id ? [[each.node.id, each.node.label]] : [])));
    assert.equal(labels.get('phone:leave'), 'Hold to sail back to your ship');
    assert.equal(labels.get('phone:horse'), 'Whistle for your horse');
    assert.equal(labels.get('phone:menu'), 'Open the menu');
    for (const id of ['phone:anima', 'phone:tenetOne', 'phone:tenetTwo'])
      assert.doesNotMatch(labels.get(id) ?? '', /\(\s*\)/, `${id}: ${labels.get(id)}`);
    const now = (phone as unknown as { now: PhoneNow }).now;
    phone.show({ ...now, where: 'dead', follow: true, retry: true });
    relay();
    relay();
    const after = new Map(ui.laid.flatMap((each) => (each.node.id ? [[each.node.id, each.node.label]] : [])));
    assert.equal(after.get('phone:follow'), 'Follow the next of your company');
    assert.equal(after.get('phone:retry'), 'Try the trip again');
  }));

test("a phone's finger on a button says its label, as a key's focus does; a computer's click says nothing", () =>
  onPhone(() => {
    const { ui, relay } = footControls(390, 844);
    const said: string[] = [];
    ui.speak = (words) => void said.push(words);
    const menu = middleOf(ui.boxOf('phone:menu'));
    const down = (finger: object) => {
      ui.frame({ width: 390, height: 844, scale: 1 }, [{ kind: 'down', ...menu, button: 0, ...finger }] as never, 0);
      relay();
    };
    down({});
    assert.deepEqual(said, [], 'a mouse');
    ui.thumbs = 44;
    down({ touch: true, finger: 1 });
    assert.deepEqual(said, ['Open the menu']);
  }));
