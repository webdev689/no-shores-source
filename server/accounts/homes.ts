/**
 * The homes of Overlook and Underbough and the ships' cabins as the accounts keep them: each home behind its house's
 * shared door, its own id (anyone may buy any house, each owner their own home in it), the account that owns it (one
 * home an account), who else may come in, what it cost, and each dwelling's pieces. A home is bought, sold and
 * furnished in its own room (`dwellingHost.ts`), which keeps each change here in one batch with its asker's character
 * as it stands after paying for it, so the Aurem and the home or the pieces it paid for are kept together or not at
 * all. The page reads a house's door to say what it offers (`GET /v1/homes/<key>`).
 */

import { type Entry, HOME_KEYS, homeRoom } from '../../client/src/game/decor/dwellings.ts';
import type { Db, Statement } from './database.ts';

/** A home as kept: the house it is behind, its own id, its owner's account and username, who may come in, and what
 *  it cost. */
export interface Home {
  readonly key: string;
  readonly id: string;
  readonly account: string;
  readonly owner: string | null;
  readonly entry: Entry;
  readonly paid: number;
}

const SELECT = `SELECT homes.key AS key, homes.id AS id, account_id AS account, accounts.username AS owner, entry,
  paid FROM homes_owned AS homes JOIN accounts ON accounts.id = homes.account_id`;

/** A home by its own id; null for one no one owns. */
export function homeOf(database: Db, id: string): Promise<Home | null> {
  return database.prepare(`${SELECT} WHERE homes.id = ?1`).bind(id).first<Home>();
}

/** How many of the homes behind a door that let a reader in its page lists: a short column of presses. */
export const DOOR_HOMES_MOST = 8;

/** What a house's door offers a reader: their own home, wherever it is, and the homes behind this door whose owners
 *  let them in (an open one, one of their company's let to its company, one of their guild's let to its guild), each
 *  by its id and its owner's username; their company's first, then their friends', then their guild's, then the rest
 *  by name, `DOOR_HOMES_MOST` at most. */
export async function homesAt(database: Db, own: string, key: string) {
  const mine = await database.prepare('SELECT key, id FROM homes_owned WHERE account_id = ?1').bind(own).first<Home>();
  const { results } = await database
    .prepare(
      `WITH company AS (SELECT account_id FROM company_members
           WHERE company_id = (SELECT company_id FROM company_members WHERE account_id = ?1)),
         guild AS (SELECT account_id FROM guild_members
           WHERE guild_id = (SELECT guild_id FROM guild_members WHERE account_id = ?1)),
         friend AS (SELECT CASE WHEN asker_id = ?1 THEN asked_id ELSE asker_id END AS account_id FROM friends
           WHERE accepted = 1 AND ?1 IN (asker_id, asked_id))
       SELECT homes.id AS id, accounts.username AS owner
       FROM homes_owned AS homes JOIN accounts ON accounts.id = homes.account_id
       WHERE homes.key = ?2 AND homes.account_id != ?1 AND (homes.entry = 'open'
         OR (homes.entry = 'company' AND homes.account_id IN company)
         OR (homes.entry = 'guild' AND homes.account_id IN guild))
       ORDER BY homes.account_id IN company DESC, homes.account_id IN friend DESC, homes.account_id IN guild DESC,
         accounts.username, homes.id
       LIMIT ?3`,
    )
    .bind(own, key, DOOR_HOMES_MOST)
    .all<{ id: string; owner: string | null }>();
  return {
    own: mine ? { key: mine.key, id: mine.id } : null,
    homes: results.map((home) => ({ id: home.id, owner: home.owner })),
  };
}

/** A dwelling's pieces (as JSON) and a cabin's entry as kept, and the id of the change that kept them last ('' for
 *  none yet). A home's entry is its row's in `homes_owned`, which the room reads and the page learns from its view. */
export interface DwellingKept {
  readonly pieces: string;
  readonly entry: Entry;
  readonly txn: string;
}

/** A change to a dwelling, kept in one batch with its asker's character and vault as they stand after paying for it
 *  (`characters.ts` `settleDwelling`): the pieces and entry it leaves, the id it is kept under (`rid`) and the id the
 *  dwelling was read at (`was`), and for a home (its house and its own id) what it does to its row: bought for
 *  `paid`, sold, or kept its owner's. */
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
  readonly home: {
    readonly key: string;
    readonly id: string;
    readonly deal: 'buy' | 'sell' | 'own';
    readonly paid: number;
  } | null;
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
 *  needs holds (its holder still holds the character, the dwelling is as it was read, and a home is free to buy, in
 *  a house there is, or the asker's own), and the home's row changes only on the mark. */
export function dwellingKeeping(database: Db, change: DwellingChange, now: number): Statement[] {
  const { account, holder, space, rid, was, pieces, entry, home } = change;
  // The row's own room, so a home is changed only from its house's room, never its id under another house.
  const owns =
    "EXISTS (SELECT 1 FROM homes_owned WHERE id = ?8 AND account_id = ?6 AND ?1 = 'home-' || key || '-' || id)";
  const free = 'NOT EXISTS (SELECT 1 FROM homes_owned WHERE id = ?8 OR account_id = ?6)';
  const homeFits = home === null ? "?8 = ''" : home.deal === 'buy' ? free : owns;
  const there =
    home === null || home.deal !== 'buy' || (HOME_KEYS.has(home.key) && space === homeRoom(home.key, home.id));
  const known = there ? '1' : '0';
  const statements = [
    database.prepare('INSERT OR IGNORE INTO dwellings (space) VALUES (?1)').bind(space),
    database
      .prepare(
        `UPDATE dwellings SET pieces = ?2, entry = ?3, txn = ?4 WHERE space = ?1 AND txn = ?5 AND ${known}
         AND EXISTS (SELECT 1 FROM characters WHERE account_id = ?6 AND holder = ?7) AND ${homeFits}`,
      )
      .bind(space, pieces, entry, rid, was, account, holder, home?.id ?? ''),
    // A change refused leaves its room unmarked: none is kept for it, or every id a buy is refused at would stay.
    database.prepare("DELETE FROM dwellings WHERE space = ?1 AND txn = ''").bind(space),
  ];
  if (home?.deal === 'buy')
    statements.push(
      database
        .prepare(
          `INSERT INTO homes_owned (id, key, account_id, paid, bought_at)
           SELECT ?1, ?2, ?3, ?4, ?5 WHERE ${MARKED(6, 7)}`,
        )
        .bind(home.id, home.key, account, home.paid, now, space, rid),
    );
  else if (home?.deal === 'sell')
    statements.push(
      database
        .prepare(`DELETE FROM homes_owned WHERE id = ?1 AND account_id = ?2 AND ${MARKED(3, 4)}`)
        .bind(home.id, account, space, rid),
    );
  else if (home)
    statements.push(
      database
        .prepare(`UPDATE homes_owned SET entry = ?3 WHERE id = ?1 AND account_id = ?2 AND ${MARKED(4, 5)}`)
        .bind(home.id, account, entry, space, rid),
    );
  return statements;
}
