/**
 * The host's side of a home's room (`home-<house>-<id>`) or a ship's cabin's (`cabin-<owner>`): it reads the dwelling
 * from the accounts (its pieces, who owns a home, who may come in; a cabin's owner is in its name), stands each piece
 * as a block, and answers its players' asks in JSON words over their sockets (`dwellingKeep.ts`), every ask answered.
 * An ask is settled on the asker's character by the room, all of it or none, then kept at the accounts in one batch
 * with the character as it stands after paying (`homes.ts`): the home's row, the pieces and the Aurem are kept
 * together or not at all, and only a batch not kept is given back in the room. Two players buying one home at once
 * never both have it, and no crash or lost answer pays for a change twice or keeps one unpaid.
 */

import type { Characters } from './accounts/characters.ts';
import type { DwellingChange } from './accounts/homes.ts';
import type { Keep } from './keeping.ts';
import { cataloguePiece } from '../client/src/game/decor/catalogue.ts';
import type { Placed } from '../client/src/game/decor/decorLaw.ts';
import {
  type DwellingAsk,
  type DwellingBlock,
  type Judged,
  type Kept,
  type Purse,
  askOf,
  judge,
  piecesOf,
  wallsOf,
  undone,
  unsettledWords,
  viewOf,
} from '../client/src/game/decor/dwellingKeep.ts';
import { type Entry, dwellingIn, dwellingOf } from '../client/src/game/decor/dwellings.ts';
import type { RoomDoor } from './roomDoor.ts';
import { seaRoom } from './roomNames.ts';

/** What the host asks of the accounts. */
export type DwellingAccounts = Pick<Characters, 'home' | 'dwelling' | 'settleDwelling' | 'companions' | 'guild'>;

/** What the host needs of the room it runs in. */
export interface DwellingParts {
  readonly name: string;
  readonly room: Pick<
    RoomDoor,
    'dwellingPurse' | 'dwellingSettle' | 'standBlock' | 'takeBlock' | 'open' | 'makeDwelling'
  >;
  readonly accounts: DwellingAccounts;
  /** Sends words to a player, if they are still here. */
  readonly send: (player: number, words: string) => void;
  /** Saves a player's character in one call with a change kept with it (`Keeper.saveWith`). */
  readonly saveWith: (player: number, keep: Keep) => Promise<boolean | 'refused' | null>;
  /** How the host waits between asks of a change whose answer was lost; a timer's by default. */
  readonly wait?: (millis: number) => Promise<void>;
}

/** How long a change whose answer was lost waits before each ask of whether it was kept. */
const ASKED_AGAIN_MS = [0, 1_000, 4_000, 15_000];
const TRY_AGAIN = 'That could not be done. Try again.';

/** A cabin's owner's account id from its room's key: its 32 hex digits hyphenated again. */
export const accountOfKey = (key: string): string =>
  `${key.slice(0, 8)}-${key.slice(8, 12)}-${key.slice(12, 16)}-${key.slice(16, 20)}-${key.slice(20)}`;

/** Whether a kept character may come into a cabin from the room that held it last: from the sea, aboard the ship it
 *  is the cabin of, or back into the cabin itself. Its ship at rest, and its owner by its doors, the page alone judges:
 *  the sea's room keeps neither on the character. */
export const cabinArrives = (cabin: string) => (from: string | null) =>
  from === cabin || (from !== null && seaRoom(from) !== null);

/** Why a player is not let in, by who the dwelling lets in. */
const SHUT_WORDS: Readonly<Record<Exclude<Entry, 'open'>, string>> = {
  private: 'Only its owner comes in here.',
  company: "Only its owner's company comes in here.",
  guild: "Only its owner's guild comes in here.",
};

export class DwellingHost {
  private readonly parts: DwellingParts;
  readonly kind: 'home' | 'cabin';
  /** A home's house and its own id behind that house's door ('' for a cabin), or a cabin's owner's key. */
  private readonly key: string;
  private readonly home: string;
  private kept: Kept = { owner: null, ownerName: null, entry: 'private', paid: 0, pieces: [] };
  /** The id of the change the dwelling was kept with last, and whether it must be read again before the next ask:
   *  a change whose answer never came may have been kept. */
  private txn = '';
  private stale = false;
  /** The blocks the pieces stand as now. */
  private stood: DwellingBlock[] = [];
  /** Each player's account, once the keeper knows it. */
  private readonly accounts = new Map<number, string>();
  /** The ask of a player's being answered, so a second waits for none and is refused, and their last save waits for
   *  it (`settled`). */
  private readonly asking = new Map<number, Promise<void>>();

