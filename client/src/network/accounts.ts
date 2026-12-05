import type { LastPlace } from '../../../server/accounts/lastPlace.ts';
import { type Characters, type Held, SLOTS, charactersOf, keptFor } from './characters.ts';

/** Where the deployed accounts are (`server/accounts`). */
export const LIVE_ACCOUNTS = 'https://overlook-accounts.mackcothran.workers.dev';
/** What an ask says when the accounts cannot be reached. */
export const OUT_OF_REACH = 'No answer. Try again.';

/** An account as its player sees it: a guest until it has a username or Discord. */
export interface Account {
  readonly id: string;
  readonly username: string | null;
  readonly discord: boolean;
  readonly guest: boolean;
}

/** What a house's door offers the player: their own home, wherever it is (the house it is behind and its own id),
 *  and the homes behind this door whose owners let them in, each by its id and its owner's name. */
export interface HouseDoor {
  readonly own: { readonly key: string; readonly id: string } | null;
  readonly homes: readonly { readonly id: string; readonly owner: string | null }[];
}

/** A player as the Roster shows them: their name, their guild's tag, the emblem they wear (by id), their level, and
 *  the room they play in (null while they do not, or where they are is not for this player to know). */
export interface Person {
  readonly name: string;
  readonly tag: string | null;
  readonly emblem: string | null;
  /** The title they wear, by its id (content/gear/triumphs.json); null or absent for none. */
  readonly title?: string | null;
  readonly level: number | null;
  readonly place: string | null;
}

/** The Roster as one player sees it (`server/accounts/roster.ts`). */
export interface Roster {
  readonly me: Person | null;
  readonly privacy: string;
  readonly company: { readonly leader: string | null; readonly members: readonly Person[] } | null;
  readonly invites: readonly Person[];
  readonly nearby: readonly Person[];
  readonly guests: number;
  readonly friends: readonly Person[];
  readonly asking: readonly Person[];
  readonly asked: readonly Person[];
  readonly guild: {
    readonly name: string;
    readonly tag: string;
    readonly motto: string;
    readonly description?: string;
    /** Its banner's parts by id, as the banner law reads them; none from accounts before banners. */
    readonly banner?: Readonly<Record<string, unknown>>;
    readonly level?: number;
    readonly rank: string;
    readonly members: readonly (Person & { readonly rank: string })[];
    readonly invited: readonly Person[];
  } | null;
  readonly guildInvites: readonly { readonly name: string; readonly tag: string; readonly from: string }[];
  readonly blocked: readonly string[];
  /** Those the player mutes, whose chat lines never reach them; none from accounts before mutes. */
  readonly muted?: readonly string[];
}

/** The player's guild as the Guild tab shows it (`server/accounts/guildFace.ts`): its face, its rank for the player
 *  (0 founder, 1 admin, 2 member), its members counted, its level and the XP that brought it and brings the next, and
 *  the week, numbered, with when it turns in milliseconds. */
export interface GuildFace {
  /** The key its outposts' rooms are named by (`node-<site>--guild-<key>`). */
  readonly key?: string;
  readonly name: string;
  readonly tag: string;
  readonly motto: string;
  readonly description: string;
  readonly banner: Readonly<Record<string, unknown>>;
  readonly rank: number;
  readonly members: number;
  readonly level: number;
  readonly xp: number;
  readonly levelXp: number;
  readonly nextXp: number | null;
  readonly week: number;
  readonly weekEnds: number;
  /** The XP the guild's members gave it this week, and the player's own part, at most `most` (Destiny's 5,000). */
  readonly given?: number;
  readonly contribution?: number;
  /** The week's four guild bounties, each with the guild's count, whether it is done and whether the player claimed
   *  it. */
  readonly bounties?: readonly GuildBountyShown[];
  /** Whether the player was in the guild before the week turned, as a claim needs; none from older accounts. */
  readonly beforeTheWeek?: boolean;
}

