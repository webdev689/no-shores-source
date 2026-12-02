import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PHONE } from '../player/phone.ts';
import { clearOfStick, railOf, TARGET_SHARE, topButtonsOf } from '../player/phoneLayout.ts';
import { PLATES } from '../plus/barLayout.ts';
import { phoneOver } from './phoneShots.ts';
import { PROMPT_ID } from './usePrompt.ts';
import { weaponRowId } from '../combat/weapons.ts';
import { MELEE } from '../player/gear.ts';
import { NO_TOUCH, stickHome } from '../player/touch.ts';
import type { Node } from '../ui/node.ts';
import { GestureMarks } from './phoneGestures.ts';
import { drawnUi, fingersOn, footControls, laid, middleOf, onPhone } from './phoneRig.test.ts';
import { abilitiesAt, CastKeys } from '../combat/casting.ts';
import { type ArtState, SPELLS } from '../network/artMessages.ts';
import type { FighterView } from '../rules/fighters.ts';
import { keysFor, SCREEN_KEY, screenKeysNode, screenKeysTall } from '../ui/screenKeys.ts';
import { ChatLog } from './social/chatLog.ts';
import { ChatPanel } from './social/chatPanel.ts';
import { phoneCompany } from './companyHud.ts';
import type { Roster } from '../network/accounts.ts';
import { courseOnPicture, FingerPresses, phoneFightNode, phoneHelmNode } from './phoneSea.ts';
import { UNDER_WAY } from './seaShots.ts';

const nothing = () => undefined;
/** `node` over the view, as the sea's layer stands it. */
const over = (node: Node): Node => ({ width: 'grow', height: 'grow', children: [node] });
const HELM_ACTS = {
  ...{ level: nothing, map: nothing, voyage: nothing, sailOn: nothing, heaveTo: nothing, manage: nothing },
  ...{ leave: nothing, landfall: 'dock' as const, land: nothing },
};
const SIZES = [
  [390, 844],
  [360, 640],
  [844, 390],
  [640, 360],
] as const;

test("the helm's and the sea fight's buttons are plates of the discs' family, one height, Dock and Hold fire lit", () =>
  onPhone(() => {
    for (const large of [false, true])
      for (const [width, height] of SIZES) {
        PHONE.large = large;
        const where = `${width}x${height}${large ? ' Large' : ''}`;
        const state = { ...UNDER_WAY, level: 'sealevel' as const, paceNow: 1, speed: 12, bound: null, share: null };
        const helm = laid((ui) => over(phoneHelmNode(ui, new FingerPresses(), state, HELM_ACTS)), width, height);
        const fight = laid(
          (ui) =>
            over(
              phoneFightNode(ui, new FingerPresses(), {
                ...{ aiming: true, load: 'round', boardable: false },
                ...{ act: nothing, board: nothing },
              }),
            ),
          width,
          height,
        );
        for (const [ui, lit] of [
          [helm, 'phone:land'],
          [fight, 'phone:hold-fire'],
        ] as const) {
          const plates = ui.laid.filter((each) => each.node.id?.startsWith('phone:') && each.node.id !== 'phone:helm');
          assert.ok(plates.length >= 3, `${where}: the plates stand`);
          const heights = new Set(plates.map((each) => each.box.height));
          assert.equal(heights.size, 1, `${where}: one height (${[...heights]})`);
          const tall = [...heights][0] ?? 0;
          assert.ok(tall >= 44, `${where}: a finger's height`);
          for (const plate of plates) {
            assert.ok(String(plate.node.picture?.key).startsWith('phone plate'), `${where}: ${plate.node.id} a plate`);
            assert.equal(plate.node.role, undefined, `${where}: ${plate.node.id} no window's button`);
            assert.ok(clearOfStick(plate.box, width, height), `${where}: ${plate.node.id} off the stick`);
          }
          const litOne = plates.find((each) => each.node.id === lit);
          assert.ok(String(litOne?.node.picture?.key).startsWith('phone plate true'), `${where}: ${lit} lit`);
        }
        // The helm's card as wide as its column, their edges one.
        const card = helm.boxOf('phone:helm');
        const column = helm.laid.filter((each) => each.node.picture?.key.startsWith('phone plate'));
        const left = Math.min(...column.map((each) => each.box.x));
        const right = Math.max(...column.map((each) => each.box.x + each.box.width));
        assert.ok(card && card.x === left && card.x + card.width === right, `${where}: the card on the column's edges`);
      }
  }));

