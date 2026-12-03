// What a player's figure shows while working a life skill: the forge's move for the skill's tool and the frame of it.
// The axe, the pick and the sickle swing in a loop for as long as the work goes on; the rod shows a frame for each
// state of the line. Each tool is a prop layer of the move, drawn wherever the move is (cards.ts `CARRIED`). A move
// the forge does not draw whole for a dress is never shown: the figure stands as it is, as the whistle does.

export type LifeSkill = 'forestry' | 'quarrying' | 'gathering' | 'fishing';
type SwungSkill = Exclude<LifeSkill, 'fishing'>;
/** The line's states, in the order the forge draws a frame for each (angling.py `KEYS`). */
export const ROD_PHASES = ['idle', 'wind', 'fly', 'wait', 'tug', 'haul'] as const;
export type RodPhase = (typeof ROD_PHASES)[number];
/** The states in which a fish bows the rod (angling.py `BOWED`). */
const BOWED: readonly RodPhase[] = ['tug', 'haul'];

/** Each skill's move (tools/forge/tools/sprite-forge: felling.py, quarrying.py, reaping.py, angling.py) and the prop
 *  layer its tool is drawn as. */
export const SKILL_MOVES: Readonly<Record<LifeSkill, { readonly move: string; readonly prop: string }>> = {
  forestry: { move: 'fell', prop: 'prop_woodaxe' },
  quarrying: { move: 'quarry', prop: 'prop_pickaxe' },
  gathering: { move: 'reap', prop: 'prop_sickle' },
  fishing: { move: 'angle', prop: 'prop_rod' },
};
/** The seconds one swing of each swung tool takes, its move played once through. */
export const SWING_SECONDS: Readonly<Record<SwungSkill, number>> = { forestry: 1.2, quarrying: 1.2, gathering: 1 };

/** The work going on: a swung tool by the seconds it has been worked, the rod by the line's state. */
export type Working =
  { readonly skill: SwungSkill; readonly seconds: number } | { readonly skill: 'fishing'; readonly phase: RodPhase };

/** What the forge has published for the dress shown (cards.ts): whether it draws a move whole, and its frames. */
export interface ForgeMoves {
  drawsWhole(anim: string): boolean;
  frames(anim: string): number;
}

export interface SkillShown {
  readonly move: string;
  readonly frame: number;
  readonly prop: string;
}

/** The move, frame and tool a figure shows working; null where the forge does not draw the move whole for it. */
export function skillMove(working: Working, forge: ForgeMoves): SkillShown | null {
  const { move, prop } = SKILL_MOVES[working.skill];
  if (!forge.drawsWhole(move)) return null;
  const frames = forge.frames(move);
  if (working.skill === 'fishing') {
    const frame = Math.min(frames - 1, ROD_PHASES.indexOf(working.phase));
    return { move, frame, prop: BOWED.includes(working.phase) ? 'prop_rod_bent' : prop };
  }
  const swing = (working.seconds / SWING_SECONDS[working.skill]) % 1;
  return { move, frame: Math.min(frames - 1, Math.floor(swing * frames)), prop };
}
