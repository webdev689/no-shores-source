// A home or a ship's cabin while the player stands in it: what its host last said of it (its owner, who may come in,
// its pieces, the player's own purse), the visit's draft of its decorating, the piece held in the placer and where
// its ghost stands, and what E does there. The room's pieces as its host keeps them are solid; the draft's are drawn
// as they will stand but walked through until Confirm keeps them, as the room's own blocks are only the kept ones.
import type { EventProp } from '../../city/eventProps.ts';
import type { Use } from '../footGear.ts';
import { openGearWindow } from '../gearScreen.ts';
import { letGo, placingNow, startPlacing, takeNudge } from '../guild/decorPlacing.ts';
import { decoratedBy } from './decorated.ts';
import { cataloguePiece, isUnique, reachOf } from './catalogue.ts';
import { type Asked, type Placed, footprintOf, placedRefusal, storeyOf } from './decorLaw.ts';
import { DecorDraft } from './decorDraft.ts';
import { hotbar } from './decorHotbar.ts';
import { HUNG_AT_M, type Holding, mintId, nudgeStep, standAt } from './decorPlace.ts';
import { type DwellingAsk, type DwellingBlock, type DwellingView, piecesOf, wallsOf } from './dwellingKeep.ts';
import { type Dwelling, dwellingIn } from './dwellings.ts';
import { pieceProp, shellProp } from './dwellingLooks.ts';
import type { NodeInfo } from '../worldData.ts';

/** How near its door a player stands for "Leave", and near a piece to move it, metres. */
export const LEAVE_REACH_M = 2;
const PIECE_REACH_M = 2.5;
/** The ghost's wash: green where it may stand, red where not. */
const MAY: readonly [number, number, number] = [0.45, 1, 0.55];
const MAY_NOT: readonly [number, number, number] = [1, 0.4, 0.35];
/** How far past its own reach before the player a held piece's ghost stands, metres. */
const HELD_AHEAD_M = 1;

/** Where one leaving a dwelling goes back to: a node, before the door they came in by; or their ship at sea. */
export type DwellingBack =
  | { readonly node: NodeInfo; readonly stand: readonly [number, number]; readonly facing: number }
  | { readonly sea: true };

/** A way into a dwelling: which, its room, its name as the veil says it, the way back, and whether it is bought on
 *  coming in (a home's door pressed twice). */
export interface DwellingInto {
  readonly kind: 'home' | 'cabin';
  readonly key: string;
  readonly room: string;
  readonly name: string;
  readonly back: DwellingBack;
  readonly buy?: boolean;
}

/** The parts of the page a dwelling speaks through: its host's words out, the walk's course in, the player told. */
export interface DwellingParts {
  readonly say: (words: string) => void;
  readonly course: (blocks: readonly DwellingBlock[]) => void;
  readonly tell: (words: string) => void;
  readonly leave: () => void;
}

const FRESH: Holding = { turn: 0, size: 1, lift: 0, nudge: [0, 0], grid: true };

export class DwellingHere {
  readonly into: DwellingInto;
  /** Its rooms as they are built: their floors, walls and stair. */
  readonly dwelling: Dwelling;
  private readonly parts: DwellingParts;
  /** What the host last said of the dwelling; null before it has. */
  view: DwellingView | null = null;
  readonly draft = new DecorDraft([]);
  /** The host's last word to the player, and whether an ask is on its way to it. */
  said: string | null = null;
  asking = false;
  /** Where the held piece's ghost last stood, and why it may not stand there (null where it may). */
  ghost: Asked | null = null;
  refusal: string | null = null;
  private bought = false;
  /** What the placer's keys take down and copy. */
  private readonly actions = {
    takeDown: () => this.takeDown(),
    duplicate: () => this.duplicate(),
    hotbar: (slot: number) => {
      const piece = hotbar()[slot];
      if (piece) this.hold(piece);
    },
  };

  constructor(into: DwellingInto, parts: DwellingParts) {
    [this.into, this.parts, this.dwelling] = [into, parts, dwellingIn(into.kind, into.key)];
    parts.course(wallsOf(this.dwelling));
  }

  /** Words the host sent: the dwelling as it stands, its answer to an ask, or a word to the player. */
  heard(words: string): void {
    let read: { dwelling?: DwellingView; said?: string; done?: string; busy?: string };
    try {
      read = JSON.parse(words) as typeof read;
    } catch {
      return;
    }
    if (read.dwelling) this.stands(read.dwelling);
    if (read.busy !== undefined) this.parts.tell(read.busy);
    if (read.said !== undefined) [this.said, this.asking] = [read.said, false];
    if (read.said !== undefined) this.parts.tell(read.said);
    if (read.done !== undefined) [this.said, this.asking] = [null, false];
    if (read.done === 'buy') this.parts.tell('This home is yours.');
    if (read.done === 'sell') this.parts.tell('Home sold.');
  }

