import type { ArtState } from './artMessages.ts';
import { type FromRoomMessage, type JoinedNode, type PlayerDress, readFromRoom } from './messages.ts';
import type { PlayerPlate } from './plateMessages.ts';
import { ROOM_TICK_S, WORLD_CLOCK } from '../sky/worldClock.ts';
import { LinkMeasure, type Measured } from './linkMeasure.ts';
import { SnapshotKeeper } from './snapshots.ts';
import { PROTOCOL } from '../../../generated/messages/ts/version.ts';
import { TOLD_EVERY } from '../../../server/budget.ts';

/** A room's snapshot, as a link hands it on. */
export type Snapshot = Extract<FromRoomMessage, { kind: 'snapshot' }>;
/** The player's own gear, as a link hands it on whenever it changes. */
export type GearMessage = Extract<FromRoomMessage, { kind: 'gear' }>;

/** Keeps on a link the player's trim, arms, Arts and the Arts' levels from the room's word on their gear: a word
 *  without one keeps the last. */
export function keepGear(
  link: {
    trim: readonly number[] | null;
    arms: readonly number[] | null;
    arts: ArtState | null;
    artLevels: readonly number[] | null;
  },
  gear: GearMessage,
): void {
  if (gear.trim) link.trim = gear.trim;
  if (gear.arms) link.arms = gear.arms;
  if (gear.arts) link.arts = gear.arts;
  if (gear.standing) link.artLevels = gear.standing.artLevels;
}
type Welcome = Extract<FromRoomMessage, { kind: 'joined' }>;

/** A browser's way into a room, wherever the room runs: the player's number and the dresses at their last welcome;
 *  how many welcomes it has had (each rejoin is a new join, with a new number and inputs numbered from 1 again);
 *  whether it is rejoining after its socket closed; why it was lost for good (null while it holds or rejoins); their
 *  inputs sent, and the room's clock let run (a room in the page ticks itself; one elsewhere runs on its own). */
export interface RoomLink {
  readonly player: number;
  readonly dressed: readonly PlayerDress[];
  /** Everyone's plate at the last welcome; none from a room in the page, where no one else plays. */
  readonly plates?: readonly PlayerPlate[];
  readonly joins: number;
  readonly rejoining: boolean;
  readonly lost: string | null;
  /** World time at the room's first tick, seconds, from its last welcome; none from a stand-in that never says. */
  readonly epoch?: number;
  send(bytes: Uint8Array<ArrayBuffer>): void;
  pump(seconds: number): void;
  /** Lets the room go, where the link holds one open: a socket, or a room in a worker. */
  close?(): void;
  /** Sends the session's token again, so the room names the player by a username taken since they joined. */
  named?(): void;
  /** The player's trim, from the room's last word on their gear; none until it sends it. */
  readonly trim?: readonly number[] | null;
  /** The arms the room lets the player take up, from its last word on their gear; none until it sends it. */
  readonly arms?: readonly number[] | null;
  /** The player's Arts, from the room's last word on their gear; none until it sends it. */
  readonly arts?: ArtState | null;
  /** Each Art's level, by its place in content/arts/arts.json, from the room's last word on their standing. */
  readonly artLevels?: readonly number[] | null;
  /** Why the room's gate shut to the player, in its words; null while it is open, and always for a room alone. */
  readonly shut?: string | null;
  /** How many inputs before each go with it, on a link that may lose one; none on a WebSocket, which loses none. */
  readonly resend?: number;
  /** Told each input's number as it is sent, for a link that measures its lag (`linkMeasure.ts`). */
  readonly inputSent?: (sequence: number) => void;
  /** Whether the room has gone unheard so long that a tick's input should wait for it (`UNHEARD_MOST`); none on a
   *  link that cannot stall. */
  readonly quiet?: boolean;
}

/** The most messages a page sends a room it has not heard from since: two seconds of inputs. A stalled network holds
 *  back what is sent meanwhile and lets it all through at once when it resumes, and past the room's budget a second
 *  (server/budget.ts) the room would send the player away for good. */
export const UNHEARD_MOST = 120;

/** Opens a WebSocket to a room's address: the browser's own, or a test's stand-in. */
export type Connect = (url: string) => WebSocket;

/** How long a join must hold before the waits between tries start over: a room that welcomes the player and soon sends
 *  them off (its accounts not answering) is tried again ever more slowly, not every second. */
