import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ASKS, type GearAsk, type GearState } from '../network/gearMessages.ts';
import { glyphDrawn } from '../ui/glyphs.ts';
import { layout } from '../ui/layout.ts';
import type { Node } from '../ui/node.ts';
import { QuadList } from '../ui/quads.ts';
import { type Face, widthOf } from '../ui/text.ts';
import { Interface } from '../ui/ui.ts';
import type { UiRenderer } from '../ui/uiRenderer.ts';
import { skillsNodes } from './skillsPanel.ts';

const block = glyphDrawn({ rows: ['#'], advance: 600 });
const face: Face = { glyph: () => block };
const VIEW = { width: 600, height: 2000, scale: 1 };
const renderer = () =>
  ({
    face,
    quads: new QuadList(),
    tileTexels: () => null,
    glyphTexels: () => null,
    picture: () => undefined,
    measure: (words: string, size: number) => widthOf(face, words, size),
  }) as unknown as UiRenderer;

/** The panel with Forestry at `forestry` XP, the level typed for it (none: left as laid at `before` XP), and Set
 *  pressed: what it asked of the room. */
function setForestry(typed: string | null, forestry = 0, before = forestry): GearAsk[] {
  const ui = new Interface(renderer());
  const asked: GearAsk[] = [];
  const skillXp = [before, 0, 0, 0];
  const gear = { standing: { skillXp } } as unknown as GearState;
  const build = (): Node => ({ direction: 'column', children: skillsNodes(ui, gear, (ask) => asked.push(ask)) });
  if (typed !== null) ui.setFieldText('tg:skill:0', typed);
  ui.frame(VIEW, [], 0.016);
  ui.draw(build());
  skillXp[0] = forestry;
  ui.frame(VIEW, [], 0.016);
  const root = build();
  ui.draw(root);
  const laid = layout(root, { x: 0, y: 0, ...VIEW }, { face, scrollOf: () => 0 });
  const box = laid.find((each) => each.node.id === 'tg:skill:0:set')?.box;
  assert.ok(box, 'Set is laid');
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  ui.frame(
    VIEW,
    [
      { kind: 'down', x, y, button: 0 },
      { kind: 'up', x, y, button: 0 },
    ],
    0.016,
  );
  ui.draw(build());
  return asked;
}

test("the Skills panel sets a skill's level as typed, held to 0 to 100, and its own level for words", () => {
  assert.deepEqual(setForestry('57'), [{ kind: ASKS.grantSkillLevel, column: 0, level: 57 }]);
  assert.deepEqual(setForestry('250'), [{ kind: ASKS.grantSkillLevel, column: 0, level: 100 }], 'at most 100');
  assert.deepEqual(setForestry('-3'), [{ kind: ASKS.grantSkillLevel, column: 0, level: 0 }], 'at least 0');
  assert.deepEqual(setForestry('lots', 1000), [{ kind: ASKS.grantSkillLevel, column: 0, level: 10 }], 'its own: 10');
  for (const typed of ['1e2', '0x10', '64.5'])
    assert.deepEqual(setForestry(typed, 1000), [{ kind: ASKS.grantSkillLevel, column: 0, level: 10 }], typed);
});

test("a level box left as laid follows the skill's level, so Set without typing keeps the XP gained", () => {
  assert.deepEqual(setForestry(null, 1210, 1000), [{ kind: ASKS.grantSkillLevel, column: 0, level: 11 }], 'at 11');
  assert.deepEqual(setForestry('40', 1210, 1000), [{ kind: ASKS.grantSkillLevel, column: 0, level: 40 }], 'typed');
});