test("a course held at the picture's top on a phone keeps off the top's buttons, under a notch too", () =>
  onPhone(() => {
    for (const [width, height, top] of [
      [390, 844, 47],
      [390, 844, 0],
      [844, 390, 0],
    ] as const) {
      Object.assign(PHONE, { width, height, upright: height >= width, safe: { top, right: 0, bottom: 0, left: 0 } });
      const shot = { eye: [0, 0, 20] as [number, number, number], yaw: 0, pitch: 1.2, fov: 1, near: 1, far: 5000 };
      for (const x of [-200, -40, 0, 60, 200]) {
        const held = courseOnPicture([x, -300], shot, { width, height });
        assert.ok(held, 'held');
        const mark = { x: held.x - 11, y: held.y - 11, width: 22, height: 22 };
        for (const button of topButtonsOf(width, height, 5)) {
          const meets =
            mark.x < button.x + button.width &&
            button.x < mark.x + mark.width &&
            mark.y < button.y + button.height &&
            button.y < mark.y + mark.height;
          assert.ok(!meets, `${width}x${height} notch ${top}: the mark at ${held.x},${held.y} on a top button`);
        }
      }
    }
  }));

test("a finger held in a sea fight leaves its hold's ring where it holds, as on foot", () => {
  const marks = new GestureMarks();
  const held = { ...NO_TOUCH, holding: true, from: { x: 200, y: 300 } };
  for (const when of [0, 0.1, 0.3]) marks.frame(held, 'fight', when);
  assert.ok(
    marks.nodes().some((node) => node.label === undefined && String(node.picture?.key).length > 0),
    'a mark stands',
  );
  assert.equal(marks.nodes().length > 0, true);
  marks.frame(NO_TOUCH, 'fight', 0.4);
  assert.equal(marks.nodes().length, 0, 'gone as the finger lifts');
});

test("sideways the column at the right stands a gap clear of the target's plate, wide enough for a step's words", () =>
  onPhone(() => {
    assert.equal(TARGET_SHARE, PLATES.boss.share, "the plate's share as the fight's display lays it");
    for (const [width, height] of [
      [640, 360],
      [844, 390],
    ] as const) {
      const ui = laid((drawn) => phoneOver(drawn, { fight: true, dead: false, use: false }), width, height);
      const [rail, target] = [ui.boxOf('hud:rail'), ui.boxOf('fight-target')];
      assert.ok(target, `${width}x${height}: the target stands`);
      if (rail)
        assert.ok(rail.x >= target.x + target.width + 8 - 3, `${width}x${height}: the column clear of the plate`);
      assert.ok(railOf(width, height).width >= 150, `${width}x${height}: ${railOf(width, height).width} wide`);
    }
  }));

test("the use prompt is a finger's height, its words balanced, its outer edge on the weapon cards'", () =>
  onPhone(() => {
    for (const [width, height] of [
      [390, 844],
      [360, 640],
      [844, 390],
      [640, 360],
    ] as const) {
      const where = `${width}x${height}`;
      const ui = laid((drawn) => phoneOver(drawn, { fight: false, dead: false, use: true }), width, height);
      const prompt = ui.laid.find((each) => each.node.id === PROMPT_ID);
      assert.ok(prompt, `${where}: the prompt stands`);
      assert.ok(prompt.box.height >= 44, `${where}: ${prompt.box.height} tall`);
      // Its words balanced (`balance`): measured on the real face in the atlas's pictures, the tests' stand-in face
      // being wider than Pixelify.
      assert.ok(
        ui.laid.some((each) => each.node.text?.balance && each.node.text.words === 'Speak with the Quartermaster'),
        `${where}: balanced`,
      );
      const cards = ui.boxOf(weaponRowId(MELEE));
      assert.ok(cards, `${where}: the weapon cards stand`);
      const [edge, cardsEdge] = [prompt.box.x + prompt.box.width, cards.x + cards.width];
      assert.ok(Math.abs(edge - cardsEdge) < 1, `${where}: one right edge (${edge}, ${cardsEdge})`);
    }
  }));

