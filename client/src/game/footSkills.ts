// The life skills on foot: an act at a node (`footAct.ts`) and the rod at the water (`fishing/footFishing.ts`). Each
// frame the act is stepped and the rod offered, their tools put in the hands of the figure and the first person, and
// their marks handed to the frame. Use held through an act is the act's until it is let go, so a reap held to its end
// casts no line after it.
import type { Fighting } from '../combat/fighting.ts';
import { screenMuzzle } from '../combat/tracers.ts';
import { EVENT } from '../combat/cues.ts';
import type { HeardSound } from '../combat/worldSounds.ts';
import type { FightEvent, SeenPlayer } from '../network/messages.ts';
import type { Orbit } from '../editor/orbit.ts';
import type { OtherPlayers } from '../player/others.ts';
import type { Walker } from '../player/walker.ts';
import type { CombatRules } from '../rules/combatRules.ts';
import { type ActFrame, type ActGround, FootAct } from './footAct.ts';
import type { Use } from './footGear.ts';
import { type AnglerHere, FootFishing } from './fishing/footFishing.ts';
import { type ForgeMoves, SKILL_MOVES, workBeats } from './skillMoves.ts';
import { SKILLS } from './skills/nodeShapes.ts';
import { ACT_SOUNDS } from './skills/skillAct.ts';

type Point = readonly [number, number, number];

export class FootSkills {
  readonly act: FootAct;
  /** The rod at the water: E casts where the room would take it. */
  readonly fishing: FootFishing;
  /** Whether Use, held through an act, is still held since. */
  private heldThrough = false;
  /** Each other player at work, by their number: the seconds into it when last heard. */
  private othersWorked = new Map<number, number>();

  constructor(fight: Fighting, combat: CombatRules) {
    this.act = new FootAct((asked) => fight.askGear(asked));
    this.fishing = new FootFishing(combat);
    fight.angling = this.fishing;
  }

  /** Whether an act holds the hands: the weapon put away, and no press draws it. */
  get working(): boolean {
    return this.act.flow.working;
  }

  /** One frame of the act at a node, its tool in the figure's hands as `moves` draws it. */
  work(frame: ActFrame, ground: ActGround, walker: Walker, moves: ForgeMoves): void {
    this.act.frame(frame, ground);
    walker.tool = this.act.held(moves);
  }

  /** What E offers where the player stands: the rod's cast or its line before `other`, as `FootFishing.frame` judges,
   *  and nothing while an act is under way; the rod in the figure's hands while a line is out. */
  offer(
    here: Omit<AnglerHere, 'held'>,
    held: boolean,
    other: Use | null,
    walker: Walker,
    moves: ForgeMoves,
  ): Use | null {
    this.heldThrough = held && (this.heldThrough || this.act.flow.node !== null);
    const fished = this.fishing.frame({ ...here, held: held && !this.heldThrough }, other);
    walker.rod = this.fishing.held(moves);
    return this.act.using(fished);
  }

  /** What the work and every line near sounded this frame, once `marks` has drawn them, and each other player working
   *  a node since last asked, heard where their figure stands: each blow it is seen swinging (`workBeats`), and the
   *  tree creaking and the act done as the room tells them (`events`), on the cues the player's own play. */
  heard(
    players: Pick<OtherPlayers, 'placed' | 'workedFor'>,
    fight: { readonly player: number; readonly others: ReadonlyMap<number, SeenPlayer> },
    events: readonly FightEvent[],
  ): HeardSound[] {
    const heard: HeardSound[] = [...this.act.drawn.heard, ...this.fishing.sounds];
    const seen = fight.others;
    const worked = new Map<number, number>();
    for (const [player, figure] of players.placed) {
      const skill = SKILLS[seen.get(player)?.work ?? -1];
      const seconds = players.workedFor(player);
      if (!skill || skill === 'fishing' || seconds === null || figure.anim !== SKILL_MOVES[skill].move) continue;
      for (const beat of workBeats(skill, this.othersWorked.get(player) ?? null, seconds)) {
        const cue = ACT_SOUNDS[skill][beat];
        if (cue) heard.push({ cue, at: [figure.x, figure.y, figure.z] });
      }
      worked.set(player, seconds);
    }
    this.othersWorked = worked;
    for (const event of events) {
      const done = event.kind === EVENT.worked;
      if ((!done && event.kind !== EVENT.creaked) || event.striker === fight.player) continue;
      const [skill, figure] = [SKILLS[event.amount], players.placed.get(event.striker)];
      const cue = skill && skill !== 'fishing' ? ACT_SOUNDS[skill][done ? 'done' : 'creak'] : null;
      if (cue && figure) heard.push({ cue, at: [figure.x, figure.y, figure.z] });
    }
    return heard;
  }

  /** The marks of the work and of every line near, seen from `eye` at `now` (`FootFishing.marks`). In the first person
   *  (`hands` the view the hands are drawn in) the player's own line is tied where the hand draws the rod's tip, as a
   *  shot leaves the muzzle drawn. */
  marks(
    eye: Point,
    now: number,
    ground: (x: number, y: number) => number | null,
    hands: { readonly orbit: Orbit; readonly aspect: number } | null,
  ): number[] {
    const tipAt = hands && ((tip: readonly [number, number]) => screenMuzzle(hands.orbit, hands.aspect, tip));
    return [...this.act.drawn.marks, ...this.fishing.marks(eye, now, ground, tipAt)];
  }
}
