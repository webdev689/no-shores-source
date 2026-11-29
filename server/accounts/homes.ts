/**
 * Overlook's homes as the accounts keep them: which account owns each, one home an account, who else may come in, and
 * what it cost. A home is bought and sold in its own room, which takes and gives the Aurem on the owner's character
 * there (`dwellingHost.ts`); the accounts only say who owns it, so two buying one home at once never both have it.
 * The page reads every owned home to show its door's words (`GET /v1/homes`).
 */

import { ENTRIES, type Entry, HOME_KEY } from '../../client/src/game/decor/dwellings.ts';
import type { Db } from './database.ts';

/** A home as kept: its key, its owner's account and username, who may come in, and what it cost. */
export interface Home {
  readonly key: string;
  readonly account: string;
  readonly owner: string | null;
  readonly entry: Entry;
  readonly paid: number;
}

/** What a claim answers: the home is the account's now, another's already, or the account owns another. */
export type Claim = 'claimed' | 'taken' | 'one';

const SELECT = `SELECT homes.key AS key, account_id AS account, accounts.username AS owner, entry, paid FROM homes
  JOIN accounts ON accounts.id = homes.account_id`;

/** A home by its key; null for one no one owns. */
export function homeOf(database: Db, key: string): Promise<Home | null> {
  return database.prepare(`${SELECT} WHERE homes.key = ?1`).bind(key).first<Home>();
}

/** The home an account owns, if any. */
export function homeOwnedBy(database: Db, account: string): Promise<Home | null> {
  return database.prepare(`${SELECT} WHERE account_id = ?1`).bind(account).first<Home>();
}

/** Every home owned, as the page shows their doors: its key, its owner's username, who may come in, and whether it is
 *  the asking account's own. */
export async function homesSeen(database: Db, own: string) {
  const { results } = await database.prepare(`${SELECT} ORDER BY homes.key`).all<Home>();
  return results.map((home) => ({ key: home.key, owner: home.owner, entry: home.entry, mine: home.account === own }));
}

/** Claims a home for an account that paid `paid` for it, once: none owns it and the account owns none. */
export async function claimHome(database: Db, key: string, account: string, paid: number, now: number): Promise<Claim> {
  if (!HOME_KEY.test(key)) return 'taken';
  const done = await database
    .prepare(
      `INSERT INTO homes (key, account_id, paid, bought_at) SELECT ?1, ?2, ?3, ?4
       WHERE NOT EXISTS (SELECT 1 FROM homes WHERE key = ?1 OR account_id = ?2)`,
    )
    .bind(key, account, paid, now)
    .run();
  if (done.meta.changes > 0) return 'claimed';
  return (await homeOwnedBy(database, account)) ? 'one' : 'taken';
}

/** Lets a home go, only by its owner: what it cost, or null when it was not theirs. */
export async function releaseHome(database: Db, key: string, account: string): Promise<number | null> {
  const owned = await homeOf(database, key);
  if (owned?.account !== account) return null;
  const done = await database
    .prepare('DELETE FROM homes WHERE key = ?1 AND account_id = ?2 AND paid = ?3')
    .bind(key, account, owned.paid)
    .run();
  return done.meta.changes > 0 ? owned.paid : null;
}

/** Sets who else may come into a home, only by its owner; whether it was set. */
export async function setHomeEntry(database: Db, key: string, account: string, entry: string): Promise<boolean> {
  if (!ENTRIES.includes(entry as Entry)) return false;
  const done = await database
    .prepare('UPDATE homes SET entry = ?3 WHERE key = ?1 AND account_id = ?2')
    .bind(key, account, entry)
    .run();
  return done.meta.changes > 0;
}
