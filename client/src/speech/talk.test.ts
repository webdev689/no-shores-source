import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Stack } from '../ui/stack.ts';
import { fakeInterface, wordsOf } from '../ui/uiForTests.ts';
import type { UiEvent } from '../ui/ui.ts';
import type { Cast, Line } from './cast.ts';
import { DialogueBox, continueDialogue, dialogueChoosing, dialogueWaits } from './dialogue.ts';
import { replyId } from './replies.ts';
import { type Talk, playTalk, talksOf } from './talk.ts';

const CAST: Cast = {
  speakers: { guide: { name: 'Guide', voice: 'low', colour: null } },
  voices: { low: { pitchHz: 120, spreadHz: 10, muffleHz: 1400, volume: 0.3, syllableS: 0.1 } },
};
const say = (words: string): Line => ({ who: 'guide', say: words });
const SCENES: Record<string, readonly Line[]> = {
  ask: [say('Ask, then.')],
  why: [say('Because of the tide.'), say('Ask again.')],
  where: [say('North.')],
  bye: [say('Go well.')],
};
const STORY = {
  scenes: SCENES,
  talks: {
    meet: {
      reel: 'world',
      ask: 'ask',
      replies: [
        { kind: 'details', say: 'Why?', scene: 'why' },
        { kind: 'seek', say: 'Where?', scene: 'where' },
        { kind: 'carry', say: 'Enough.', scene: 'bye', ends: true },
      ],
    },
  },
};

/** The box laid in a fake interface, each frame stepped `seconds` on: what the screen shows, and a way to click. */
function staged() {
  const stack = new Stack();
  const { ui, step } = fakeInterface();
  let syllables = 0;
  const box = new DialogueBox(stack, () => {
    syllables += 1;
    return null;
  });
  const frame = (events: UiEvent[] = [], seconds = 0.05) => {
    box.frame(seconds);
    step(() => stack.node(ui), events, seconds);
  };
  const shown = () => {
    frame();
    return wordsOf(ui.laid);
  };
  /** Presses Continue as the lines type and stand, until the replies are listed or nothing is said. */
  const typeOn = () => {
    for (let step = 0; step < 200 && !dialogueChoosing() && dialogueWaits(); step++) {
      frame();
      if (!dialogueChoosing()) continueDialogue();
    }
  };
  return { ui, box, frame, shown, typeOn, syllables: () => syllables };
}

/** Lets the talk's promises run on to its next scene. */
const settle = () => new Promise<void>((resolve) => setImmediate(resolve));

test('a talk plays its reel first, waits for it, then lists the replies under the last line, unvoiced', async () => {
  const talk = talksOf(STORY, SCENES).meet as Talk;
  const { box, frame, shown, syllables } = staged();
  let reelEnds: () => void = () => undefined;
  const reels: string[] = [];
  const ended = playTalk(talk, box, CAST, SCENES, (key) => {
    reels.push(key);
    return new Promise((resolve) => (reelEnds = resolve));
  });
  assert.deepEqual(reels, ['world']);
  assert.deepEqual(shown(), [], 'nothing said while the reel plays');
  reelEnds();
  await settle();
  for (let step = 0; step < 60; step++) frame();
  const voiced = syllables();
  assert.ok(voiced > 0, 'the line is heard');
  assert.equal(dialogueChoosing(), true);
  const words = shown();
  assert.ok(words.includes('Ask, then.'), 'the line stands');
  for (const reply of ['Why?', 'Where?', 'Enough.']) assert.ok(words.includes(reply), reply);
  for (let step = 0; step < 100; step++) frame();
  assert.equal(syllables(), voiced, 'a reply is the player’s choice, never voiced');
  box.skip();
  await ended;
  box.remove();
});