  constructor(parts: DwellingParts) {
    const named = dwellingOf(parts.name);
    if (!named) throw new Error(`${parts.name} is no dwelling's room`);
    this.parts = parts;
    [this.kind, this.key, this.home] = [named.kind, named.key, named.home ?? ''];
  }

  /** Reads the dwelling as the accounts keep it: a home's owner, entry and price, a cabin's entry, and its pieces. A
   *  home no one owns holds none. */
  async read(): Promise<void> {
    const { accounts, name } = this.parts;
    const [kept, home] = await Promise.all([
      accounts.dwelling(name),
      this.kind === 'home' ? accounts.home(this.home) : Promise.resolve(null),
    ]);
    const pieces = kept ? (JSON.parse(kept.pieces) as Placed[]) : [];
    if (this.kind === 'cabin')
      this.kept = { owner: accountOfKey(this.key), ownerName: null, entry: kept?.entry ?? 'private', paid: 0, pieces };
    // A home is its house's alone: its id in another house's room is none, or one home would furnish every house.
    else if (home?.key === this.key)
      this.kept = { owner: home.account, ownerName: home.owner, entry: home.entry, paid: home.paid, pieces };
    else this.kept = { owner: null, ownerName: null, entry: 'private', paid: 0, pieces: [] };
    [this.txn, this.stale] = [kept?.txn ?? '', false];
    this.stand();
  }

  /** Whether an account may come in: its owner always, anyone into a home no one owns, and whoever its entry lets in;
   *  '' for in, else the words why not. */
  async gate(account: string): Promise<string> {
    // A change whose answer never came may have been kept: read again, or let no one in unjudged.
    if (this.stale) await this.read();
    const { owner, entry } = this.kept;
    if (owner === null || owner === account || entry === 'open') return '';
    const { accounts, name } = this.parts;
    if (entry === 'company' && (await accounts.companions(account, name)).includes(owner)) return '';
    if (entry === 'guild') {
      const [theirs, owners] = await Promise.all([accounts.guild(account), accounts.guild(owner)]);
      if (theirs !== null && owners !== null && theirs.id === owners.id) return '';
    }
    return SHUT_WORDS[entry];
  }

  /** A player's account is known: they are told the dwelling. */
  owned(player: number, account: string): void {
    this.accounts.set(player, account);
    this.tell(player);
  }

  /** A player left. */
  left(player: number): void {
    this.accounts.delete(player);
  }

  /** Once the ask of a player's being answered is, so their last save holds what it kept or gave back. */
  settled(player: number): Promise<void> {
    return this.asking.get(player) ?? Promise.resolve();
  }

  /** Words a player sent: every ask answered, words that are none with why. */
  async heard(player: number, words: string): Promise<void> {
    const account = this.accounts.get(player);
    if (account === undefined) return;
    const ask = askOf(words);
    if (!ask) return this.say(player, { said: 'That could not be read.' });
    if (this.asking.has(player)) return this.say(player, { busy: 'Wait for the last to go through.' });
    const asking = this.answer(player, account, ask)
      .catch((error: unknown) => {
        console.error(`dwelling ${this.parts.name}:`, error);
        this.say(player, { said: TRY_AGAIN });
      })
      .finally(() => this.asking.delete(player));
    this.asking.set(player, asking);
    await asking;
  }

