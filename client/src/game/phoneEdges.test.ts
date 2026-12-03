// Every screen a phone shows past its HUD and menu keeps inside the safe area's insets (a notch, the rounded corners,
// the home bar), upright and sideways, either hand: each laid by its own code through the interface as the game lays
// it (`laid`, the safe area as the game's frame sets it), the world, scrims and dark fills alone reaching the edges.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import cast from '../../../content/story/cast.json' with { type: 'json' };
import { viewProjection } from '../editor/orbit.ts';
import { Screen } from '../cinema/screen.ts';
import { Hud as FightHud, type HudFrame } from '../combat/hud.ts';
import { cameraOf } from '../combat/plateSight.ts';
import type { PublicShown } from '../combat/publicBanner.ts';
import { PHONE } from '../player/phone.ts';
import type { FighterView } from '../rules/fighters.ts';
import { castOf } from '../speech/cast.ts';
import { DialogueBox } from '../speech/dialogue.ts';
import type { Laid, Node } from '../ui/node.ts';
import { safeSizeOf } from '../ui/safeArea.ts';
import { Stack } from '../ui/stack.ts';
import type { Interface } from '../ui/ui.ts';
import { wordsOf } from '../ui/uiForTests.ts';
import { EntranceCardView } from './entranceCard.ts';
import { fakeWindow } from './pageForTests.ts';
import { haulNode, lanternNode, MouthsCardView, signNode } from './passages/passagePanels.ts';
import { haulView, type MouthsChoice, onwardSign } from './passages/passageWords.ts';
import { phoneInterface } from './phoneNow.ts';
import { phoneLessonShot, phoneOver } from './phoneShots.ts';
import { laid, onPhone, PHONES, underInsets } from './phoneRig.test.ts';
import { deathNode } from './hudPieces.ts';
import type { MapShown } from './dungeonMap/dungeonMap.ts';
import { paperNode } from './dungeonMap/mapPaper.ts';
import { stageOf } from '../heldmap/heldMapLaw.ts';
import { mapBand } from '../player/phoneLayout.ts';

/** What `build` lays outside the safe area on each phone, either hand, as "<phone> <hand>: <what> at …". */
function outside(build: (ui: Interface) => Node, frames = 4): string[] {
  const found: string[] = [];
  onPhone(() => {
    for (const phone of PHONES)
      for (const left of [false, true]) {
        const { width, height } = phone;
        Object.assign(PHONE, { width, height, upright: height >= width, left, safe: { ...phone.safe } });
        const ui = laid(build, width, height, frames);
        assert.ok(ui.laid.length > 1, `${width}x${height}: something is laid`);
        found.push(...underInsets(ui.laid, phone).map((each) => `${width}x${height} left ${left}: ${each}`));
      }
  });
  return found;
}

test("a lesson's tracker and the story's prompt over it, and the fight's marks, keep inside a phone's safe area", () => {
  const media = globalThis.matchMedia;
  globalThis.matchMedia = ((query: string) => ({ matches: query.includes('reduce') })) as typeof matchMedia;
  try {
    for (const moment of [
      { fight: false, dead: false, use: false, lesson: { stage: 'feet', prompt: 'Drag the stick to walk' } },
      { fight: true, dead: false, use: false, lesson: { stage: 'duel', prompt: 'Swipe to dodge' } },
      { fight: true, dead: false, use: false, beside: true, gestures: true },
    ] as const)
      assert.deepEqual(
        outside((ui) => phoneOver(ui, { ...moment, left: PHONE.left })),
        [],
        JSON.stringify(moment),
      );
  } finally {
    globalThis.matchMedia = media;
  }
});

test("the dialogue box and its replies keep inside a phone's safe area, sideways at the foot over the home bar", () => {
  const read = castOf(cast);
  const [who] = Object.entries(read.speakers).find(([, speaker]) => speaker.name !== '') ?? [''];
  const stack = new Stack();
  const box = new DialogueBox(stack, () => null);
  const replies = ['Who are you?', 'Where is the rack?', 'I can look after myself.'];
  void box.choose(
    [{ who, say: 'You there, the one the stranger brought in. You can’t walk about unarmed. Take a blade.' }],
    read,
    replies.map((say) => ({ say, asked: false })),
  );
  for (let step = 0; step < 400; step++) box.frame(0.05);
  assert.ok(box.choosing, 'the replies are listed');
  const found = outside((ui) => {
    const words = wordsOf(ui.laid);
    if (ui.laid.length > 0) assert.ok(replies.every((reply) => words.some((each) => each.includes(reply))));
    return stack.node(ui);
  });
  box.remove();
  assert.deepEqual(found, []);
});

test("the story's title card, its insert, its prompt and the skip's hint keep inside a phone's safe area", () => {
  let now = 0;
  const stack = new Stack();
  const canvas = { style: { touchAction: '' } } as unknown as HTMLCanvasElement;
  const screen = new Screen(stack, canvas, () => now);
  screen.bars(true);
  screen.showTitle(true);
  screen.showInsert({ key: 'chart', label: 'A chart', draw: () => undefined });
  screen.showPrompt('Tap to begin');
  screen.showSkip(0.5);
  now = 10;
  const found = outside((ui) => stack.node(ui));
  screen.remove();
  assert.deepEqual(found, []);
});