  /** The dwelling as its host keeps it now: the draft's unconfirmed changes stand on its pieces, which the walk
   *  stands on. The host answers an ask before it says how the dwelling stands, so this word ends any ask, one whose
   *  answer a dropped socket lost among them; another's ask kept could end one early, but in one's own home or cabin
   *  only its owner's asks are kept. */
  private stands(view: DwellingView): void {
    const first = this.view === null;
    [this.view, this.asking] = [view, false];
    this.draft.standing(view.pieces);
    this.parts.course([...wallsOf(this.dwelling), ...piecesOf(view.pieces)]);
    // Come in to buy it, it is bought once its host has said no one owns it.
    if (first && this.into.buy && !view.owned && !this.bought) {
      this.bought = true;
      this.ask({ buy: true });
    }
  }

  /** Asks the host something. */
  ask(ask: DwellingAsk): void {
    this.asking = true;
    this.parts.say(JSON.stringify(ask));
  }

  /** Confirms the draft: its difference sent as one batch. */
  confirm(): void {
    const changes = this.draft.changes();
    if (changes.length > 0) this.ask({ decor: changes });
  }

  /** Whether the player owns it and may decorate it. */
  get mine(): boolean {
    return this.view?.mine === true;
  }

  /** How many of a piece the player holds and has not yet placed in the draft. */
  ownedLeft(piece: string): number {
    const held = this.view?.purse?.furniture[piece] ?? 0;
    const kept = new Set((this.view?.pieces ?? []).map((placed) => placed.id));
    const placed = this.draft.pieces.filter((each) => each.piece === piece && !kept.has(each.id)).length;
    const taken = (this.view?.pieces ?? []).filter((each) => each.piece === piece && !this.draft.piece(each.id)).length;
    return held - placed + taken;
  }

  /** Whether another of a piece may be placed: a unique one once found, any other while one is held unplaced. */
  mayPlace(piece: string): boolean {
    return isUnique(piece) ? (this.view?.purse?.uniques ?? []).includes(piece) : this.ownedLeft(piece) > 0;
  }

  /** Holds a piece of the catalogue in the placer, a new one: one that hangs as high as it fits under the ceiling of
   *  the storey the player stands in, `HUNG_AT_M` at most. */
  hold(piece: string): void {
    const hung = cataloguePiece(piece);
    const under = storeyOf(this.dwelling.space, this.feetZ).height - (hung?.size[2] ?? 0);
    const lift = hung?.hangs ? Math.max(0, Math.min(HUNG_AT_M, Math.floor(under * 100) / 100)) : 0;
    startPlacing(this.into.room, piece, { holding: { ...FRESH, lift }, actions: this.actions });
  }

  /** Holds a placed piece of the draft to move it, lifted as it is over its storey's floor. */
  pickUp(id: string): void {
    const placed = this.draft.piece(id);
    if (!placed) return;
    const lift = placed.z - storeyOf(this.dwelling.space, placed.z).level;
    const holding = { turn: placed.turn, size: placed.size, lift, nudge: [0, 0] as const, grid: true };
    startPlacing(this.into.room, placed.piece, { holding, moving: id, actions: this.actions });
  }

  /** Each frame: the held piece's ghost stood before the player standing at `feet` facing `facing`, on the floor of
   *  the storey their feet stand at `z` in. */
  frame(feet: readonly [number, number], facing: number, z = 0): void {
    const held = placingNow();
    if (!held?.holding || held.site !== this.into.room) {
      [this.ghost, this.refusal] = [null, null];
      return;
    }
    const nudge = takeNudge();
    if (nudge) {
      const [east, south] = nudgeStep(facing, nudge.toward, nudge.step);
      const [atEast, atSouth] = held.holding.nudge;
      held.holding = { ...held.holding, nudge: [atEast + east, atSouth + south] };
    }
    const piece = cataloguePiece(held.piece);
    const ahead = (piece ? reachOf(piece) * held.holding.size : 0) + HELD_AHEAD_M;
    const aim = [feet[0] + Math.sin(facing) * ahead, feet[1] - Math.cos(facing) * ahead] as const;
    const { space } = this.dwelling;
    const storey = storeyOf(space, z);
    const spot = standAt({ ...space, floor: storey.floor }, held.piece, aim, held.holding, storey.level);
    this.ghost = { ...spot, id: held.moving ?? 'heldheld' };
    const others = this.draft.pieces.length - (held.moving ? 1 : 0);
    // Lifted or lowered out of the storey the player stands in, it would stand in another, through its floor.
    const left = storeyOf(space, spot.z).level - storey.level;
    this.refusal =
      (left > 0 ? 'It would go through the ceiling.' : left < 0 ? 'It would go through the floor.' : null) ??
      placedRefusal(space, this.ghost) ??
      (!held.moving && others >= space.cap ? `This space holds ${space.cap}.` : null) ??
      (!held.moving && !this.mayPlace(held.piece) ? 'You hold none of it.' : null);
    held.refused = this.refusal !== null;
  }