  /** Answers an ask: judged, settled on the asker, then kept at the accounts with their character, or refused with
   *  nothing changed. */
  private async answer(player: number, account: string, ask: DwellingAsk): Promise<void> {
    if (this.stale) await this.read();
    const { accounts, room } = this.parts;
    const purse = room.dwellingPurse(player);
    if (!purse) return this.say(player, { said: TRY_AGAIN });
    // A cabin's owner is known by their account, not until they come in by their name.
    const judged = judge(dwellingIn(this.kind, this.key), this.kind, this.kept, { account, name: null, purse }, ask);
    if ('refusal' in judged) return this.say(player, { said: judged.refusal });
    const settled = judged.settling ? room.dwellingSettle(player, judged.settling) : 0;
    if (settled !== 0) return this.say(player, { said: unsettledWords(settled) });
    // Kept as judged: against the dwelling as it was read when judged.
    const [rid, was] = [crypto.randomUUID(), this.txn];
    const kept = await this.parts.saveWith(player, async (holder, saved) => {
      const answered = await this.keep({ rid, was, judged, account, holder }, saved);
      // Given back only when not kept, while the save is still asked, so no second tab takes the payment on
      // (`Keeper.saveWith`); a player gone already took nothing with them, and one never answered is sent away. What
      // was paid always comes back; a refund spent meanwhile cannot be taken back, so its spender is sent away
      // unsaved as one never answered is, to come back as the accounts kept them.
      if (answered !== 'refused' || !judged.settling) return answered;
      return room.dwellingSettle(player, { ...undone(judged.settling), undo: true }) === 0 ? answered : null;
    });
    if (kept !== true) {
      if (kept === null) this.stale = true;
      else await this.read().catch(() => (this.stale = true));
      const taken = this.kept.owner !== null && this.kept.owner !== account;
      const buying = judged.done === 'buy' && kept !== null;
      const words = buying ? (taken ? 'This home is owned already.' : 'You own a home already.') : TRY_AGAIN;
      return this.say(player, { said: words });
    }
    const named =
      judged.done === 'buy' ? ((await accounts.home(this.home).catch(() => null))?.owner ?? null) : this.kept.ownerName;
    [this.txn, this.kept] = [rid, { ...judged.after, ownerName: judged.after.owner === null ? null : named }];
    this.stand();
    this.say(player, { done: judged.done });
    for (const each of this.accounts.keys()) this.tell(each);
  }

  /** Keeps a judged change at the accounts in one batch with its asker's character as saved (`Keep`). One whose
   *  answer was lost is looked for by its id a while: kept once found, else null, as a failed call's batch may still
   *  land; only the accounts' own answer refuses. */
  private async keep(
    asked: { rid: string; was: string; judged: Exclude<Judged, { refusal: string }>; account: string; holder: string },
    { body, vault }: { body: string; vault: string },
  ): Promise<boolean | 'refused' | null> {
    const { rid, was, account, holder } = asked;
    const { done, after } = asked.judged;
    const { accounts, name } = this.parts;
    const deal = done === 'buy' || done === 'sell' ? done : 'own';
    const change: DwellingChange = {
      ...{ account, holder, body, vault, space: name, rid, was },
      ...{ pieces: JSON.stringify(after.pieces), entry: after.entry },
      home: this.kind === 'home' ? { key: this.key, id: this.home, deal, paid: after.paid } : null,
    };
    const answered = await accounts.settleDwelling(change).catch(() => null);
    if (answered !== null) return answered === 'kept' ? true : answered === 'lost' ? false : 'refused';
    for (const millis of ASKED_AGAIN_MS) {
      await (this.parts.wait ?? ((after) => new Promise<void>((done) => setTimeout(done, after))))(millis);
      const txn = await accounts.dwelling(name).then(
        (kept) => kept?.txn ?? '',
        () => null,
      );
      if (txn === rid) return true;
    }
    return null;
  }

  /** Stands the pieces as blocks anew, those of the pieces before taken down. */
  private stand(): void {
    const { room } = this.parts;
    for (const block of this.stood) room.takeBlock(block);
    this.stood = piecesOf(this.kept.pieces.filter((placed) => cataloguePiece(placed.piece)));
    for (const block of this.stood) room.standBlock(block);
  }

  /** Tells a player the dwelling as it stands, their own purse with it. */
  private tell(player: number): void {
    const account = this.accounts.get(player);
    if (account === undefined) return;
    const purse: Purse | null = this.parts.room.dwellingPurse(player);
    this.say(player, { dwelling: viewOf(this.kind, this.key, this.kept, account, purse) });
  }

  private say(player: number, words: object): void {
    this.parts.send(player, JSON.stringify(words));
  }
}

/** Opens a home's or a cabin's room: its floor walled in, standing one who comes in at its way in, and its host, its
 *  pieces read and stood; null for a room that did not open. */
export async function openDwelling(parts: DwellingParts): Promise<DwellingHost | null> {
  const found = dwellingOf(parts.name);
  if (!found) return null;
  const dwelling = dwellingIn(found.kind, found.key);
  const [x, y] = dwelling.arrive;
  if (!parts.room.open({ x, y }, wallsOf(dwelling)) || !parts.room.makeDwelling()) return null;
  const host = new DwellingHost(parts);
  await host.read();
  return host;
}