test("death's words and Respawn stand inside a phone's safe area, its dark over the whole screen", () => {
  const shown = { title: 'YOU DIED', cause: 'Struck by the Tithe Warden', line: 'Respawn in 3', offered: true };
  const found = outside((ui) => ({
    width: 'grow',
    height: 'grow',
    children: [deathNode(ui, { ...shown, canRespawn: true, waited: 1 }, () => undefined, true)],
  }));
  assert.deepEqual(found, []);
});

const standing: FighterView = {
  ...{ x: 0, y: 0, z: 0, facing: 0, mode: 'ground', crouched: false, aim: 0, side: 'players', arms: 0 },
  ...{ health: 100, healthMax: 100, grace: 100, graceMax: 100, target: null, action: { kind: 'idle' } },
};
/** A public event's banner at its fullest, as a Court's Boss's slam is shown. */
const court: PublicShown = {
  banner: {
    ...{ tone: 'running', kicker: 'Seals broken 3 of 3', title: 'The Court', place: '', clock: '', urgent: false },
    ...{ objective: 'Get clear of the Boss', bar: { share: 1 / 3, label: '1 of 3' }, heroic: null },
    bonus: { text: 'Fury ×1.2', state: 'warns' },
  },
  ...{ beat: null, places: [], stores: [], call: 'Get clear!' },
};

/** A Court at `width` by `height`: its Boss 6 m ahead and the player's grace broken (`felled`) or not. */
function courtFrame(width: number, height: number, felled: boolean): HudFrame {
  const matrix = viewProjection(
    { targetX: 0, targetY: 0, targetZ: 1.7, yaw: 0, pitch: 0, distance: 0.5 },
    width / height,
  );
  const camera = cameraOf(matrix);
  assert.ok(camera);
  const ahead = (metres: number) => ({
    x: camera.eye[0] + camera.forward[0] * metres,
    y: camera.eye[1] + camera.forward[1] * metres,
  });
  const action = { kind: 'staggered', left: 30, cause: 'felled' } as const;
  const own = { ...standing, ...ahead(0), target: 2, ...(felled && { grace: 0, action }) };
  const boss = {
    ...{ id: 2, name: 'Sister-Assessor Aldith', rank: 5, faction: 'The Grey Tithe', phase: 1, alert: 2 },
    view: { ...standing, ...ahead(6), side: 'foes' as const, target: 1 },
  };
  return {
    ...{ own, foes: [boss], where: () => null, matrix, width, height, events: [], player: 1, firstPerson: false },
    ...{ lost: null, groundAt: null, public: court },
  };
}

test("a public event's banner, the Boss's bar, its call and Grace Felled keep inside a phone's safe area", () => {
  for (const felled of [false, true]) {
    const hud = new FightHud();
    const found = outside((ui) => {
      hud.update(courtFrame(ui.size.width, ui.size.height, felled), 0.2);
      return hud.node(ui);
    }, 6);
    assert.deepEqual(found, [], felled ? 'Grace Felled' : 'standing');
  }
});

test("a Breach's entrance card and the mouths' card keep inside a phone's safe area, their scrims over all", () => {
  fakeWindow();
  const entrance = new EntranceCardView({ enter: () => {}, close: () => {}, find: () => {}, stop: () => {} });
  entrance.show({
    ...{ name: 'The Charnel House of Isembard', tier: 'Abyss · Level 30', rank: 2, finds: null, shut: null },
    rules: ['A run starts with four.', 'The dead stay down until the run ends.'],
    modifiers: [],
    pays: 'Pays in Vestiges.',
  });
  assert.deepEqual(
    outside((ui) => ({ width: 'grow', height: 'grow', children: [entrance.layer(ui)] })),
    [],
    'the entrance',
  );
  const zone = {
    ...{ number: 0, depth: 1, lane: 0, at: [0, 0] as const, size: 'small', deal: 'reliquary', currents: [] },
    ...{ ground: { kind: 'under', style: 'chalk' }, name: 'A chalk cut', onward: [1], lamp: null, public: false },
  } as Parameters<typeof onwardSign>[0];
  const choice: MouthsChoice = {
    ...{ run: 'The Chalk Adit', beyond: onwardSign(zone, true), modifiers: [] },
    routes: [
      { route: 'public', words: 'Public' },
      { route: 'alone', words: 'Alone' },
    ],
    starts: [
      { lamp: null, words: 'Go in' },
      { lamp: 2, words: 'Lamp 2 · Foes 7-10' },
    ],
  };
  const mouths = new MouthsCardView({ go: () => undefined, close: () => undefined });
  mouths.show(choice);
  assert.deepEqual(
    outside((ui) => ({ width: 'grow', height: 'grow', children: [mouths.layer(ui)] })),
    [],
    'the mouths',
  );
  // A zone's sign, its haul and the lantern found, in the safe area's room as the zone lays them (`ZoneStood.layer`).
  const haul = haulView({
    items: [{ name: 'Gorse Hauberk', rarity: 'Rare' }],
    vestiges: 2,
    materials: [{ name: 'Brineglass', count: 3 }],
    lantern: true,
  });
  const panels = (ui: Interface): Node => {
    const room = safeSizeOf(ui.size, ui.safe);
    const children = [signNode(onwardSign(zone, true), room), lanternNode(room), haulNode(haul, room)];
    return { width: 'grow', height: 'grow', children };
  };
  assert.deepEqual(outside(panels), [], "a zone's panels");
});