test("the game's keys fit the safe area's width at every phone size, each a thumb's height, inside the safe area", () => {
  for (const [width, height, safe] of [
    [390, 844, { top: 47, right: 0, bottom: 34, left: 0 }],
    [360, 640, { top: 0, right: 0, bottom: 0, left: 0 }],
    [320, 568, { top: 0, right: 0, bottom: 0, left: 0 }],
    [844, 390, { top: 0, right: 47, bottom: 21, left: 47 }],
    [640, 360, { top: 0, right: 0, bottom: 0, left: 0 }],
  ] as const) {
    const where = `${width}x${height}`;
    const ui = drawnUi();
    ui.thumbs = 44;
    ui.frame({ width, height, scale: 1 }, [], 1 / 60);
    ui.safe = safe;
    ui.draw({
      width: 'grow',
      height: 'grow',
      children: [screenKeysNode(keysFor('field'), { x: 0, y: 0, width, height }, null, false, safe, 44)],
    });
    const keys = ui.laid.filter((each) => each.node.id?.startsWith(SCREEN_KEY));
    assert.equal(keys.length, 48, `${where}: every key`);
    for (const key of keys) {
      const { x, y, width: across, height: tall } = key.box;
      assert.ok(tall >= 44, `${where}: ${key.node.id} ${tall} tall`);
      assert.ok(x >= safe.left && x + across <= width - safe.right, `${where}: ${key.node.id} across inside`);
      assert.ok(y >= safe.top && y + tall <= height - safe.bottom, `${where}: ${key.node.id} down inside`);
    }
    assert.equal(screenKeysTall(44), ui.boxOf('screen-keys')?.height, `${where}: as tall as said`);
  }
});

test("a phone's chat is a band over the keys with a thumb's Close and channel; shut, it draws nothing and pips", () =>
  onPhone(() => {
    for (const [width, height] of [
      [390, 844],
      [844, 390],
    ] as const) {
      const where = `${width}x${height}`;
      const log = new ChatLog();
      const panel = new ChatPanel();
      const shut = laid(
        (ui) => ({
          children: [
            panel.node(
              ui,
              log,
              0,
              ui.size,
              () => 'other',
              () => 'keep',
            ),
          ],
        }),
        width,
        height,
      );
      assert.equal(shut.boxOf('chat'), null, `${where}: shut, nothing over the world`);
      log.heard({ channel: 'local', from: 'Mara', text: 'Over here' }, 0, 'Ada', () => true);
      assert.ok(
        panel.unread(log, (name) => name === 'Ada'),
        `${where}: a line waits unread`,
      );
      assert.ok(!new ChatPanel().unread(new ChatLog(), () => true), 'none said, none unread');
      panel.show();
      const ui = drawnUi();
      ui.thumbs = 44;
      const frame = () => {
        ui.frame({ width, height, scale: 1 }, [], 1 / 60);
        ui.draw({
          width: 'grow',
          height: 'grow',
          children: [
            panel.node(
              ui,
              log,
              0,
              ui.size,
              () => 'other',
              () => 'keep',
            ),
          ],
        });
      };
      for (let each = 0; each < 3; each++) frame();
      const band = ui.boxOf('chat');
      assert.ok(band, `${where}: open, the band stands`);
      assert.ok(band.y + band.height <= height - screenKeysTall(44) - 8 + 1, `${where}: over the keys`);
      assert.ok(band.x >= 12 && band.x + band.width <= width - 12, `${where}: the 12 px edge`);
      assert.ok(band.y >= 0, `${where}: on the view, its top at ${band.y}`);
      assert.ok(!panel.unread(log, (name) => name === 'Ada'), `${where}: read while open`);
      log.heard({ channel: 'local', from: 'Ada', text: 'Coming' }, 0, 'Ada', () => true);
      for (const id of ['chat-channel', 'chat-close']) {
        const press = ui.boxOf(id);
        assert.ok(press && press.height >= 44 && press.width >= 44, `${where}: ${id} a thumb's`);
      }
      const draw = () =>
        ui.draw({
          width: 'grow',
          height: 'grow',
          children: [
            panel.node(
              ui,
              log,
              0,
              ui.size,
              () => 'other',
              () => 'keep',
            ),
          ],
        });
      // A tap on the channel's press steps it on and keeps the band open.
      const channel = ui.boxOf('chat-channel');
      assert.ok(channel);
      const onChannel = { x: channel.x + channel.width / 2, y: channel.y + channel.height / 2 };
      ui.frame({ width, height, scale: 1 }, [{ kind: 'down', ...onChannel, button: 0 }], 1 / 60);
      draw();
      assert.ok(panel.open, `${where}: open while the finger is down on the channel`);
      ui.frame({ width, height, scale: 1 }, [{ kind: 'up', ...onChannel, button: 0 }], 1 / 60);
      draw();
      assert.ok(panel.open && panel.channel === 'world', `${where}: the channel stepped on, the band open`);
      for (let each = 0; each < 2; each++) frame();
      assert.ok(panel.open, `${where}: still open after`);
      const close = ui.boxOf('chat-close');
      assert.ok(close);
      const middle = { x: close.x + close.width / 2, y: close.y + close.height / 2 };
      ui.frame({ width, height, scale: 1 }, [{ kind: 'down', ...middle, button: 0 }], 1 / 60);
      ui.draw({
        width: 'grow',
        height: 'grow',
        children: [
          panel.node(
            ui,
            log,
            0,
            ui.size,
            () => 'other',
            () => 'keep',
          ),
        ],
      });
      assert.ok(panel.open, `${where}: open while the finger is down on Close`);
      ui.frame({ width, height, scale: 1 }, [{ kind: 'up', ...middle, button: 0 }], 1 / 60);
      ui.draw({
        width: 'grow',
        height: 'grow',
        children: [
          panel.node(
            ui,
            log,
            0,
            ui.size,
            () => 'other',
            () => 'keep',
          ),
        ],
      });
      assert.equal(panel.open, false, `${where}: Close shuts it`);
      assert.ok(!panel.unread(log, (name) => name === 'Ada'), `${where}: the player's own line lights no pip`);
    }
  }));

