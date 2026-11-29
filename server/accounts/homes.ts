/**
 * Overlook's homes and the ships' cabins as the accounts keep them: which account owns each home, one home an account,
 * who else may come in, what it cost, and each dwelling's pieces. A home is bought, sold and furnished in its own room
 * (`dwellingHost.ts`), which keeps each change here in one batch with its asker's character as it stands after paying
 * for it, so the Aurem and the home or the pieces it paid for are kept together or not at all.
 * The page reads every owned home to show its door's words (`GET /v1/homes`).
 */

import { type Entry, HOME_KEY } from '../../client/src/game/decor/dwellings.ts';
import type { Db, Statement } from './database.ts';

/** A home as kept: its key, its owner's account and username, who may come in, and what it cost. */
export interface Home {
  readonly key: string;
  readonly account: string;
  readonly owner: string | null;
  readonly entry: Entry;
  readonly paid: number;
}

const SELECT = `SELECT homes.key AS key, account_id AS account, accounts.username AS owner, entry, paid FROM homes
  JOIN accounts ON accounts.id = homes.account_id`;

/** A home by its key; null for one no one owns. */
export function homeOf(database: Db, key: string): Promise<Home | null> {
  return database.prepare(`${SELECT} WHERE homes.key = ?1`).bind(key).first<Home>();
}

/** Every home owned, as the page shows their doors: its key, its owner's username, who may come in, and whether it is
 *  the asking account's own. */
export async function homesSeen(database: Db, own: string) {
  const { results } = await database.prepare(`${SELECT} ORDER BY homes.key`).all<Home>();
  return results.map((home) => ({ key: home.key, owner: home.owner, entry: home.entry, mine: home.account === own }));
}

/** A dwelling's pieces (as JSON) and a cabin's entry as kept, and the id of the change that kept them last ('' for
 *  none yet). A home's entry is its row's in `homes`, which the page reads. */
export interface DwellingKept {
  readonly pieces: string;
  readonly entry: Entry;
  readonly txn: string;
}

/** A change to a dwelling, kept in one batch with its asker's character and vault as they stand after paying for it
 *  (`characters.ts` `settleDwelling`): the pieces and entry it leaves, the id it is kept under (`rid`) and the id the
 *  dwelling was read at (`was`), and for a home what it does to its row: bought for `paid`, sold, or kept its
 *  owner's. */
export interface DwellingChange {
  readonly account: string;
  readonly holder: string;
  readonly body: string;
  readonly vault: string;
  readonly space: string;
  readonly rid: string;
  readonly was: string;
  readonly pieces: string;
  readonly entry: Entry;
  readonly home: { readonly key: string; readonly deal: 'buy' | 'sell' | 'own'; readonly paid: number } | null;
}

/** A dwelling as kept by its room's name; null before its first change. */
export function dwellingKept(database: Db, space: string): Promise<DwellingKept | null> {
  return database
    .prepare('SELECT pieces, entry, txn FROM dwellings WHERE space = ?1')
    .bind(space)
    .first<DwellingKept>();
}

/** Whether a dwelling was marked with a change's id by this batch: every statement after the mark waits on it. */
export const MARKED = (space: number, rid: number) =>
  `EXISTS (SELECT 1 FROM dwellings WHERE space = ?${space} AND txn = ?${rid})`;

/** The statements that keep a dwelling's change ahead of its asker's save: the mark lands only while all the change
 *  needs holds (its holder still holds the character, the dwelling is as it was read, and a home is free to buy or
 *  the asker's own), and the home's row changes only on the mark. */
export function dwellingKeeping(database: Db, change: DwellingChange, now: number): Statement[] {
  const { account, holder, space, rid, was, pieces, entry, home } = change;
  const owns = 'EXISTS (SELECT 1 FROM homes WHERE key = ?8 AND account_id = ?6)';
  const free = 'NOT EXISTS (SELECT 1 FROM homes WHERE key = ?8 OR account_id = ?6)';
  const homeFits = home === null ? "?8 = ''" : home.deal === 'buy' ? free : owns;
  const known = home === null || home.deal !== 'buy' || HOME_KEY.test(home.key) ? '1' : '0';
  const statements = [
    database.prepare('INSERT OR IGNORE INTO dwellings (space) VALUES (?1)').bind(space),
    database
      .prepare(
        `UPDATE dwellings SET pieces = ?2, entry = ?3, txn = ?4 WHERE space = ?1 AND txn = ?5 AND ${known}
         AND EXISTS (SELECT 1 FROM characters WHERE account_id = ?6 AND holder = ?7) AND ${homeFits}`,
      )
      .bind(space, pieces, entry, rid, was, account, holder, home?.key ?? ''),
  ];
  if (home?.deal === 'buy')
    statements.push(
      database
        .prepare(`INSERT INTO homes (key, account_id, paid, bought_at) SELECT ?1, ?2, ?3, ?4 WHERE ${MARKED(5, 6)}`)
        .bind(home.key, account, home.paid, now, space, rid),
    );
  else if (home?.deal === 'sell')
    statements.push(
      database
        .prepare(`DELETE FROM homes WHERE key = ?1 AND account_id = ?2 AND ${MARKED(3, 4)}`)
        .bind(home.key, account, space, rid),
    );
  else if (home)
    statements.push(
      database
        .prepare(`UPDATE homes SET entry = ?3 WHERE key = ?1 AND account_id = ?2 AND ${MARKED(4, 5)}`)
        .bind(home.key, account, entry, space, rid),
    );
  return statements;
}