  /** Puts the held piece where its ghost stands, in the draft: a moved one let go, a new one held again for another
   *  while the player may place another (`mayPlace`). */
  place(): void {
    const held = placingNow();
    if (!held?.holding || !this.ghost || this.refusal) return;
    if (held.moving) {
      this.draft.put({ ...this.ghost, id: held.moving });
      letGo();
      return;
    }
    this.draft.put({ ...this.ghost, id: mintId() });
  }

  /** Takes the held piece down, if it is a placed one moved; else lets it go. */
  takeDown(): void {
    const held = placingNow();
    if (held?.moving) this.draft.drop(held.moving);
    letGo();
  }

  /** Copies the held placed piece where it stands and holds the copy. */
  duplicate(): void {
    const held = placingNow();
    if (!held?.moving || !this.mayPlace(held.piece)) return;
    const copy = this.draft.duplicate(held.moving, mintId());
    letGo();
    if (copy) this.pickUp(copy.id);
  }

  /** The placed piece of the draft the player faces within reach on the storey their feet stand at `z` in, if any. */
  facedPiece(feet: readonly [number, number], facing: number, z = 0): Placed | null {
    const ahead = [Math.sin(facing), -Math.cos(facing)];
    const level = storeyOf(this.dwelling.space, z).level;
    let best: Placed | null = null;
    let bestAway = PIECE_REACH_M;
    for (const placed of this.draft.pieces) {
      if (storeyOf(this.dwelling.space, placed.z).level !== level) continue;
      const [west, north, east, south] = footprintOf(placed);
      const nearest = [Math.min(east, Math.max(west, feet[0])), Math.min(south, Math.max(north, feet[1]))];
      const [toward, across] = [(nearest[0] ?? 0) - feet[0], (nearest[1] ?? 0) - feet[1]];
      const away = Math.hypot(toward, across);
      const before = away < 0.05 || (toward * (ahead[0] ?? 0) + across * (ahead[1] ?? 0)) / away > 0.5;
      if (before && away < bestAway) [best, bestAway] = [placed, away];
    }
    return best;
  }

  /** What E does where the player stands: place the held piece; at the door, Leave; facing a piece of their own
   *  dwelling, move it; anywhere else in their own, open the Decorate page. Their feet stand at `z`. */
  use(x: number, y: number, facing = this.facing, z = 0): Use | null {
    const held = placingNow();
    if (held?.holding && held.site === this.into.room) {
      const ghost = this.ghost && { at: [this.ghost.x, this.ghost.y] as const };
      return this.refusal
        ? { words: this.refusal, run: () => undefined, idle: true, ...ghost }
        : { words: `Place ${cataloguePiece(held.piece)?.name ?? 'it'}`, run: () => this.place(), ...ghost };
    }
    const [doorX, doorY] = this.dwelling.door;
    const below = storeyOf(this.dwelling.space, z).level === 0;
    if (below && Math.hypot(doorX - x, doorY - y) <= LEAVE_REACH_M)
      return { words: 'Leave', run: () => this.parts.leave(), at: [doorX, doorY] };
    if (!this.mine) return null;
    const faced = this.facedPiece([x, y], facing, z);
    if (faced)
      return {
        words: `Move ${cataloguePiece(faced.piece)?.name ?? 'it'}`,
        run: () => this.pickUp(faced.id),
        at: [faced.x, faced.y],
      };
    // Decorate is the whole room's, no one thing: its prompt alone opens it.
    return { words: 'Decorate', run: () => openGearWindow({ view: 'decorate' }) };
  }

  /** The way the player last faced, as the frame drawing them said. */
  facing = 0;
  /** How high the player's feet stood when last drawn. */
  private feetZ = 0;

  /** What the events' props drawer draws here: the room, the draft's pieces (the one held moved left out), the held
   *  piece's ghost stood before the player at `feet` facing `facing`, their feet at `z`. */
  props(_besides?: readonly EventProp[], feet?: readonly [number, number], facing = this.facing, z = 0): EventProp[] {
    [this.facing, this.feetZ] = [facing, z];
    if (feet) this.frame(feet, facing, z);
    const held = placingNow();
    const moving = held?.site === this.into.room ? held.moving : undefined;
    const pieces = this.draft.pieces.filter((placed) => placed.id !== moving).map((placed) => pieceProp(placed));
    const ghost = this.ghost ? [pieceProp(this.ghost, this.refusal ? MAY_NOT : MAY)] : [];
    return [shellProp(this.into), ...pieces, ...ghost];
  }
}

/** Each dwelling by the player on foot in it, and the one the game last drew the player in. */
const dwellings = new WeakMap<object, DwellingHere>();
let current: DwellingHere | null = null;

/** The dwelling the player stands in, if any. */
export const dwellingNow = (): DwellingHere | null => current;

/** Says the player on `foot` stands in `here`. */
export function standIn(foot: object, here: DwellingHere): void {
  dwellings.set(foot, here);
}

// The game finds the dwelling by the player on foot it draws; out of every one, a piece held in its placer is let go.
decoratedBy((foot) => {
  const here = dwellings.get(foot) ?? null;
  if (current && here !== current && placingNow()?.holding) letGo();
  current = here;
  return here;
});
