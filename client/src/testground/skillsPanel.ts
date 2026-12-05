// The gear panel's life skills: each skill's level as the room holds it, set anywhere from 0 to 100, and the course's
// nodes stood again once worked, to try every act at every level (`courseSkills.ts` plays them on the course). Under
// them, Explore's forest opened at any block, as the game played alone (`network/forestLink.ts`).
import { levelAt } from '../game/skills.ts';
import { FOREST_HUBS, exploreHref } from '../network/forestLink.ts';
import { ASKS, type GearAsk, type GearState } from '../network/gearMessages.ts';
import type { Node } from '../ui/node.ts';
import type { Interface } from '../ui/ui.ts';
import { field, heading, hint, labelled, press, presses, wholeIn } from './panelKit.ts';

/** The life skills by the number the room gives each. */
export const SKILL_NAMES = ['Forestry', 'Quarrying', 'Gathering', 'Fishing'] as const;

/** The highest level a life skill reaches (`skills.rs` `LEVEL_MOST`). */
const LEVEL_MOST = 100;

/** The deepest block the room lays: its depth is a u32. */
const DEPTH_MOST = 0xffff_ffff;

/** Each panel's skills' levels as their boxes last showed them: a box left as it was follows the level. */
const shownLevels = new WeakMap<Interface, number[]>();

/** The life skills' part of the panel for `gear`, its asks made through `ask`. */
export function skillsNodes(ui: Interface, gear: GearState, ask: (asked: GearAsk) => void): Node[] {
  const shown = shownLevels.get(ui) ?? [];
  shownLevels.set(ui, shown);
  const rows = SKILL_NAMES.map((name, skill): Node => {
    const id = `tg:skill:${skill}`;
    const level = levelAt(gear.standing?.skillXp[skill] ?? 0);
    const before = shown[skill];
    if (before !== undefined && ui.fieldText(id, String(level)).trim() === String(before))
      ui.setFieldText(id, String(level));
    shown[skill] = level;
    const asked = wholeIn(ui, id, level, 0, LEVEL_MOST, level);
    return labelled(`${name} ${level}`, {
      gap: 6,
      width: 'grow',
      alignY: 'center',
      children: [
        field(id, `${name}'s level to set, 0 to ${LEVEL_MOST}`, { width: 60 }),
        press(ui, `${id}:set`, 'Set', () => ask({ kind: ASKS.grantSkillLevel, column: skill, level: asked })),
      ],
    });
  });
  return [
    heading('Life skills'),
    hint('A tree, a rock, a patch of plants and a pond stand west of the start. E at one works it, the attack swings.'),
    ...rows,
    presses([press(ui, 'tg:nodes:back', 'Stand the nodes again', () => ask({ kind: ASKS.grantNodesBack }))]),
    ...exploreNodes(ui),
  ];
}

/** Explore's forest past each hub town's ride, opened at the block typed, in a new tab of the game played alone. */
function exploreNodes(ui: Interface): Node[] {
  const depth = wholeIn(ui, 'tg:forest', 1, 1, DEPTH_MOST);
  const open = (hub: string) => () => window.open(`${import.meta.env.BASE_URL}${exploreHref(hub, depth)}`, '_blank');
  return [
    heading('Explore'),
    hint('The game, played alone in a new tab, stands you in this block of the forest past the ride.'),
    labelled('Block', field('tg:forest', 'The forest block to open, 1 the first', { width: 80 })),
    presses(FOREST_HUBS.map((hub) => press(ui, `tg:forest:${hub}`, `Open ${hub}'s forest`, open(hub)))),
  ];
}