test("a phone's company stands as compact plates under the vitals, over the stick's zone, taking no fingers", () =>
  onPhone(() => {
    const member = (name: string) => ({ name, tag: null, emblem: 0, place: null });
    const roster = {
      me: member('Ada'),
      company: { leader: 'Mara', members: [member('Ada'), member('Mara'), member('Tobin'), member('Wren')] },
      invites: [],
    } as unknown as Roster;
    for (const left of [false, true])
      for (const [width, height] of [
        [390, 844],
        [360, 640],
        [844, 390],
        [667, 375],
      ] as const) {
        const where = `${width}x${height}${left ? ' left-handed' : ''}`;
        const ui = laid(
          (drawn) => ({
            width: 'grow',
            height: 'grow',
            children: [phoneOver(drawn, { fight: true, dead: false, use: false, left }), phoneCompany(roster, drawn)],
          }),
          width,
          height,
        );
        const company = ui.laid.find((each) => each.node.id === 'hud:company');
        // Sideways no row of them fits between the vitals and the stick's zone.
        if (!company && width > height) continue;
        assert.ok(company, `${where}: the company stands`);
        const toasts = ui.boxOf('hud:toasts');
        assert.ok(toasts && toasts.height >= 24, `${where}: a toast keeps its room under them`);
        const plates = ui.laid.filter((each) => each.parent === company);
        assert.ok(plates.length >= 1 && plates.length <= 3, `${where}: ${plates.length} plates`);
        assert.ok(company.node.through, `${where}: they take no fingers`);
        for (const plate of plates) {
          assert.ok(clearOfStick(plate.box, width, height), `${where}: off the stick`);
          assert.ok(plate.box.x >= 12, `${where}: the 12 px edge`);
          for (const id of ['fight-vitals', 'fight-compass', 'fight-target', 'hud:rail', 'phone:menu', 'hud:toasts']) {
            const box = ui.boxOf(id);
            const meets =
              box &&
              plate.box.x < box.x + box.width &&
              box.x < plate.box.x + plate.box.width &&
              plate.box.y < box.y + box.height &&
              box.y < plate.box.y + plate.box.height;
            assert.ok(!meets, `${where}: a plate on ${id}`);
          }
        }
      }
    // Upright on an iPhone there is room for them.
    const ui = laid(
      (drawn) => ({
        children: [phoneOver(drawn, { fight: false, dead: false, use: false }), phoneCompany(roster, drawn)],
      }),
      390,
      844,
    );
    assert.ok(ui.boxOf('hud:company'), 'upright the company stands');
  }));