export const HELD_MS = 60_000;
/** How long a link may stay quiet (`quiet`) before its socket is taken for lost, milliseconds: a phone's network gone
 *  silent (a tunnel, a lift, a mast's hand-over) can leave the socket open but dead, closing only long after. */
export const QUIET_DROP_MS = 5_000;
/** Whether a quiet link shows as rejoining and is let go after `QUIET_DROP_MS`: while the game plays as a phone, whose
 *  network goes silent on the move (`startPhone`); a computer's stands as it did. */
export const QUIET_LINK = { watched: false };

/** Seconds before the next try to rejoin, after `tries` tries since a join last held: 1, 2, 4, 8,
 *  then 15 at most. */
export function rejoinWait(tries: number): number {
  return Math.min(15, 2 ** tries);
}

/** The codes a room closes a socket with when it sends its player away for not keeping to the messages (too many,
 *  too large, or not one, worker.ts): rejoining would only be sent away again. */
const SENT_AWAY = [1008, 1009];
/** The code a room closes with when it turns the player away and says why, its gate shut to their character or its
 *  node locked (worker.ts): rejoining would be turned away again. */
export const SHUT = 4003;
/** The code a room closes with once the player's character is taken by another of their sockets, in this room or
 *  another (worker.ts): joining again would take it back, and the two would send each other away for ever. */
export const ELSEWHERE = 4001;

/** What a socket's messages go to: its welcome, each snapshot, and the player's own gear. */
interface Heard {
  readonly welcomed: (welcome: Welcome) => void;
  readonly snapshot: (snapshot: Snapshot) => void;
  readonly gear: (gear: GearMessage) => void;
  /** Each snapshot as it came, and whether it was made whole and handed on, for the link's measure. */
  readonly came?: (snapshot: Snapshot, kept: boolean) => void;
  /** The room's word on how many messages it has taken from the socket. */
  readonly taken?: (messages: number) => void;
  /** Words its host sends as text, past the room's own messages: a home's or a cabin's (`dwellingHost.ts`). */
  readonly words?: (text: string) => void;
}

/** Hands on a socket's messages to `heard`. */
function hear(socket: WebSocket, heard: Heard): void {
  socket.binaryType = 'arraybuffer';
  // Each socket is one join: the snapshots it holds to build on start with it.
  const kept = new SnapshotKeeper();
  socket.addEventListener('message', (event: MessageEvent<unknown>) => {
    if (typeof event.data === 'string') heard.words?.(event.data);
    if (!(event.data instanceof ArrayBuffer)) return;
    const message = readFromRoom(new Uint8Array(event.data));
    const whole = message?.kind === 'snapshot' ? kept.whole(message) : null;
    if (message?.kind === 'snapshot') heard.came?.(message, whole !== null);
    if (message?.kind === 'joined') heard.welcomed(message);
    else if (whole) heard.snapshot(whole);
    else if (message?.kind === 'gear') heard.gear(message);
    else if (message?.kind === 'taken') heard.taken?.(message.messages);
  });
}

/** The words a join fails with when the room speaks another protocol than the page. */
const UPDATED = 'Game updated. Reload the page.';
/** Why a room was not joined, as the player is told it. */
const UNREACHED = 'the room could not be reached';

/** A browser's WebSocket to one room: it joins, sends the player's input for each tick (or, at sea, their ship's
 *  course), and hands on every snapshot. When its socket closes for a deploy or a dropped network, it joins the room
 *  again by itself, waiting longer after each try that fails (`rejoinWait`). */