/** A material a structure is built from, as the accounts name it: the ship's four and the island's own. */
export type StuffName = 'timber' | 'canvas' | 'iron' | 'heartwood' | 'island';

/** An outpost's plot as the accounts keep it (`client/src/game/guild/outpostLaw.ts` reads its law): each structure at
 *  its corner cell and turn, the tier built and the tier being built (0 for none), with the Aurem spent on it and the
 *  materials delivered toward the tier being built; each piece of decoration at metres from the plot's corner, turned
 *  in steps, with what it cost. */
export interface KeptPlot {
  readonly structures: readonly {
    readonly id: number;
    readonly kind: string;
    readonly tier: number;
    readonly building: number;
    readonly x: number;
    readonly y: number;
    readonly turn: number;
    readonly spent: number;
    readonly delivered: Readonly<Partial<Record<StuffName, number>>>;
  }[];
  readonly decor: readonly {
    readonly id: number;
    readonly piece: string;
    readonly x: number;
    readonly y: number;
    readonly turn: number;
    readonly paid: number;
  }[];
}

/** One of a guild's outposts (`server/accounts/outpostStores.ts` `outpostsRead`): its site, its room, when it was
 *  raised, its plot, its strongbox and stores filled to now, and whether the player stands at it. */
export interface OutpostFace {
  readonly site: string;
  readonly room: string;
  readonly raisedAt: number;
  readonly plot: KeptPlot;
  readonly strongbox: number;
  readonly stores: Readonly<Partial<Record<StuffName, number>>>;
  readonly here: boolean;
}

/** A line of a guild's treasury's ledger: what moved, by how much, the balance after, when, and by whom. */
export interface LedgerLine {
  readonly kind: string;
  readonly amount: number;
  readonly balance: number;
  readonly at: number;
  readonly name: string | null;
}

/** A guild's outposts and treasury as the Guild tab shows them: the treasury and its latest lines, how many outposts
 *  its level allows, the site the player stands at in their guild's room (null elsewhere), and each outpost. */
export interface OutpostsFace {
  readonly treasury: number;
  readonly ledger: readonly LedgerLine[];
  readonly allowed: number;
  readonly at: string | null;
  readonly outposts: readonly OutpostFace[];
  /** How much of each material the player has taken from any outpost's stores today; none from older accounts. */
  readonly taken?: Readonly<Partial<Record<StuffName, number>>>;
  /** Whether the guild's War Horn has sounded this week; missing from older accounts, read as not. */
  readonly hornSounded?: boolean;
}

/** An outpost as anyone standing in its room reads it: its guild's id, name and banner, its site and its plot. */
export interface OutpostSeen {
  readonly guild: string;
  readonly name: string;
  readonly banner: string;
  readonly site: string;
  readonly plot: KeptPlot;
}

/** A guild bounty of the week as its tab shows it. */
export interface GuildBountyShown {
  readonly name: string;
  readonly words: string;
  readonly target: number;
  readonly together: boolean;
  readonly count: number;
  readonly done: boolean;
  readonly claimed: boolean;
}

/** A worn piece as others see it, numbered as the gear message numbers it. */
export interface ShownPiece {
  /** Its own id, which its look's choices are drawn by; none in what an older room kept. */
  readonly id?: number;
  readonly slot: number;
  readonly kind: number;
  readonly rarity: number;
  readonly level: number;
  readonly name: number;
  readonly named?: string;
  readonly element: number;
  readonly attack: number;
  readonly defense: number;
  readonly gilded: boolean;
  /** The content it came from, which its look follows; none in what an older room kept, read as the world's. */
  readonly source?: number;
  /** Plain clothes, with no stats; none said is none. */
  readonly plain?: boolean;
}

