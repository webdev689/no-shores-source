import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Laid } from '../ui/node.ts';
import { wordsOf } from '../ui/uiForTests.ts';
import { phoneLessonShot } from './phoneShots.ts';
import { drawnUi, middleOf, onPhone } from './phoneRig.test.ts';
import { TaskTracker, TRACKER_ID } from './tasks.ts';

const QUEST = { name: 'The Opening', task: 'Meet the houses', steps: [{ text: 'Hear the three houses' }] };

test('on a computer the tracker takes no press', () => {
  const tracker = new TaskTracker();
  tracker.show(QUEST, 0);
  const node = tracker.node({ width: 1280, height: 720 }, 1, true);
  assert.ok(node?.through && !node.press);
});

test("on a phone a tap on the quest's tracker folds it to its name, a finger's height, and another opens it", () => {
  const media = globalThis.matchMedia;
  globalThis.matchMedia = ((query: string) => ({ matches: query.includes('reduce') })) as typeof matchMedia;
  try {
    onPhone(() => {
      const ui = drawnUi();
      const frame = (events: Parameters<typeof ui.frame>[1] = []) => {
        ui.frame({ width: 390, height: 844, scale: 1, ratio: 1 }, events, 1 / 60);
        ui.draw(phoneLessonShot(ui, 'duel', 'Swipe to dodge'));
      };
      const tap = () => {
        const { x, y } = middleOf(ui.boxOf(TRACKER_ID));
        frame([{ kind: 'down', x, y, button: 0, touch: true, finger: 1 }]);
        frame([{ kind: 'up', x, y, button: 0, finger: 1 }]);
        frame();
        frame();
      };
      const shown = () => {
        const tracker = ui.laid.find((each) => each.node.id === TRACKER_ID);
        assert.ok(tracker, 'the tracker stands');
        return { words: wordsOf(ui.laid.filter((each) => isIn(each, tracker))), height: tracker.box.height };
      };
      for (let step = 0; step < 4; step++) frame();
      const open = shown();
      assert.ok(open.words.length > 1, `its task and steps show: ${open.words.join(' / ')}`);
      tap();
      const folded = shown();
      assert.deepEqual(folded.words, [open.words[0]], "folded, only its quest's name");
      assert.ok(folded.height >= 44 && folded.height < open.height, `a finger's height (${folded.height})`);
      tap();
      assert.deepEqual(shown().words, open.words, 'tapped again, it opens');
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