test('turning the phone lets every finger go: the stick stops, and a held guard turned is no dodge', () =>
  onPhone(() => {
    const page = fingersOn(390, 844, () => false);
    try {
      const { input, finger } = page;
      const now = performance.now;
      let clock = 0;
      performance.now = () => clock;
      try {
        Object.assign(PHONE, { width: 390, height: 844, upright: true });
        const home = stickHome(390, 844);
        input.frame();
        finger('pointerdown', 1, home.x, home.y);
        clock += 16;
        input.frame();
        finger('pointermove', 1, home.x, home.y - 40);
        clock += 16;
        const leaning = input.frame();
        assert.ok(leaning.held('forward') || input.touchNow.stick.y !== 0, 'the stick leans before the turn');
        // A guard held, then the phone turns: the same fingers are heard where the turned view puts them.
        finger('pointerdown', 2, 300, 300);
        clock += 250;
        input.frame();
        Object.assign(PHONE, { width: 844, height: 390, upright: false });
        finger('pointermove', 1, 710, 310);
        finger('pointermove', 2, 520, 90);
        clock += 16;
        const turned = input.frame();
        assert.deepEqual(input.touchNow.stick, { x: 0, y: 0 }, 'the stick lets go');
        assert.equal(input.touchNow.ring, null, 'its ring with it');
        assert.ok(!turned.pressed('dodge'), 'no dodge');
        assert.ok(!turned.held('guard'), 'no guard');
      } finally {
        performance.now = now;
      }
    } finally {
      page.done();
    }
  }));

test('the First Tenet held to aim Dusk Daggers casts as its thumb lifts on it, and nothing as it slides off or is taken back', () =>
  onPhone(() => {
    const [width, height] = [390, 844];
    const arts: ArtState = {
      art: 3,
      cores: [
        [null, null, null],
        [null, null, null],
        [null, null, null],
      ],
      anima: 1,
      tenets: [1, 1],
    };
    for (const end of ['lift', 'tap', 'slide', 'cancel'] as const) {
      const { ui, phone, relay } = footControls(width, height);
      const page = fingersOn(width, height, (x, y) => ui.takes(x, y));
      try {
        const { input, finger } = page;
        const casting = new CastKeys();
        const own = { x: 0, y: 0, z: 0, action: { kind: 'idle' } } as unknown as FighterView;
        const frame = () => {
          relay();
          [input.buttonsHeld, input.buttonsSlid] = [phone.held(input.touch.taken()), phone.slid];
          input.buttonsDropped = phone.dropped;
          return casting.frame(input.frame(), 1 / 60, {
            hands: true,
            state: arts,
            abilities: abilitiesAt(arts, 0, 0),
            own,
            yaw: 0,
            markOf: () => null,
            floorAt: () => 0,
          });
        };
        const tenet = middleOf(ui.boxOf('phone:tenetOne'));
        if (end === 'tap') {
          // Down and up between two frames: a quick tap, as a brisk thumb at 30 frames a second makes.
          finger('pointerdown', 4, tenet.x, tenet.y);
          finger('pointerup', 4, tenet.x, tenet.y);
          const casts = [frame(), frame(), frame()].map((each) => each.cast?.spell ?? null);
          assert.ok(casts.includes(SPELLS.duskDaggers), `tap: ${casts}`);
          continue;
        }
        finger('pointerdown', 4, tenet.x, tenet.y);
        assert.equal(frame().cast?.spell, 0, `${end}: aimed while held`);
        assert.equal(frame().cast?.spell, 0, `${end}: still aimed`);
        if (end === 'lift') finger('pointerup', 4, tenet.x, tenet.y);
        if (end === 'slide') finger('pointermove', 4, width / 2, height / 3);
        if (end === 'cancel') finger('pointercancel', 4, tenet.x, tenet.y);
        const after = [frame(), frame()].map((each) => each.cast?.spell ?? null);
        const cast = after.includes(SPELLS.duskDaggers);
        assert.equal(cast, end === 'lift', `${end}: ${after}`);
      } finally {
        page.done();
      }
    }
  }));
