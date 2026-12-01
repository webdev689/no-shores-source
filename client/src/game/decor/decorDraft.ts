import { type Asked, type Change, type Placed, type Settled, type Space, decorPrice, settleBatch } from './decorLaw.ts';
import { cataloguePiece } from './catalogue.ts';

/**
 * A visit's decorating, held on the page until it is confirmed: pieces put, moved, copied and taken down change only
 * the draft, drawn as it stands; Confirm sends its difference from what the space last held as one batch, all of it
 * or none; Discard puts the draft back as the space stands. A piece put and taken down again is no change, and one
 * changed many times is its last state, as DFO's draft was.
 */
export class DecorDraft {
  /** The pieces as the space last held them, and as the draft holds them, by id. */
  private kept: ReadonlyMap<string, Placed>;
  private readonly held = new Map<string, Placed>();

  constructor(standing: readonly Placed[]) {
    this.kept = new Map(standing.map((placed) => [placed.id, placed]));
    this.discard();
  }

  /** The pieces as the draft holds them, the space's order first. */
  get pieces(): readonly Placed[] {
    return [...this.held.values()];
  }

  /** A piece of the draft by its id. */
  piece(id: string): Placed | undefined {
    return this.held.get(id);
  }

  /** Puts a piece: a new one, or one already standing moved, turned or sized. What it costs is the law's to say; a
   *  new one bought shows its price meanwhile. */
  put(asked: Asked): void {
    const was = this.held.get(asked.id) ?? this.kept.get(asked.id);
    const owned = was ? was.owned === true : asked.owned === true;
    const paid = owned
      ? 0
      : was && was.size === asked.size
        ? was.paid
        : decorPrice(cataloguePiece(asked.piece), asked.size);
    const look = askedOf({ ...asked, owned: false, paid });
    this.held.set(asked.id, { ...look, paid, ...(owned ? { owned: true } : {}) });
  }

  /** Takes a piece down. */
  drop(id: string): void {
    this.held.delete(id);
  }

  /** A copy of a piece under a new id, bought whatever the piece was, standing where it does until moved. */
  duplicate(id: string, newId: string): Placed | undefined {
    const found = this.held.get(id);
    if (!found) return undefined;
    this.put({ ...found, owned: false, id: newId });
    return this.held.get(newId);
  }

  /** The draft's difference from what the space holds: each piece put or changed, then each taken down. */
  changes(): Change[] {
    const puts: Change[] = [];
    for (const [id, now] of this.held) {
      const was = this.kept.get(id);
      if (was && same(was, now)) continue;
      puts.push({ put: askedOf(now) });
    }
    const drops: Change[] = [...this.kept.keys()].filter((id) => !this.held.has(id)).map((id) => ({ drop: id }));
    return [...puts, ...drops];
  }

  /** What Confirm would do in `space`: the law's word on the difference, or null for none. */
  settled(space: Space): Settled | { readonly refusal: string } | null {
    const changes = this.changes();
    return changes.length ? settleBatch(space, [...this.kept.values()], changes) : null;
  }

  /** Puts the draft back as the space holds it. */
  discard(): void {
    this.held.clear();
    for (const [id, placed] of this.kept) this.held.set(id, placed);
  }

  /** The space as it now stands, after a Confirm, another's ask or a rejoin: the draft's own changes not yet kept
   *  stand on it, those it now holds no longer changes. */
  standing(pieces: readonly Placed[]): void {
    const puts = [...this.held.values()].filter((now) => {
      const was = this.kept.get(now.id);
      return !was || !same(was, now);
    });
    const drops = [...this.kept.keys()].filter((id) => !this.held.has(id));
    const had = this.kept;
    this.kept = new Map(pieces.map((placed) => [placed.id, placed]));
    this.discard();
    for (const placed of puts) {
      const kept = this.kept.get(placed.id);
      // A piece moved that the space no longer holds is gone, never put again as a new one.
      if (kept ? !same(kept, placed) : !had.has(placed.id)) this.held.set(placed.id, placed);
    }
    for (const id of drops) this.held.delete(id);
  }
}

/** A piece as a batch asks for it: what it paid left to the law. */
function askedOf(placed: Placed): Asked {
  const { id, piece, x, y, z, turn, size } = placed;
  return { id, piece, x, y, z, turn, size, ...(placed.owned ? { owned: true } : {}) };
}

/** Whether two pieces stand alike. */
function same(one: Placed, two: Placed): boolean {
  const fields = ['piece', 'x', 'y', 'z', 'turn', 'size'] as const;
  return fields.every((field) => one[field] === two[field]);
}
