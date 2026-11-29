/**
 * The host's side of a home's room (`home-<key>`) or a ship's cabin's (`cabin-<owner>`): it keeps the dwelling's
 * pieces in the room's own storage, reads who owns a home and who may come in from the accounts (a cabin's owner is
 * in its name, who may come in in its storage), stands each piece as a block, and answers its players' asks in JSON
 * words over their sockets (`dwellingKeep.ts`). An ask that pays or gives back is settled on the asker's character
 * by the room first, all of it or none; only then is the space kept, and a keep that fails gives it all back. A home
 * is claimed at the accounts before it is paid for, and let go again should the payment not settle, so two players
 * buying one home at once never both have it.
 */

import type { Characters } from './accounts/characters.ts';
import { cataloguePiece } from '../client/src/game/decor/catalogue.ts';
import type { Placed } from '../client/src/game/decor/decorLaw.ts';
import {
  type DwellingAsk,
  type DwellingBlock,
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

/** What the host asks of the accounts. */
export type DwellingAccounts = Pick<
  Characters,
  'home' | 'claimHome' | 'releaseHome' | 'homeEntry' | 'companions' | 'guild'
>;

/** The room's own storage, as much of it as the host uses. */
export interface DwellingStorage {
  get<T>(key: string): Promise<T | undefined>;
  put(key: string, value: unknown): Promise<void>;
}

/** What the host needs of the room it runs in. */
export interface DwellingParts {
  readonly name: string;
  readonly room: Pick<RoomDoor, 'dwellingPurse' | 'dwellingSettle' | 'standBlock' | 'takeBlock' | 'open'>;
  readonly accounts: DwellingAccounts;
  readonly storage: DwellingStorage;
  /** Sends words to a player, if they are still here. */
  readonly send: (player: number, words: string) => void;
  /** Saves a player's character now, with what was settled on it. */
  readonly saveNow: (player: number) => Promise<boolean>;
}

/** A cabin's owner's account id from its room's key: its 32 hex digits hyphenated again. */
export const accountOfKey = (key: string): string =>
  `${key.slice(0, 8)}-${key.slice(8, 12)}-${key.slice(12, 16)}-${key.slice(16, 20)}-${key.slice(20)}`;

/** Why a player is not let in, by who the dwelling lets in. */
const SHUT_WORDS: Readonly<Record<Exclude<Entry, 'open'>, string>> = {
  private: 'Only its owner comes in here.',
  company: "Only its owner's company comes in here.",
  guild: "Only its owner's guild comes in here.",
};

export class DwellingHost {
  private readonly parts: DwellingParts;
  readonly kind: 'home' | 'cabin';
  private readonly key: string;
  private kept: Kept = { owner: null, ownerName: null, entry: 'private', paid: 0, pieces: [] };
  /** The blocks the pieces stand as now. */
  private stood: DwellingBlock[] = [];
  /** Each player's account, once the keeper knows it. */
  private readonly accounts = new Map<number, string>();
  /** Whether an ask of a player's is being answered, so a second waits for none and is refused. */
  private readonly busy = new Set<number>();

  constructor(parts: DwellingParts) {
    const named = dwellingOf(parts.name);
    if (!named) throw new Error(`${parts.name} is no dwelling's room`);
    this.parts = parts;
    [this.kind, this.key] = [named.kind, named.key];
  }

  /** Reads the dwelling as kept: a home's owner from the accounts, its pieces and a cabin's entry from storage. A
   *  home no one owns any longer holds no pieces. */
  async read(): Promise<void> {
    const { storage, accounts } = this.parts;
    const pieces = (await storage.get<Placed[]>('pieces')) ?? [];
    if (this.kind === 'cabin') {
      const entry = (await storage.get<Entry>('entry')) ?? 'private';
      this.kept = { owner: accountOfKey(this.key), ownerName: null, entry, paid: 0, pieces };
    } else {
      const home = await accounts.home(this.key);
      const kept = home ? pieces : [];
      if (!home && pieces.length > 0) await storage.put('pieces', []);
      const owner = home ? { owner: home.account, ownerName: home.owner, entry: home.entry, paid: home.paid } : null;
      this.kept = { ...(owner ?? { owner: null, ownerName: null, entry: 'private' as const, paid: 0 }), pieces: kept };
    }
    this.stand();
  }

  /** Whether an account may come in: its owner always, anyone into a home no one owns, and whoever its entry lets in;
   *  '' for in, else the words why not. */
  async gate(account: string): Promise<string> {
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
    this.busy.delete(player);
  }

  /** Words a player sent: an ask answered, or nothing for words that are none. */
  async heard(player: number, words: string): Promise<void> {
    const ask = askOf(words);
    const account = this.accounts.get(player);
    if (!ask || account === undefined) return;
    if (this.busy.has(player)) return this.say(player, { busy: 'Wait for the last to go through.' });
    this.busy.add(player);
    try {
      await this.answer(player, account, ask);
    } finally {
      this.busy.delete(player);
    }
  }

  /** Answers an ask: judged, settled on the asker, then kept, or refused with nothing changed. */
  private async answer(player: number, account: string, ask: DwellingAsk): Promise<void> {
    const purse = this.parts.room.dwellingPurse(player);
    if (!purse) return;
    // A cabin's owner is known by their account, not until they come in by their name.
    const judged = judge(dwellingIn(this.kind), this.kind, this.kept, { account, name: null, purse }, ask);
    if ('refusal' in judged) return this.say(player, { said: judged.refusal });
    const { accounts, room } = this.parts;
    if (judged.done === 'buy') {
      const claim = await accounts.claimHome(this.key, account, judged.after.paid);
      if (claim !== 'claimed')
        return this.say(player, { said: claim === 'one' ? 'You own a home already.' : 'This home is owned already.' });
    }
    if (judged.done === 'sell' && (await accounts.releaseHome(this.key, account)) === null)
      return this.say(player, { said: 'That could not be done. Try again.' });
    const settled = judged.settling ? room.dwellingSettle(player, judged.settling) : 0;
    if (settled !== 0) {
      await this.undoAccounts(judged.done, account);
      return this.say(player, { said: unsettledWords(settled) });
    }
    // The character is saved with what it paid before the space keeps it, so nothing lost between the two is free.
    const saved = judged.settling ? await this.parts.saveNow(player).catch(() => false) : true;
    const kept =
      saved &&
      (await this.keep(judged.done, judged.after, account).then(
        () => true,
        () => false,
      ));
    if (!kept) {
      if (judged.settling) room.dwellingSettle(player, undone(judged.settling));
      if (judged.settling && saved) await this.parts.saveNow(player).catch(() => false);
      await this.undoAccounts(judged.done, account);
      return this.say(player, { said: 'That could not be done. Try again.' });
    }
    const named =
      judged.done === 'buy' ? ((await accounts.home(this.key).catch(() => null))?.owner ?? null) : this.kept.ownerName;
    this.kept = { ...judged.after, ownerName: judged.after.owner === null ? null : named };
    this.stand();
    this.say(player, { done: judged.done });
    for (const each of this.accounts.keys()) this.tell(each);
  }

  /** Keeps what an ask changed: a home's entry in the accounts, a cabin's and the pieces in the room's storage. */
  private async keep(done: 'decor' | 'buy' | 'sell' | 'entry', after: Kept, account: string): Promise<void> {
    const { accounts, storage } = this.parts;
    if (done === 'entry' && this.kind === 'home') {
      if (!(await accounts.homeEntry(this.key, account, after.entry))) throw new Error('entry unset');
    } else if (done === 'entry') await storage.put('entry', after.entry);
    if (done === 'decor' || done === 'sell') await storage.put('pieces', after.pieces);
  }

  /** Puts the accounts back as they were before an ask whose payment did not settle or keep: a home sold is its
   *  owner's again as it was, who it let in with it. */
  private async undoAccounts(done: 'decor' | 'buy' | 'sell' | 'entry', account: string): Promise<void> {
    const { accounts } = this.parts;
    if (done === 'buy') await accounts.releaseHome(this.key, account).catch(() => null);
    if (done !== 'sell') return;
    const claim = await accounts.claimHome(this.key, account, this.kept.paid).catch(() => null);
    if (claim === 'claimed') await accounts.homeEntry(this.key, account, this.kept.entry).catch(() => false);
    else
      console.error(`home ${this.key}: its sale undone, it could not be its owner's again (${claim ?? 'no answer'})`);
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
  const kind = dwellingOf(parts.name)?.kind;
  if (!kind) return null;
  const [x, y] = dwellingIn(kind).arrive;
  if (!parts.room.open({ x, y }, wallsOf(dwellingIn(kind)))) return null;
  const host = new DwellingHost(parts);
  await host.read();
  return host;
}