/** Another player's details, as Destiny's Inspect shows them. */
export interface Details extends Person {
  readonly playing: boolean;
  readonly guild: {
    readonly name: string;
    readonly tag: string;
    readonly motto: string;
    /** Its description; none from older accounts. */
    readonly description?: string;
    readonly rank: string;
    readonly banner?: Readonly<Record<string, unknown>>;
    readonly level?: number;
  } | null;
  readonly shown: {
    readonly level: number;
    readonly defense: number;
    readonly attack: number;
    readonly emblem: string;
    /** The title worn, by its id; absent for none. */
    readonly title?: string;
    readonly worn: readonly ShownPiece[];
    /** Their Prestige and the Art they wear at its level (0 for none); none from a room that kept neither. */
    readonly prestige?: number;
    readonly art?: number;
    readonly art_level?: number;
  } | null;
}

/** What a Discord sign-in came back with, in the page's address: a code to take, or no sign-in. */
export type Came = 'came back' | 'cancelled' | 'failed';

/** Where a page keeps its session's token: the browser's local storage, or anything shaped like it. */
export interface Kept {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const KEY = 'noshores.session';
/** What the accounts say of a session its player has not used in a month, which they end. */
const LAPSED = 'Your sign-in lapsed after 30 days away. Sign in again.';
/** Where the page keeps the nonce of the Discord sign-in it began, for the tab alone. */
const NONCE_KEY = 'noshores.discord';
const TOKEN = /^[0-9a-f]{64}$/;
/** What the page says of a Discord sign-in that came back and went through: a new session, or Discord linked. */
export const DISCORD_SIGNED_IN = 'Signed in with Discord.';
export const DISCORD_LINKED = 'Discord is linked.';

/** A random 32 bytes in hex, as the accounts make their tokens. */
function nonceOf(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

/**
 * A page's way to its player's account. The session's token is kept in the browser, the deployed accounts' apart from
 * any other's; a player without one is made a guest. A guest may take a username and password, sign in with them
 * elsewhere, or sign in or link with Discord, which comes back to the page with a one-time code that only the tab that
 * began it can take, by the nonce it kept. Unreachable accounts leave the player signed out, playing a character that
 * is not kept.
 */
export class AccountLink {
  private readonly base: string;
  private readonly kept: Kept;
  private readonly passing: Kept;
  private readonly ask: typeof fetch;
  private readonly key: string;
  /** A Discord sign-in's code, taken from the page's address and not yet redeemed. */
  private code: string | null = null;
  /** What the last Discord sign-in came to, in words, once the page has taken it. */
  said: string | null = null;
  /** The session being asked for, while it is; and the account the accounts last said the page is. */
  private asking: Promise<Account | null> | null = null;
  private known: Account | null = null;
  /** Where the account's character logs back in, as the accounts said with who it is (server/accounts/lastPlace.ts);
   *  none for a guest just made, or a character never kept at sea or in a social space. */
  place: LastPlace | null = null;
  /** How long an ask may go unanswered, milliseconds, before it is given up as out of reach: a host that never
   *  answers would otherwise hold whatever waits on it until the browser's own limit. */
  patienceMs = 10_000;
  /** The slot of the account's character in play, once the accounts have said (with who the page is, and as the four
   *  are read or one put in play); none before, or from accounts older than the four, whose one is the first. */
  playing: number | null = null;

  constructor(base: string, kept: Kept, ask: typeof fetch = (...given) => fetch(...given), passing: Kept = kept) {
    this.base = base.replace(/\/+$/, '');
    this.kept = kept;
    this.passing = passing;
    this.ask = ask;
    this.key = this.base === LIVE_ACCOUNTS ? KEY : `${KEY}@${this.base}`;
  }

  /** Where Find a Company is for a run's base, by WebSocket, at these accounts. */
  finderAt(base: string): string {
    return `${this.base.replace(/^http/, 'ws')}/v1/find/${base}`;
  }

  /** Where the chat's hall is, by WebSocket, at these accounts. */
  get chatAt(): string {
    return `${this.base.replace(/^http/, 'ws')}/v1/chat`;
  }

  /** The account the accounts last said the page plays as, none until they have. */
  get account(): Account | null {
    return this.known;
  }

  /** What the page keeps by account is kept under: the account and its character in play (`keptFor`); none until the
   *  accounts have said who the page is. */
  get keptAs(): string | null {
    return keptFor(this.known?.id ?? null, this.playing);
  }

  /** The session's token, if the page holds one. */
  get token(): string | null {
    const token = this.kept.getItem(this.key);
    return token !== null && TOKEN.test(token) ? token : null;
  }

  /** Takes what a Discord sign-in sent back in the page's address's fragment: a code to redeem on the next `session`,
   *  or word that it went nowhere. A session or token in the address is never taken. */
  takeFrom(fragment: string): Came | null {
    const given = new URLSearchParams(fragment.replace(/^#/, ''));
    const discord = given.get('discord');
    const code = given.get('code');
    if (discord === 'done' && code !== null && TOKEN.test(code)) {
      this.code = code;
      return 'came back';
    }
    if (discord === 'cancelled' || discord === 'failed') {
      this.said = discord === 'cancelled' ? 'Discord sign-in was cancelled.' : 'Discord sign-in did not finish.';
      return discord;
    }
    return null;
  }

  /** Redeems a Discord sign-in's code with the nonce this tab kept: a new session, or Discord linked to this one. */
  private async redeem(code: string): Promise<void> {
    const nonce = this.passing.getItem(NONCE_KEY) ?? '';
    this.passing.removeItem(NONCE_KEY);
    const answer = await this.call('POST', '/v1/discord/finish', { code, nonce });
    if (typeof answer === 'string') {
      this.said = answer;
      return;
    }
    if (answer['linked'] === true) this.said = DISCORD_LINKED;
    else if (typeof answer['token'] === 'string' && TOKEN.test(answer['token'])) {
      this.kept.setItem(this.key, answer['token']);
      this.said = DISCORD_SIGNED_IN;
    }
  }

  private async call(method: string, path: string, body?: unknown): Promise<Record<string, unknown> | string> {
    const { status, read } = await this.called(method, path, body);
    if (status >= 200 && status < 300) return read;
    return status === 0
      ? OUT_OF_REACH
      : typeof read['error'] === 'string'
        ? read['error']
        : `The accounts answered ${status}.`;
  }

  /** An ask's status (0 for none: out of reach) and what came back with it, read as JSON where it is. */
  private async called(
    method: string,
    path: string,
    body?: unknown,
  ): Promise<{ readonly status: number; readonly read: Record<string, unknown> }> {
    const token = this.token;
    try {
      const answer = await this.ask(`${this.base}${path}`, {
        method,
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        signal: AbortSignal.timeout(this.patienceMs),
      });
      const read = (await answer.json().catch(() => ({}))) as Record<string, unknown>;
      return { status: answer.status, read };
    } catch {
      return { status: 0, read: {} };
    }
  }

  /** The four characters from an answer, the slot in play kept; 409's words as `held` while the character in play is
   *  still held by a room; or why not. */
  private charactersFrom(heard: {
    readonly status: number;
    readonly read: Record<string, unknown>;
  }): Characters | Held | string {
    const { status, read } = heard;
    const words = typeof read['error'] === 'string' ? read['error'] : `The accounts answered ${status}.`;
    if (status === 409) return { held: words };
    if (status === 0) return OUT_OF_REACH;
    if (status < 200 || status >= 300) return words;
    const characters = charactersOf(read);
    if (!characters) return 'The accounts answered unreadably. Reload the page.';
    this.playing = characters.playing;
    return characters;
  }

  /** The account's four characters, or why not. */
  async characters(): Promise<Characters | string> {
    const answer = this.charactersFrom(await this.called('GET', '/v1/characters'));
    return typeof answer === 'object' && 'held' in answer ? answer.held : answer;
  }

  /** Puts the character in `slot` in play (a new one, in an empty slot): the four as they stand then, `held` while the
   *  character in play is still held by a room, or why not. */
  async play(slot: number): Promise<Characters | Held | string> {
    return this.charactersFrom(await this.called('POST', '/v1/characters/play', { slot }));
  }

  /** Deletes the character in `slot`, as `play` answers. */
  async deleteCharacter(slot: number): Promise<Characters | Held | string> {
    return this.charactersFrom(await this.called('POST', '/v1/characters/delete', { slot }));
  }

  /** Keeps the look of the character in play with it; why not, if it cannot. */
  async keepLook(look: unknown): Promise<string | null> {
    const answer = await this.call('PUT', '/v1/characters/look', { look });
    return typeof answer === 'string' ? answer : null;
  }

  /** The account and its token from an answer that brings a new session, which is kept. */
  private signedIn(answer: Record<string, unknown> | string): Account | string {
    if (typeof answer === 'string') return answer;
    if (typeof answer['token'] === 'string' && TOKEN.test(answer['token']))
      this.kept.setItem(this.key, answer['token']);
    return (this.known = answer['account'] as Account);
  }

  /** The player's account: a Discord sign-in's first, if one came back, then the session held, or else a new guest;
   *  null if the accounts cannot be reached. Asked twice at once, it is asked once, so no two guests are made. */
  session(): Promise<Account | null> {
    this.asking ??= this.sessionNow()
      .then((account) => (this.known = account ?? this.known))
      .finally(() => (this.asking = null));
    return this.asking;
  }

  private async sessionNow(): Promise<Account | null> {
    const code = this.code;
    this.code = null;
    if (code !== null) await this.redeem(code);
    if (this.token) {
      const known = await this.call('GET', '/v1/me');
      if (typeof known !== 'string') {
        this.place = (known['place'] as LastPlace | undefined) ?? null;
        const playing = known['playing'];
        this.playing =
          Number.isInteger(playing) && Number(playing) >= 0 && Number(playing) < SLOTS ? Number(playing) : null;
        return known['account'] as Account;
      }
      if (known !== 'Not signed in.' && known !== LAPSED) return null;
      if (known === LAPSED) this.said = LAPSED;
      this.kept.removeItem(this.key);
    }
    const guest = this.signedIn(await this.call('POST', '/v1/guest'));
    return typeof guest === 'string' ? null : guest;
  }

  /** Gives the account a username and password; the account, or why not. */
  async register(username: string, password: string): Promise<Account | string> {
    const answer = await this.call('POST', '/v1/register', { username, password });
    return typeof answer === 'string' ? answer : (this.known = answer['account'] as Account);
  }

  /** Signs in with a username and password, leaving any guest behind; the account, or why not. */
  async login(username: string, password: string): Promise<Account | string> {
    return this.signedIn(await this.call('POST', '/v1/login', { username, password }));
  }

  /** Signs out: the session ends, and the next `session` makes a new guest. */
  async logout(): Promise<void> {
    await this.call('POST', '/v1/logout');
    this.kept.removeItem(this.key);
    this.known = null;
  }

  /** Ends every session of an account with a way back in, this one with them; why not, if it cannot. */
  async logoutEverywhere(): Promise<string | null> {
    const answer = await this.call('POST', '/v1/logout/everywhere');
    if (typeof answer === 'string') return answer;
    this.kept.removeItem(this.key);
    this.known = null;
    return null;
  }

  /** The player's Roster, or why not. */
  async roster(): Promise<Roster | string> {
    const answer = await this.call('GET', '/v1/roster');
    return typeof answer === 'string' ? answer : (answer as unknown as Roster);
  }

  /** The player's guild as its tab shows it, null in none; or why not. */
  async guild(): Promise<{ readonly guild: GuildFace | null } | string> {
    const answer = await this.call('GET', '/v1/guild');
    return typeof answer === 'string' ? answer : { guild: (answer['guild'] ?? null) as GuildFace | null };
  }

  /** The player's guild's outposts and treasury, or why not. */
  async outposts(): Promise<OutpostsFace | string> {
    const answer = await this.call('GET', '/v1/outposts');
    return typeof answer === 'string' ? answer : (answer as unknown as OutpostsFace);
  }

  /** The outpost a room stands, null for none raised there; or why not. */
  async outpost(room: string): Promise<{ readonly outpost: OutpostSeen | null } | string> {
    const answer = await this.call('GET', `/v1/outposts/${encodeURIComponent(room)}`);
    return typeof answer === 'string' ? answer : { outpost: (answer['outpost'] ?? null) as OutpostSeen | null };
  }

  /** What the door of the house `key` offers the player; or why not. */
  async homesAt(key: string): Promise<HouseDoor | string> {
    const answer = await this.call('GET', `/v1/homes/${encodeURIComponent(key)}`);
    if (typeof answer === 'string') return answer;
    return { own: (answer['own'] ?? null) as HouseDoor['own'], homes: (answer['homes'] ?? []) as HouseDoor['homes'] };
  }

  /** Another player's details, or why not. */
  async details(name: string): Promise<Details | string> {
    const answer = await this.call('GET', `/v1/players/${encodeURIComponent(name)}`);
    return typeof answer === 'string' ? answer : (answer as unknown as Details);
  }

  /** Asks something of the Roster (`friend/ask`, `company/join`, `guild/promote`, `block`...); why not, if it
   *  cannot. */
  async social(path: string, body: Readonly<Record<string, unknown>> = {}): Promise<string | null> {
    const answer = await this.answered(path, body);
    return typeof answer === 'string' ? answer : null;
  }

  /** A social ask's whole answer, as `social` sends it: what the accounts said back (a take-down's `back`, the Aurem
   *  the treasury got), or why not. */
  async answered(
    path: string,
    body: Readonly<Record<string, unknown>> = {},
  ): Promise<Readonly<Record<string, unknown>> | string> {
    return this.call('POST', `/v1/social/${path}`, body);
  }

  /** The controls the player bound and their dialogue's pace, as kept with their account (null for none kept yet), or
   *  why not; read as the page reads them (`client/src/player/binds.ts`, `client/src/speech/pace.ts`). */
  async binds(): Promise<{ readonly binds: unknown; readonly pace?: unknown } | string> {
    const answer = await this.call('GET', '/v1/binds');
    return typeof answer === 'string' ? answer : { binds: answer['binds'] ?? null, pace: answer['pace'] ?? null };
  }

  /** Keeps the controls the player bound, and their dialogue's pace, with their account; why not, if it cannot. */
  async keepBinds(binds: unknown, pace?: string): Promise<string | null> {
    const answer = await this.call('PUT', '/v1/binds', { binds, pace });
    return typeof answer === 'string' ? answer : null;
  }

  /** Where to send the player to sign in or link with Discord, coming back to `back`; the tab keeps a nonce for the
   *  code that comes back. Why not, signed in without a ticket to link by. */
  async discord(back: string): Promise<{ readonly to: string } | string> {
    const asked = this.token ? await this.call('POST', '/v1/discord/ticket') : null;
    // Signed in, Discord links this account by its ticket: without one it would sign in afresh, and that new account's
    // token would take this one's place, leaving its character behind.
    if (typeof asked === 'string') return asked;
    const ticket = asked?.['ticket'];
    if (asked !== null && typeof ticket !== 'string') return OUT_OF_REACH;
    const nonce = nonceOf();
    this.passing.setItem(NONCE_KEY, nonce);
    const url = new URL(`${this.base}/v1/discord/start`);
    url.searchParams.set('back', back);
    url.searchParams.set('nonce', nonce);
    if (typeof ticket === 'string') url.searchParams.set('ticket', ticket);
    return { to: url.toString() };
  }
}
