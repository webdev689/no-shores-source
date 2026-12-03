// A forest block's dead as the page shows them (crates/room `forest_dead.rs`): each lying where it fell, posed with the
// forge's `fallen` move and dressed as townsfolk are, from the number its look is drawn from. E beside a body with a
// note reads it, its words in a panel high in the view while the player stands by, and the room is told, as reading
// one may begin a questline. The questline under way shows in the tracker, its marked body lying in its block for its
// reader alone, and the compass points at its body or cache there. A body to search, the marked body and the cache are
// the room's finds, searched and opened as any (`finds.ts`).
import notesFile from '../../../../content/explore/notes.json' with { type: 'json' };
import { randomFromSeed } from '../../models/random.ts';
import { ASKS, type GearAsk } from '../../network/gearMessages.ts';
import type { ForestQuestState } from '../../network/forestMessages.ts';
import type { Placed } from '../../player/figures.ts';
import type { ForestDead, ForestTract } from '../../rules/forestRules.ts';
import type { Node } from '../../ui/node.ts';
import { safeSizeOf } from '../../ui/safeArea.ts';
import type { Interface } from '../../ui/ui.ts';
import type { Use } from '../footGear.ts';
import { nextOtherId } from '../footRoom.ts';
import { INK, label, sizesOf, words } from '../gearNodes.ts';
import type { Quest } from '../tasks.ts';
import { dressOf } from '../townsfolk.ts';

/** How near a body its note is read from, metres, as the room reads it (`NOTE_REACH_M`); and how far off the note is
 *  put down again. */
export const NOTE_REACH_M = 2.5;
const PUT_DOWN_M = NOTE_REACH_M + 1;
/** How many blocks deeper than its note a questline's marked body lies, and its cache (gear `forest_week.rs`). */
export const MARKED_DEEPER = 2;
export const CACHE_DEEPER = 4;
/** How wide the note's panel stands at most, and its least room from the view's edges, CSS pixels. */
const PANEL_WIDE = 320;
const EDGE = 16;

const NOTES: readonly string[] = notesFile.notes;

/** A note's words by its place among the notes; none for a place the file has not. */
export const noteWords = (note: number): string | null => NOTES[note] ?? null;

/** The note beside a body within reach of (x, y), the nearest: its place among the block's dead; none out of reach. */
export function noteAt(dead: readonly ForestDead[], x: number, y: number): number | null {
  let [best, nearest] = [null as number | null, NOTE_REACH_M];
  for (const [index, body] of dead.entries()) {
    const off = Math.hypot(body.at[0] - x, body.at[1] - y);
    if (body.kind === 'note' && off <= nearest) [best, nearest] = [index, off];
  }
  return best;
}

/** The depth of the block a questline's step stands in. */
export const questlineAt = (quest: ForestQuestState): number =>
  quest.from + (quest.step === 'marked' ? MARKED_DEEPER : CACHE_DEEPER);

/** A questline as the tracker shows it, in a block of its forest's week at `depth`: reaching its step's depth, then
 *  searching the marked body or opening the cache. */
export function questlineTracker(quest: ForestQuestState, depth: number): Quest {
  const stands = questlineAt(quest);
  const marked = quest.step === 'marked';
  return {
    name: 'Questline',
    task: marked ? 'The marked body' : 'The cache',
    steps: [
      { text: `Reach depth ${stands}`, done: depth === stands },
      { text: marked ? 'Search the marked body' : 'Open the cache' },
    ],
  };
}

/** A note's panel, high in the middle of the view, through which the world is still played. */
export function noteNode(said: string, view: { readonly width: number; readonly height: number }): Node {
  const size = sizesOf(view.width, view.height, 1).label;
  return {
    id: 'forest-note',
    role: 'panel',
    through: true,
    direction: 'column',
    gap: 6,
    padding: [10, 16],
    width: Math.min(PANEL_WIDE, view.width - 2 * EDGE),
    float: { to: 'safe', at: [0.5, 0.16], anchor: [0.5, 0] },
    children: [label('A note', size), words(said, size, INK.word, { wrap: true })],
  };
}

/** A body as the page draws it: lying where it fell, its dress drawn from its look. */
function figureOf({ at, facing, look }: Pick<ForestDead, 'at' | 'facing' | 'look'>, z: number): Placed {
  const dress = dressOf(look, randomFromSeed(look).next);
  return { id: nextOtherId(), x: at[0], y: at[1], z, facing, dress, anim: 'fallen', frame: 0, spin: false };
}