test('each answer returns to the replies, the asked shown asked, until carry on ends the talk', async () => {
  const talk = talksOf(STORY, SCENES).meet as Talk;
  const { ui, box, frame, typeOn } = staged();
  const ended = playTalk(talk, box, CAST, SCENES);
  let over = false;
  void ended.then(() => (over = true));
  await settle();
  typeOn();
  assert.equal(box.key('1'), true, 'the number picks Why?');
  await settle();
  typeOn();
  frame();
  const faded = ui.laid.find((each) => each.node.id === replyId(0));
  assert.ok(faded && faded.fade < 1, 'Why? is shown asked');
  assert.ok(ui.laid.find((each) => each.node.id === replyId(1))?.node.fill, 'the choice moved on to Where?');
  // The pointer presses the third, carry on.
  const row = ui.boxOf(replyId(2));
  assert.ok(row);
  const [x, y] = [row.x + 4, row.y + 4];
  frame([
    { kind: 'down', x, y, button: 0 },
    { kind: 'up', x, y, button: 0 },
  ]);
  frame();
  await settle();
  assert.equal(dialogueChoosing(), false);
  typeOn();
  for (let step = 0; step < 100 && !over; step++) {
    frame();
    if (dialogueWaits()) continueDialogue();
    await settle();
  }
  assert.equal(over, true, 'carry on’s scene said, the talk is over');
  box.remove();
});

test('under Auto the replies still wait; the keys walk them, kept within the list, and Continue picks', async () => {
  const { box, frame } = staged();
  const replies = [
    { say: 'Why?', asked: false },
    { say: 'Enough.', asked: false },
  ];
  const picked = box.choose([say('Well?')], CAST, replies, { auto: true });
  for (let step = 0; step < 200; step++) frame();
  assert.equal(dialogueChoosing(), true, 'never moved on by itself');
  assert.equal(box.key('arrowup'), true);
  assert.equal(box.key('s'), true);
  assert.equal(box.key('arrowdown'), true, 'kept on the last');
  assert.equal(box.key('3'), false, 'no third reply');
  assert.equal(box.key('e'), false);
  continueDialogue();
  assert.equal(await picked, 1);
  assert.equal(dialogueChoosing(), false);
  box.remove();
});

test('a pointer resting over a reply as they are listed leaves the choice on the first not yet asked', async () => {
  const { ui, box, frame } = staged();
  const replies = [
    { say: 'Why?', asked: true },
    { say: 'Where?', asked: false },
    { say: 'Enough.', asked: false },
  ];
  const picked = box.choose([say('Well?')], CAST, replies);
  box.advance();
  frame();
  const row = ui.boxOf(replyId(0));
  assert.ok(row);
  // The pointer lies where the first row is drawn, as the replies are listed again.
  box.skip();
  frame([{ kind: 'pointer', x: row.x + 4, y: row.y + 4 }]);
  const again = box.choose([say('Well?')], CAST, replies);
  box.advance();
  for (let step = 0; step < 3; step++) frame();
  continueDialogue();
  assert.equal(await again, 1, 'not the asked row the pointer rests on');
  assert.equal(await picked, null);
  const moved = box.choose([say('Well?')], CAST, replies);
  box.advance();
  frame();
  frame([{ kind: 'pointer', x: row.x + 6, y: row.y + 4 }]);
  frame();
  continueDialogue();
  assert.equal(await moved, 0, 'a pointer that moves chooses');
  box.remove();
});

test('a talk the story cannot play is refused as the dialogue check refuses it', () => {
  const talk = (more: object) => ({ scenes: SCENES, talks: { meet: { ask: 'ask', ...more } } });
  const carry = { kind: 'carry', say: 'Go.', scene: 'bye', ends: true };
  const seek = { kind: 'seek', say: 'Where?', scene: 'where' };
  assert.deepEqual(talksOf({ scenes: SCENES }, SCENES), {}, 'a file with no talks');
  const none = { ...SCENES, none: [] };
  assert.throws(() => talksOf(talk({ replies: [{ ...seek, scene: 'none' }, carry] }), none), /no scene "none"/);
  for (const [broken, why] of [
    [talk({ replies: [carry] }), /lists 2 to 4/],
    [talk({ replies: [carry, seek] }), /listed last/],
    [talk({ replies: [carry, carry, carry] }), /listed last/],
    [talk({ replies: [seek, { ...seek, kind: 'shout' }] }), /kind "shout"/],
    [talk({ replies: [{ ...seek, scene: 'gone' }, carry] }), /no scene "gone"/],
    [talk({ replies: [{ ...seek, ends: true }, carry] }), /only carry on/],
    [talk({ replies: [{ ...seek, say: ' ' }, carry] }), /needs words/],
    [{ scenes: SCENES, talks: { meet: { ask: 'gone', replies: [seek, carry] } } }, /no scene "gone"/],
    [{ scenes: SCENES, talks: [] }, /not an object/],
  ] as const)
    assert.throws(() => talksOf(broken, SCENES), why);
});