export class RoomConnection implements RoomLink {
  /** Whether the next room joined with a session is the page logging in, its first as it arrives after the title: that
   *  room keeps the character's ammunition as it was (`?login=1`). Spent once a room welcomes the session. */
  static loggingIn = false;
  private socket: WebSocket;
  private readonly url: string;
  private readonly snapshot: (snapshot: Snapshot) => void;
  private readonly gear: (gear: GearMessage) => void;
  private readonly session: string | null;
  private readonly connect: Connect;
  /** The player's number in the room, every dress in it when they joined, and its node in a node's room, from its
   *  last welcome. */
  player: number;
  dressed: readonly PlayerDress[];
  plates: readonly PlayerPlate[];
  node: JoinedNode | null;
  joins = 1;
  /** Whether a new socket is being tried after the last closed. */
  private retrying = false;
  /** The wait that lets a quiet socket go (`dropQuiet`); null while the room is heard. */
  private quietTimer: ReturnType<typeof setTimeout> | null = null;
  /** A quiet socket let go, whose late close is no news. */
  private letGo: WebSocket | null = null;
  /** Lets go of the wait's listeners for the page coming back to the front or the network coming back. */
  private back: AbortController | null = null;
  epoch: number;
  /** Why the room sent the player away, in its words where it gave them; null while the link holds or rejoins. */
  lost: string | null = null;
  /** Why the room's gate shut to the player, in its words; null while it is open. */
  shut: string | null = null;
  /** The player's trim, and the arms they may take up, from the room's last word on their gear. */
  trim: readonly number[] | null = null;
  arms: readonly number[] | null = null;
  arts: ArtState | null = null;
  artLevels: readonly number[] | null = null;
  private tries = 0;
  /** When the room welcomed the player on the socket open now, by the page's clock; null for a try not welcomed. */
  private welcomedAt: number | null = Date.now();
  private closed = false;
  private readonly measure = new LinkMeasure();
  private waiting: ReturnType<typeof setTimeout> | null = null;
  /** Messages sent since the room was last heard. */
  private unheard = 0;
  /** Inputs sent on this socket, and how many messages the room last said it had taken from it, which it tells every
   *  `TOLD_EVERY`. The session's token, sent once a join, goes uncounted: the page holds one message later. */
  private sent = 0;
  private taken = 0;
  /** The last welcome, until a snapshot after it carries its dresses and plates on. */
  private welcomeUnheard: Welcome | null = null;

  private constructor(
    url: string,
    heard: { snapshot: (snapshot: Snapshot) => void; gear: (gear: GearMessage) => void; session: string | null },
    connect: Connect,
    socket: WebSocket,
    welcome: Welcome,
  ) {
    // Each snapshot's tick says the room's world time, which keeps the page's clock in step with the room's. The last
    // welcome's dresses and plates go under the first snapshot after it, so what is newer is never undone by them.
    const told = (shot: Snapshot) => {
      WORLD_CLOCK.heard(this.epoch + Number(shot.tick) * ROOM_TICK_S);
      const welcome = this.welcomeUnheard;
      this.welcomeUnheard = null;
      const dressed = welcome ? [...welcome.dressed, ...shot.dressed] : shot.dressed;
      heard.snapshot(welcome ? { ...shot, dressed, plates: [...welcome.plates, ...shot.plates] } : shot);
    };
    [this.url, this.snapshot, this.gear, this.session] = [url, told, heard.gear, heard.session];
    [this.connect, this.socket] = [connect, socket];
    [this.player, this.dressed, this.node, this.epoch] = [welcome.player, welcome.dressed, welcome.node, welcome.epoch];
    [this.plates, this.welcomeUnheard] = [welcome.plates, welcome];
    this.watch(socket);
  }

  /** Joins the room at `url` (`ws://…/room/<name>`); resolves once the room has welcomed the player, and fails if it
   *  closes first (a full room says so) or speaks another protocol (the page loads again for it). Each snapshot goes to
   *  `snapshot`, and the player's own gear to `gear`. With a session's token, the room is sent it once welcomed, and
   *  on each rejoin, to keep the player's character. */
  static open(
    url: string,
    snapshot: (snapshot: Snapshot) => void,
    gear: (gear: GearMessage) => void = () => undefined,
    session: string | null = null,
    connect: Connect = (address) => new WebSocket(address),
  ): Promise<RoomConnection> {
    return new Promise((resolve, reject) => {
      // shortcut: a page that leaves the mark off gets the fill a log-in withholds; judge log-ins in the accounts if
      // refills by reload are ever seen.
      const login = session !== null && RoomConnection.loggingIn;
      const socket = connect(login ? `${url}${url.includes('?') ? '&' : '?'}login=1` : url);
      let made: RoomConnection | null = null;
      const welcomed = (welcome: Welcome) => {
        if (welcome.protocol !== PROTOCOL) {
          socket.close(1000, 'another protocol');
          reject(new Error(UPDATED));
          loadAgainFor(welcome.protocol);
          return;
        }
        if (session !== null) socket.send(session);
        if (login) RoomConnection.loggingIn = false;
        made = new RoomConnection(url, { snapshot, gear, session }, connect, socket, welcome);
        resolve(made);
      };
      const told = (shot: Snapshot) => (made ? made.snapshot(shot) : snapshot(shot));
      const came = (shot: Snapshot, kept: boolean) => made?.came(shot, kept);
      const taken = (messages: number) => made?.took(socket, messages);
      const words = (text: string) => made?.words?.(text);
      hear(socket, {
        welcomed,
        snapshot: told,
        gear: (sent) => (made ? made.heard(sent) : gear(sent)),
        came,
        taken,
        words,
      });
      // The player is told in words; the room's address is for the console.
      socket.addEventListener(
        'error',
        () => (console.warn(`${url} could not be reached`), reject(new Error(UNREACHED))),
      );
      socket.addEventListener('close', (event) =>
        reject(new Error(`the room closed: ${event.reason || 'it gave no reason'}`)),
      );
    });
  }