/** Where a block stands, as the dead are shown in it: its tract, depth, hub town and week. */
export interface DeadBlock {
  readonly tract: ForestTract;
  readonly depth: number;
  readonly hub: string;
  readonly week: number;
}

/** The dead shown in the block stood in: laid among a foot's folk once, the marked body as the questline says. */
export class ForestDeadShown {
  private laid: { readonly folk: Placed[]; readonly figures: Placed[]; marked: Placed | null } | null = null;
  private reading: { readonly note: number; readonly at: readonly [number, number] } | null = null;

  private readonly forget: (id: number) => void;

  constructor(forget: (id: number) => void) {
    this.forget = forget;
  }

  /** The questline under way in this block's forest's week; none for another's. */
  private questHere(block: DeadBlock, quest: ForestQuestState | null | undefined): ForestQuestState | null {
    return quest && quest.hub === block.hub && quest.week === block.week ? quest : null;
  }

  /** Each frame in a block: its dead laid among `folk` (a new foot's anew), the questline's marked body lying in its
   *  block while the questline is under way, and the note put down once the player walks off from it. */
  frame(
    folk: Placed[],
    block: DeadBlock,
    quest: ForestQuestState | null | undefined,
    [x, y]: readonly [number, number],
    groundAt: (x: number, y: number) => number,
  ): void {
    if (this.laid?.folk !== folk) {
      this.leave();
      const figures = block.tract.dead.map((body) => figureOf(body, groundAt(body.at[0], body.at[1])));
      folk.push(...figures);
      this.laid = { folk, figures, marked: null };
    }
    const line = this.questHere(block, quest);
    const marks = line !== null && line.from + MARKED_DEEPER === block.depth;
    const laid = this.laid;
    if (marks && !laid.marked) {
      // The marked body's look is its block's own, the same each time it lies there.
      const [east, south] = block.tract.marks.body;
      const look = block.depth * 7919 + line.from;
      laid.marked = figureOf({ at: [east, south], facing: 0, look }, groundAt(east, south));
      folk.push(laid.marked);
    } else if (!marks && laid.marked) {
      this.drop(laid.marked);
      laid.marked = null;
    }
    if (this.reading && Math.hypot(this.reading.at[0] - x, this.reading.at[1] - y) > PUT_DOWN_M) this.reading = null;
  }

  /** Takes the dead away from the foot they were laid among, as the player leaves the block. */
  leave(): void {
    for (const one of [...(this.laid?.figures ?? []), ...(this.laid?.marked ? [this.laid.marked] : [])]) this.drop(one);
    [this.laid, this.reading] = [null, null];
  }

  private drop(one: Placed): void {
    const folk = this.laid?.folk;
    if (folk && folk.includes(one)) folk.splice(folk.indexOf(one), 1);
    this.forget(one.id);
  }

  /** What E does beside a body with a note: reads it, the room told; put down again while it is read. */
  use(block: DeadBlock, x: number, y: number, ask: (asked: GearAsk) => void): Use | null {
    const note = noteAt(block.tract.dead, x, y);
    const body = note === null ? undefined : block.tract.dead[note];
    if (note === null || !body || noteWords(body.note) === null) return null;
    if (this.reading?.note === note)
      return { words: 'Put the note down', run: () => void (this.reading = null), at: body.at };
    const read = () => {
      this.reading = { note, at: body.at };
      ask({ kind: ASKS.forestRead, node: note });
    };
    return { words: 'Read the note', run: read, at: body.at };
  }

  /** The note read, in its panel; none while none is. */
  layer(ui: Interface, block: DeadBlock): Node | null {
    const said = this.reading && noteWords(block.tract.dead[this.reading.note]?.note ?? -1);
    if (!said) return null;
    return { width: 'grow', height: 'grow', children: [noteNode(said, safeSizeOf(ui.size, ui.safe))] };
  }

  /** The questline under way, while in a block of its forest's week. */
  tracker(block: DeadBlock, quest: ForestQuestState | null | undefined): Quest | null {
    const line = this.questHere(block, quest);
    return line && questlineTracker(line, block.depth);
  }

  /** Where the compass points in a block: at the questline's marked body or cache, where its step stands here. */
  waypoint(block: DeadBlock, quest: ForestQuestState | null | undefined): readonly [number, number] | null {
    const line = this.questHere(block, quest);
    if (!line || questlineAt(line) !== block.depth) return null;
    return line.step === 'marked' ? block.tract.marks.body : block.tract.marks.cache;
  }
}
