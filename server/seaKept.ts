// The sea's islands past its room's restart. Its object holds them in memory alone, which a deploy, the object's
// eviction or a trap lets go, and a sea island's room and its dungeon open only on the sea's word on an island it holds
// (`seaIsland.ts`): so the sea stores what it keeps of them (crates/room/src/sea_islands.rs `islands_kept`) as it
// changes, and raises them again as its room opens.

/** Where the sea's islands are stored. */
const KEY = 'sea-islands';

/** The part of an object's storage the sea's islands are kept in. */
export interface IslandsStorage {
  get<T>(key: string): Promise<T | undefined>;
  put(key: string, value: string): Promise<void>;
}

/** The open sea's room, as its islands are kept: what it keeps of them as JSON (empty with no sea open), and raising
 *  those it kept before (`RoomDoor.seaIslandsKept`, `RoomDoor.raiseSeaIslands`). */
export interface KeptSea {
  seaIslandsKept(): string;
  raiseSeaIslands(kept: string): boolean;
}

/** The sea's islands, stored as they change and raised as its room opens. */
export class SeaKept {
  /** What was last stored, or raised from storage; and whether this room is the sea, which only it stores. */
  private stored = '';
  private sea = false;
  private readonly storage: IslandsStorage;
  private readonly room: KeptSea;

  constructor(storage: IslandsStorage, room: KeptSea) {
    [this.storage, this.room] = [storage, room];
  }

  /** Raises the islands stored, as the sea opens: true, so the sea opens whatever storage holds. */
  async raise(): Promise<boolean> {
    this.sea = true;
    const stored = await this.storage.get<string>(KEY).catch(() => undefined);
    if (typeof stored === 'string' && stored !== '') this.room.raiseSeaIslands(stored);
    this.stored = this.room.seaIslandsKept();
    return true;
  }

  /** Stores what the sea keeps of its islands if it has changed since last stored. */
  keep(): void {
    if (!this.sea) return;
    const kept = this.room.seaIslandsKept();
    if (kept === '' || kept === this.stored) return;
    this.stored = kept;
    // Not stored, it is tried again at the next look.
    void this.storage.put(KEY, kept).catch(() => {
      if (this.stored === kept) this.stored = '';
    });
  }
}
