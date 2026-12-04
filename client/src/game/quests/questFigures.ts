// What a step stands in the world for the player alone: the figure it walks (a tail's quarry, on foot) in its look,
// going or standing as the room says and facing as it sends, drawn between the room's last two words on it as other
// players are between snapshots; and the sealed crate the story's porter carries.
import { beforeCard, carriedChestProps, type EventProp } from '../../city/eventProps.ts';
import { FIGURE_STATES, type QuestFigure, type QuestState } from '../../network/questMessages.ts';
import type { FoeType } from '../../rules/roster.ts';
import { ACTOR_IDS, type Actor } from '../prologue/actors.ts';
import { walked } from './questBook.ts';
import { faceOf } from './questLooks.ts';

/** The figures' numbers among the placed figures, clear of the story's own. */
const FIGURE_IDS = ACTOR_IDS + 300;
/** The longest a figure takes from one of the room's words to the next, milliseconds: a word come later than this
 *  leaves it standing at the newer. */
const SPAN_MOST_MS = 500;
/** A figure further than this from where it was drawn as a word comes, metres, is set down there, not walked. */
const JUMP_M = 10;
/** The moves a step's figure is drawn in, warmed in the forge before they are shown. */
export const FIGURE_MOVES: readonly string[] = ['walk', 'idle'];

/** Where a figure is drawn: its feet, and the way it faces (radians). */
type Place = readonly [number, number, number, number];

/** The way from one facing to another, the short way round (radians). */
const turnOf = (from: number, to: number): number => {
  const turn = (to - from) % (2 * Math.PI);
  return turn > Math.PI ? turn - 2 * Math.PI : turn < -Math.PI ? turn + 2 * Math.PI : turn;
};

/** The figures a step walks, each drawn from where it stood as the room's newest word came to where that word puts
 *  it, over as long as the words before it took: one word behind, as other players are drawn a snapshot behind. */
export class FigureGlides {
  private glides: { readonly from: Place; readonly to: Place; readonly at: number; readonly span: number }[] = [];
  private lastAt = Number.NEGATIVE_INFINITY;

  /** The room's new word on the figures, come at `now` (milliseconds). */
  heard(figures: readonly QuestFigure[], now: number): void {
    const span = Math.min(SPAN_MOST_MS, Math.max(1, now - this.lastAt));
    this.lastAt = now;
    this.glides = figures.map((figure, index) => {
      const to: Place = [figure.x, figure.y, figure.z, figure.facing];
      const was = this.glides[index];
      const from = was ? this.drawn(was, now) : to;
      const far = Math.hypot(to[0] - from[0], to[1] - from[1]) > JUMP_M;
      return { from: far ? to : from, to, at: now, span };
    });
  }

  /** Where the figure at `index` is drawn at `now`; none for one the room has not said. */
  place(index: number, now: number): Place | null {
    const glide = this.glides[index];
    return glide ? this.drawn(glide, now) : null;
  }

  private drawn(glide: FigureGlides['glides'][number], now: number): Place {
    const share = Math.min(1, Math.max(0, (now - glide.at) / glide.span));
    const [from, to] = [glide.from, glide.to];
    return [
      from[0] + (to[0] - from[0]) * share,
      from[1] + (to[1] - from[1]) * share,
      from[2] + (to[2] - from[2]) * share,
      share >= 1 ? to[3] : from[3] + turnOf(from[3], to[3]) * share,
    ];
  }
}

/** The figures a step walks, each in its look by `roster`'s types where and facing as `placed` draws it (as the room
 *  put it, unless said), walking while it walks (a quarry that noticed the player walks back), else standing where it
 *  is (one arrived stays). A figure whose look neither the cast nor the roster holds is not drawn, nor any from a word
 *  not on the player's own character. */
export function questActors(
  state: QuestState | null | undefined,
  roster: readonly FoeType[],
  placed: (index: number, figure: QuestFigure) => Place = (_index, { x, y, z, facing }) => [x, y, z, facing],
): Actor[] {
  if (state?.claimed === false) return [];
  const walks: ReadonlySet<number> = new Set([FIGURE_STATES.walking, FIGURE_STATES.noticed]);
  return (state?.figures ?? []).flatMap((figure, index): Actor[] => {
    const face = faceOf(figure.look, roster);
    if (!face) return [];
    const [x, y, z, facing] = placed(index, figure);
    const stood = { id: FIGURE_IDS + index, ...face, x, y, z, facing };
    return [{ ...stood, anim: walks.has(figure.state) ? 'walk' : 'idle' }];
  });
}

/** The story's step whose quarry carries one of the sealed crates to the ship: the porter at Tollhaven. */
const CRATE_STEP = { quest: 'tollhaven', task: 'follow-the-porter' } as const;
/** How the porter holds his crate: its foot this far over his feet, metres, and its size a share of a chest's. */
const CRATE = { liftM: 0.75, scale: 0.5 } as const;

/** The sealed crate the quarry of the story's step `story` carries to the ship, a small chest held shut at his hands
 *  as each of `actors` is drawn for an eye at `eye`, before his figure as a carried shard is (`beforeCard`); none
 *  for any other step's figures. */
export function cratesCarried(
  story: QuestState | null | undefined,
  actors: readonly Actor[],
  eye: readonly [number, number, number],
): EventProp[] {
  const now = walked(story);
  // The figures are the story's only while its step runs: they are sent to the story's lane only then.
  const running = (story?.figures?.length ?? 0) > 0;
  if (!running || now?.quest.id !== CRATE_STEP.quest || now.task.id !== CRATE_STEP.task) return [];
  return actors.flatMap((actor) => {
    const [x, y, z] = beforeCard([actor.x, actor.y, actor.z], actor.facing, eye);
    return carriedChestProps([x, y, z + CRATE.liftM], actor.facing, CRATE.scale);
  });
}
