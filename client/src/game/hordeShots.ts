// Pictures of a house's quest on the HUD, headless (`tools/uiShot.mjs`), over a plain dusk in place of the world: the
// Stormcallers' quest in the tracker at each kind of step (the dead searched, a dungeon finished, a fight, its boss and
// the foes felled with the Storm); its horde lending the Storm, its wave's foes left of all counted down in the
// tracker and the ability bar whole, full and glowing unbounded; and as its last wave falls, the quest on its next
// task and the bar as the quest has earned it. Its notices are pictured with the rest (obtained.ts). The game never
// imports it.
import { AbilityBar, type AbilityState } from '../combat/abilityBar.ts';
import type { QuestState } from '../network/questMessages.ts';
import { abilityPictures } from '../player/artGlyphs.ts';
import type { Node } from '../ui/node.ts';
import type { Interface } from '../ui/ui.ts';
import { Hud } from './hud.ts';
import { QUESTS, trackedOf } from './quests/questBook.ts';

const DUSK = '#4a5662';
const STORM_ART = 1;
const HOUSE_QUEST = QUESTS.findIndex((quest) => quest.id === 'stormcallers-quest') + 1;
/** The place of the Stormcallers' task of id `id`. */
const taskOf = (id: string) => QUESTS[HOUSE_QUEST - 1]?.tasks.findIndex((task) => task.id === id) ?? -1;
const HORDE_TASK = taskOf('the-horde');

/** The Stormcallers' quest at `task`, with more of the room's word. */
const onTask = (task: number, more: Partial<QuestState> = {}): QuestState => ({
  quest: HOUSE_QUEST,
  task,
  counts: [],
  done: [0, 0, 0, 0],
  choices: [0, 0, 0],
  at: null,
  ...more,
});

/** Each shot's HUD and bar, kept across its frames. */
const kept = new Map<string, { hud: Hud; bar: AbilityBar }>();

/** The HUD of shot `name` over dusk, its tracker showing `quest`, its bar showing `bar`. */
function hordeOver(ui: Interface, name: string, quest: QuestState, state: AbilityState): Node {
  let shot = kept.get(name);
  if (!shot) {
    shot = { hud: new Hud(), bar: new AbilityBar(abilityPictures) };
    shot.hud.veil(null);
    shot.hud.place('A glade', 'Underbough');
    kept.set(name, shot);
  }
  const { hud, bar } = shot;
  hud.tasks.show(trackedOf(quest));
  bar.update(state, 1 / 60);
  return {
    width: 'grow',
    height: 'grow',
    fill: DUSK,
    children: [
      hud.node(ui),
      {
        width: 'grow',
        height: 'grow',
        float: { to: 'screen' },
        alignX: 'center',
        alignY: 'end',
        padding: [0, 0, 24, 0],
        children: [bar.node(false)],
      },
    ],
  };
}

/** The horde lending the Storm: 2 of its wave's 4 foes left, every ability lit and full. */
export function hordeRunningShot(ui: Interface): Node {
  const quest = onTask(HORDE_TASK, { horde: { left: 2, all: 4 } });
  const state = { art: STORM_ART, animaShare: 1, tenets: [1, 1] as const, earned: 0b111, unbounded: true };
  return hordeOver(ui, 'running', quest, state);
}

/** The horde fallen: the quest on its next task, the Storm bound again, its unearned Tenets locked once more. */
export function hordeBoundShot(ui: Interface): Node {
  const quest = onTask(HORDE_TASK + 1);
  const state = { art: STORM_ART, animaShare: 1, tenets: [1, 1] as const, earned: 0b001 };
  return hordeOver(ui, 'bound', quest, state);
}

/** The Storm worn with its Art earned and its first Tenet, as the quest has it past its first boss. */
const WORN = { art: STORM_ART, animaShare: 0.6, tenets: [1, 1] as const, earned: 0b011 };
/** The tracker at the Stormcallers' task `id`, `counts` of its goal counted, the Storm worn as `state`. */
const stepShot =
  (id: string, counts: number[], state: AbilityState = WORN) =>
  (ui: Interface): Node =>
    hordeOver(ui, id, onTask(taskOf(id), { counts }), state);

/** One of three dead searched; a dungeon to finish; the camp's fight; its boss; 6 of 15 foes felled with the Storm. */
export const deadSearchedShot = stepShot('search-the-dead', [1], { ...WORN, earned: 0 });
export const dungeonStepShot = stepShot('wake-the-art', [0], { ...WORN, earned: 0 });
export const fightStepShot = stepShot('first-fight-1', [0], { ...WORN, earned: 0b001 });
export const bossStepShot = stepShot('first-boss', [0], { ...WORN, earned: 0b001 });
export const artKillsShot = stepShot('fell-with-the-art', [6]);