test("the dungeon's held map lays its name, its storey and its marks inside a phone's safe area", () => {
  const mark = (kind: 'player' | 'stairs', x: number, y: number, name: string | null) =>
    ({ kind, x, y, turn: 0, name, faint: false }) as const;
  const found = outside((ui) => {
    const { width, height } = ui.size;
    // As the dungeon lays it (`DungeonDrawers`): on the parchment the held map stands on this screen.
    const paper = stageOf({ width, height, band: mapBand(width, height) }).ink;
    const shown: MapShown = {
      view: { yaw: 0, pitch: Math.PI / 2, scale: 10, centre: [0, 0, 0] },
      ...{ storey: 1, playerStorey: 0, count: 3, every: false },
      marks: [mark('player', 12, 12, 'You'), mark('stairs', paper.width - 12, paper.height - 12, 'Down')],
      paper,
    };
    return paperNode(shown, 'The Charnel House of Isembard', 'Chests 2 of 5', 0);
  });
  assert.deepEqual(found, []);
});

test("held sideways the story's prompt keeps clear of the weapons and the thumb's buttons, a notch or none", () => {
  const media = globalThis.matchMedia;
  globalThis.matchMedia = ((query: string) => ({ matches: query.includes('reduce') })) as typeof matchMedia;
  try {
    onPhone(() => {
      for (const [width, height, safe] of [
        [844, 390, { top: 0, right: 47, bottom: 21, left: 47 }],
        [640, 360, { top: 0, right: 0, bottom: 0, left: 0 }],
        [932, 430, { top: 0, right: 59, bottom: 21, left: 59 }],
      ] as const)
        for (const left of [false, true]) {
          Object.assign(PHONE, { safe, left });
          const ui = laid((drawn) => phoneLessonShot(drawn, 'duel', 'Swipe to dodge'), width, height);
          const words = ui.laid.filter((each) => wordsOf([each])[0]?.startsWith('SWIPE'));
          assert.ok(words.length > 0, 'the prompt is laid');
          const presses = ui.laid.filter((each) => each.node.press || each.node.solid);
          const meets = (one: Laid, two: Laid) =>
            one.box.x < two.box.x + two.box.width &&
            two.box.x < one.box.x + one.box.width &&
            one.box.y < two.box.y + two.box.height &&
            two.box.y < one.box.y + one.box.height;
          const met = words.flatMap((word) =>
            presses.filter((press) => meets(word, press)).map((press) => press.node.id),
          );
          assert.deepEqual(met, [], `${width}x${height} (left hand: ${left})`);
        }
    });
  } finally {
    globalThis.matchMedia = media;
  }
});

test("a lesson's tracker stands at a notched phone's side held sideways, cut at its foot where it is too tall", () => {
  const media = globalThis.matchMedia;
  globalThis.matchMedia = ((query: string) => ({ matches: query.includes('reduce') })) as typeof matchMedia;
  try {
    onPhone(() => {
      for (const left of [false, true]) {
        Object.assign(PHONE, { safe: { top: 0, right: 47, bottom: 21, left: 47 }, left });
        const ui = laid((drawn) => phoneLessonShot(drawn, 'duel', 'Swipe to dodge'), 844, 390);
        const tracker = ui.laid.find((each) => each.node.id === 'hud:tracker');
        assert.ok(tracker, `the tracker is laid (left hand: ${left})`);
        const words = wordsOf(ui.laid.filter((each) => each.parent && isIn(each, tracker)));
        assert.ok(words.includes('PROLOGUE'), `its quest's name shows: ${words.join(' / ')}`);
        assert.ok(tracker.clip.height >= 72, 'and its task under it');
      }
    });
  } finally {
    globalThis.matchMedia = media;
  }
});

/** Whether `each` is laid inside `outer`. */
function isIn(each: Laid, outer: Laid): boolean {
  for (let up: Laid | null = each; up; up = up.parent) if (up === outer) return true;
  return false;
}

test("the game's frame lays its interface as a phone's: a thumb's presses and the safe area, none on a PC", () => {
  const ui = laid(() => ({}), 844, 390, 1, 2);
  onPhone(() => {
    Object.assign(PHONE, { safe: { top: 0, right: 47, bottom: 21, left: 30 } });
    phoneInterface(ui, true);
    assert.deepEqual(
      ui.safe,
      { top: 0, right: 94, bottom: 42, left: 94 },
      'in the interface pixels, both sides the wider',
    );
    assert.equal(ui.thumbs, 88);
  });
  phoneInterface(ui, false);
  assert.deepEqual([ui.safe, ui.thumbs], [{ top: 0, right: 0, bottom: 0, left: 0 }, 0]);
});
