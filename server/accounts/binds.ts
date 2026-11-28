/**
 * The player's controls kept with their account, and their dialogue's pace beside them: `GET /v1/binds` answers what
 * they bound and the pace (null for none yet), and `PUT /v1/binds` keeps what they send, a body without a pace keeping
 * the one kept. Only what differs from the game's defaults is kept, checked against the game's own table of controls:
 * a control or a key the game does not know is left out, as a page of another build may send one, and a body that is
 * no object of controls is refused.
 */

import { readOverrides } from '../../client/src/player/binds.ts';
import type { Db } from './database.ts';
import { type AccountRow, bodyOf, json, refused } from './http.ts';

/** The most a body of binds may hold, in bytes: every control bound anew to three of the longest names on the keys and
 *  on the pad is under three quarters of it. */
export const BINDS_MOST = 8192;

/** The paces the page offers (`client/src/speech/pace.ts`, a file the accounts do not deploy on; a test holds the two
 *  alike), and `value` as one of them or null. */
const PACES: readonly unknown[] = ['click', 'auto'];
const readPace = (value: unknown): string | null => (PACES.includes(value) ? (value as string) : null);

/** Answers `GET` or `PUT /v1/binds` for `account`. */
export async function bindsAsk(request: Request, database: Db, account: AccountRow, now: number): Promise<Response> {
  if (request.method === 'GET') {
    const kept = await database
      .prepare('SELECT body, pace FROM binds WHERE account_id = ?1')
      .bind(account.id)
      .first<{ body: string; pace: string | null }>();
    return json({ binds: kept ? (JSON.parse(kept.body) as unknown) : null, pace: readPace(kept?.pace) });
  }
  const body = await bodyOf(request, BINDS_MOST);
  const binds = readOverrides(body?.['binds']);
  if (!binds) return refused(400, 'Those controls are not ones the game knows.');
  await database
    .prepare(
      `INSERT INTO binds (account_id, body, saved_at, pace) VALUES (?1, ?2, ?3, ?4)
       ON CONFLICT (account_id) DO UPDATE SET body = ?2, saved_at = ?3, pace = COALESCE(?4, pace)`,
    )
    .bind(account.id, JSON.stringify(binds), now, readPace(body?.['pace']))
    .run();
  return json({ ok: true });
}