  /** Once `socket` closes, unless the page closed it or the room sent the player away, tries again after a wait. */
  private watch(socket: WebSocket): void {
    socket.addEventListener('message', () => {
      if (socket === this.socket) this.unheard = 0;
      this.heardAgain();
    });
    socket.addEventListener('close', (event) => {
      if (socket !== this.socket || this.closed || socket === this.letGo) return;
      if (SENT_AWAY.includes(event.code) || event.code === SHUT || event.code === ELSEWHERE) {
        [this.retrying, this.lost] = [false, event.reason || 'the room sent the player away'];
        if (event.code === SHUT) this.shut = this.lost;
        return;
      }
      this.retry();
    });
  }

  /** Whether the link is joining the room again: a new socket tried after the last closed, or, on a watched link, the
   *  room quiet (the "Reconnecting…" veil shows at once; `quietTimer` lets the socket go past `QUIET_DROP_MS`). */
  get rejoining(): boolean {
    return this.retrying || (!this.closed && QUIET_LINK.watched && this.quiet);
  }

  /** Starts the quiet socket's wait once the link goes quiet, unless one runs already. */
  private watchQuiet(): void {
    if (this.quietTimer !== null || !this.quiet) return;
    this.quietTimer = setTimeout(() => this.dropQuiet(), QUIET_DROP_MS);
  }

  /** Stops the quiet socket's wait, the room heard again. */
  private heardAgain(): void {
    if (this.quietTimer === null || this.quiet) return;
    clearTimeout(this.quietTimer);
    this.quietTimer = null;
  }

  /** Lets a socket quiet for `QUIET_DROP_MS` go and starts the rejoin, on a watched link still quiet. */
  private dropQuiet(): void {
    this.quietTimer = null;
    if (this.closed || this.retrying || !QUIET_LINK.watched || !this.quiet) return;
    this.letGo = this.socket;
    this.socket.close();
    this.retry();
  }

  /** Tries the room again after a wait, the waits growing with each try that fails. */
  private retry(): void {
    this.retrying = true;
    // Only a socket welcomed and held starts the waits over; a try that failed keeps them growing.
    if (this.welcomedAt !== null && Date.now() - this.welcomedAt >= HELD_MS) this.tries = 0;
    this.welcomedAt = null;
    this.waiting = setTimeout(() => this.rejoin(), rejoinWait(this.tries++) * 1000);
    // A phone brought back to the front, or its network back, tries at once rather than wait the rest out.
    const back = new AbortController();
    this.back = back;
    const now = () => {
      if (typeof document !== 'undefined' && document.hidden) return;
      if (this.waiting !== null) clearTimeout(this.waiting);
      this.rejoin();
    };
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', now, { signal: back.signal });
    globalThis.addEventListener?.('online', now, { signal: back.signal });
  }

  private rejoin(): void {
    this.back?.abort();
    this.back = null;
    this.waiting = null;
    const socket = this.connect(this.url);
    [this.socket, this.sent, this.taken] = [socket, 0, 0];
    const welcomed = (welcome: Welcome) => this.welcomed(socket, welcome);
    const taken = (messages: number) => this.took(socket, messages);
    const words = (text: string) => this.words?.(text);
    hear(socket, {
      welcomed,
      snapshot: this.snapshot,
      gear: (sent) => this.heard(sent),
      came: this.came,
      taken,
      words,
    });
    this.watch(socket);
  }

  /** A new welcome: the player joined again, as the room numbers them now; a room deployed with another protocol
   *  sends the page to load again. */
  private welcomed(socket: WebSocket, welcome: Welcome): void {
    if (socket !== this.socket || this.closed) return;
    if (welcome.protocol !== PROTOCOL) {
      [this.closed, this.retrying, this.lost] = [true, false, UPDATED];
      socket.close(1000, 'another protocol');
      loadAgainFor(welcome.protocol);
      return;
    }
    if (this.session !== null) socket.send(this.session);
    [this.player, this.dressed, this.node, this.epoch] = [welcome.player, welcome.dressed, welcome.node, welcome.epoch];
    [this.plates, this.welcomeUnheard] = [welcome.plates, welcome];
    [this.joins, this.welcomedAt, this.retrying] = [this.joins + 1, Date.now(), false];
    this.measure.clear();
  }

  /** Who hears the words the room's host sends as text; none heard while none is set. */
  words: ((text: string) => void) | null = null;

  /** Sends words to the room's host as text (a home's or a cabin's asks); none while the socket is not open. */
  say(text: string): void {
    if (!this.rejoining && this.socket.readyState === WebSocket.OPEN) this.socket.send(text);
  }

  named(): void {
    if (this.session !== null && !this.rejoining && this.socket.readyState === WebSocket.OPEN)
      this.socket.send(this.session);
  }

  /** The room's word on how many messages it has taken from `socket`, kept while it is the link's. */
  private took(socket: WebSocket, messages: number): void {
    if (socket === this.socket) this.taken = messages;
    this.heardAgain();
  }

  /** The room's word on the player's gear: its trim and arms kept, and the whole handed on. */
  private heard(gear: GearMessage): void {
    keepGear(this, gear);
    this.gear(gear);
  }

  /** Sends one tick's input bytes; while the socket is not open, or a rejoin's socket is open but not yet welcomed,
   *  nothing is sent: an input numbered for the last join would be out of order in the new one. */
  send(bytes: Uint8Array<ArrayBuffer>): void {
    if (this.rejoining || this.socket.readyState !== WebSocket.OPEN) return;
    this.socket.send(bytes);
    [this.unheard, this.sent] = [this.unheard + 1, this.sent + 1];
    this.watchQuiet();
  }

  /** Whether the room has gone unheard for `UNHEARD_MOST` messages, or, though it speaks, has taken that many fewer
   *  than were sent, past those it has yet to tell (an upload held up): what the page sends next waits for its word. */
  get quiet(): boolean {
    return this.unheard >= UNHEARD_MOST || this.sent - this.taken >= UNHEARD_MOST + TOLD_EVERY;
  }

  /** The link's lag and loss as the page measures them. */
  get measured(): Measured {
    return this.measure.measured;
  }

  readonly inputSent = (sequence: number): void => this.measure.sent(sequence, performance.now());

  private readonly came = (snapshot: Snapshot, kept: boolean): void => {
    const own = snapshot.players.find((seen) => seen.player === this.player);
    if (own) this.measure.snapshot(own.acknowledged, kept, performance.now());
  };

  /** Whether the socket is open: a room that dropped the player, or a network that dropped the room, closes it. */
  get open(): boolean {
    return this.socket.readyState === WebSocket.OPEN;
  }

  /** Leaves the room: the socket closes, the room lets the player go, and no rejoin is tried. */
  close(): void {
    this.closed = true;
    if (this.waiting !== null) clearTimeout(this.waiting);
    if (this.quietTimer !== null) clearTimeout(this.quietTimer);
    this.back?.abort();
    this.socket.close();
  }

  /** The room runs on its own clock, on the server. */
  pump(): void {}
}

/** Loads the page again for a room that speaks another protocol, once for each protocol, so a page a deploy left
 *  behind takes the new one without looping should the two still differ. */
function loadAgainFor(protocol: number): void {
  const key = 'noshores.protocol';
  try {
    if (globalThis.sessionStorage.getItem(key) === String(protocol)) return;
    globalThis.sessionStorage.setItem(key, String(protocol));
    globalThis.location.reload();
  } catch {
    // No storage, or no page: the join fails, and says why.
  }
}
