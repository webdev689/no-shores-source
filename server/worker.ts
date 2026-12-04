import { DurableObject } from 'cloudflare:workers';
import course from '../content/testground/course.json' with { type: 'json' };
import roomModule from '../target/wasm32-unknown-unknown/release/room_wasm.wasm';
import type { CharacterKeeper } from './accounts/worker.ts';
import { arrives, cameOutOf, type JoinPlaces, joinPlace, joinPlacesOf, shipOf, stoodIn } from './arrival.ts';
import { nodeText, roomReach } from './nodeFiles.ts';
import { Ashore, placeOf } from './ashore.ts';
import { addressKey } from './address.ts';
import { Breach, type Word, breachAsked, breachRoom, restoring, toldBreach } from './breach.ts';
import { type Count, MESSAGE_MOST, admitsFrom, counted, tellsTaken } from './budget.ts';
import { delveAsk } from './delveHost.ts';
import { entranceOf, joinedRoom, roomName, sessionHash } from './joinRequest.ts';
import { type Keep, Keeper, TOKEN, TOKEN_WAIT_MS } from './keeping.ts';
import { partFrom, partWhenSettled } from './partFrom.ts';
import { keptRoomOn } from './keptRoom.ts';
import { landOn } from './islandLanding.ts';
import { type DwellingHost, cabinArrives, openDwelling } from './dwellingHost.ts';
import { dwellingOf } from '../client/src/game/decor/dwellings.ts';
import {
  AGAIN,
  ELSEWHERE,
  LAND_WAIT_MS,
  MINUTE_MS,
  PRESENT_EVERY_MS,
  RENAMED_EVERY_MS,
  RUN_LINGER_MS,
  SHUT,
} from './roomTimes.ts';
import { OutpostHost, outpostGround } from './outpostHost.ts';
import { openForestRoom, openPassageRoom, passagesOf, websOn } from './passageHost.ts';
import {
  breachAsk,
  breachRun,
  forestRoom,
  nodeRoom,
  passageRoom,
  privateRun,
  regionDungeonRoom,
  runAsk,
  seaRoom,
  roomFull,
  socketsMost,
  TEST_GROUND,
  testRoom,
} from './roomNames.ts';
import { regionAsk } from './regionDungeons.ts';
import { behindDoor, type HeldIsland, openIsland } from './seaIsland.ts';
import { TestRun, testStory } from './testRuns.ts';
import { present } from './presence.ts';
import { SEA_REQUEST } from './seaPorts.ts';
import { Aboard, boardingOn } from './aboard.ts';
import { type RoomDoor, startRoomDoor } from './roomDoor.ts';

interface Env {
  readonly ROOMS: DurableObjectNamespace<RoomHost>;
  /** The bake's node files (`generated/nodes/<id>.json`), as static assets only the rooms read. */
  readonly NODES: Fetcher;
  /** The accounts' keeper of characters (`accounts/worker.ts`), through a service binding. */
  readonly ACCOUNTS: Service<CharacterKeeper>;
}

/**
 * One room on Cloudflare: a Durable Object for each room's name (`roomNames.ts`), keeping the room in WebAssembly:
 * `sea` the sea, at Normal for now; `node-...` a node's room, a patrol's shared dungeon, or a run (`--run-<instance>`,
 * kept to one company); `sea-dungeon-...` a sea island's dungeon and `isle-...` an island the sea rolled, each
 * opened on its word at its name's tier; `passage-...` a passage zone's room (`passageRoom`); `forest-...` a block of a
 * hub town's forest, or the run of the dungeon behind its door (`forestRoom`); `fleet-<name>` a fleet's place;
 * `test-<name>` the Test Ground's course.
 * Each binary message on a player's WebSocket is an input. While anyone is in, it ticks the room with the clock and
 * sends each player each tick's snapshot. Its sockets live and die with it, the room kept in its memory (what its
 * Breach keeps, stored), so a socket never outlasts it. A browser's one text message, its token, keeps its character.
 */
export class RoomHost extends DurableObject<Env> {
  /** The room's WebAssembly, made when it is first used: an object asked for without a WebSocket holds none. */
  private door: RoomDoor | null = null;
  private get room(): RoomDoor {
    return (this.door ??= startRoomDoor(roomModule));
  }
  private opened: Promise<boolean> | null = null;
  /** Why the room did not open, told to whoever came: a passage zone of a week gone, or none its web holds. */
  private why = '';
  private ticking: ReturnType<typeof setInterval> | null = null;
  /** Each player's socket, by its player's number, and their messages in the second they last sent in (`budget.ts`);
   *  a player let go of is gone from it, though their socket may still be closing. */
  private readonly players = new Map<
    WebSocket,
    {
      readonly player: number;
      /** The address it joined from (`addressKey`), which holds only so many sockets unsigned (`admitsFrom`). */
      readonly address: string;
      count: Count | undefined;
      signed: boolean;
      spoke: boolean;
      token: string | null;
      /** The entrance a player was joined before, or the crossing gate by the node it leads to, until the room learns
       *  whether they came out of its dungeon or across from that node; and whether they log back in here
       *  (`?relog=1`), to stand where their kept character left this social space. */
      door: number | string | null;
      relog?: boolean;
      /** Whether the page is logging in, its first room since the title (`?login=1`), so the character's ammunition is
       *  kept as it was, wherever the log-in puts it. */
      login?: boolean;
      /** At sea, the water their ship lay in as the accounts last took it (unset till they do), which the chat's Region
       *  is; and the word on it in flight, so each is said after the last. */
      water?: string | null;
      presenting?: Promise<unknown>;
      /** When their token last came again, naming them anew. */
      renamed?: number;
    }
  >();
  private keeper: Keeper | null = null;
  private tester: TestRun | null = null;
  private breach: Breach | null = null;
  /** The wait before an emptied run is forgotten, while it runs. */
  private closing: ReturnType<typeof setTimeout> | null = null;
  private name = '';
  private lastKept = 0;
  private lastPresent = 0;
  private started = 0;
  private ticks = 0;
  /** An island's room or its dungeon's: the island it stands on (`seaIsland.ts`). */
  private island: HeldIsland | null = null;
  /** In a sea island's dungeon, the players the sea says are landed on its island: no one else's inputs are played. */
  private readonly ashore = new Set<number>();
  /** On an island, its players named to the seas, which answer with the ships parked there and the traffic ships taken
   *  off their routes (`ashore.ts`). */
  private readonly shore = new Ashore(
    (sea) => this.env.ROOMS.getByName(sea),
    (answer) => this.guarded(() => this.room.parked(answer), false),
    (player) => this.guarded(() => this.room.named(player), ''),
  );
  /** At sea, its players travelling aboard a company member's ship (`aboard.ts`). */
  private aboard: Aboard | null = null;
  /** At a guild's outpost, what stands its plot and runs its players' errands with the accounts. */
  private outpost: OutpostHost | null = null;
  /** In a home's or a cabin's room, what keeps its pieces and answers its owner's asks (`dwellingHost.ts`). */
  private dwelling: DwellingHost | null = null;
  /** Where a join stands: a patrol zone's gates crossing to the others (`?from=`) or its landing zones. */
  private places: JoinPlaces = joinPlacesOf(null, false);

  /** The sea's word on its island `id`, for that island's room: empty unless this is the open sea and it stands. */
  async islandWord(id: number): Promise<string> {
    if (seaRoom(this.name) === null || !(await (this.opened ?? Promise.resolve(false)))) return '';
    return this.guarded(() => this.room.seaIsland(id), '');
  }

  /** The sea's word on the island whose door leads into the dungeon `room` (its name at Normal), for that dungeon's
   *  room: empty unless this is the open sea and an island it holds has that door. */
  async dungeonWord(room: string): Promise<string> {
    if (seaRoom(this.name) === null || !(await (this.opened ?? Promise.resolve(false)))) return '';
    return this.guarded(() => this.room.seaDungeon(room), '');
  }

  /** The number of the sea's landing of `account` on its island `id` of `seed`, for that island's room (its ship at
   *  rest at the island's anchorage when last at sea), or 0 if it is not landed there. */
  async landed(id: number, seed: string, account: string): Promise<number> {
    if (seaRoom(this.name) === null || !(await (this.opened ?? Promise.resolve(false)))) return 0;
    return this.guarded(() => this.room.seaLanded(id, seed, account), 0);
  }

  /** A place's room names its players ashore (`ashore.ts`): the answer is the ships parked at its island and the
   *  traffic ships taken off their routes, as JSON. */
  async ashoreWord(word: string): Promise<string> {
    if (seaRoom(this.name) === null || !(await (this.opened ?? Promise.resolve(false)))) return '';
    return this.guarded(() => this.room.seaAshore(word), '');
  }

  /** The rooms' word (`breach.ts`): a Breach's zone opened for it where not yet; a hollow wall's asked only open. */
  async breachWord(kind: Word, text: string, zone: string): Promise<boolean> {
    if (!(await (kind === 'hollow' ? (this.opened ?? false) : this.openOnce(zone)))) return false;
    return this.guarded(() => this.breach?.heard(this.room, kind, text, Date.now()) ?? false, false);
  }

  /** A run's checkpoint let go a day after it last moved, its gate's day out (`Breach.store`). */
  override async alarm(): Promise<void> {
    await this.ctx.storage.deleteAll();
  }

  override async fetch(request: Request): Promise<Response> {
    if (request.headers.get('Upgrade') !== 'websocket')
      return new Response('A room is joined by WebSocket', { status: 426 });
    if (this.closing) clearTimeout(this.closing);
    this.closing = null;
    const opened = await this.openOnce(roomName(request) ?? '');
    const [client, server] = Object.values(new WebSocketPair()) as [WebSocket, WebSocket];
    // A socket turned away is still taken, to say why it closes: a page never reads a refused upgrade's status.
    const refused = (code: number, why: string) => {
      server.accept();
      server.close(code, why);
      return new Response(null, { status: 101, webSocket: client });
    };
    if (!opened) return this.why === '' ? new Response('No such room', { status: 404 }) : refused(SHUT, this.why);
    // A test room opened as its run or node does is made one before anyone joins it, at its story's task if it names
    // one.
    if (this.tester) this.guarded(() => this.room.makeTest(testStory(this.name)), false);
    if (this.players.size >= socketsMost(this.name)) return refused(1013, roomFull(this.name));
    const address = addressKey(request.headers.get('CF-Connecting-IP') ?? 'nowhere');
    if (!admitsFrom(this.players.values(), address)) return refused(AGAIN, 'too many joins from one address');
    // A join at an entrance that is not one is the room's ordinary join; one at an entrance stays there only once the
    // room keeps the player's character as come out of its dungeon (`outOfDoor`).
    const entrance = entranceOf(request);
    const atDoor = entrance === null ? 0 : this.guarded(() => this.room.joinAt(entrance), 0);
    const player = atDoor || this.guarded(() => this.room.join(), 0);
    const placed = atDoor ? null : joinPlace(request, this.places);
    if (placed && player) this.guarded(() => this.room.putPlayer(player, placed.at[0], placed.at[1]), false);
    if (player === 0) {
      // A full room, or a locked node's.
      const locked = this.guarded(() => this.room.refusal(), null);
      return refused(locked === null ? 1013 : SHUT, locked ?? roomFull(this.name));
    }
    server.binaryType = 'arraybuffer';
    server.accept();
    const door = atDoor ? entrance : (placed?.door ?? null);
    const asked = new URL(request.url).searchParams;
    const [relog, login] = [asked.get('relog') === '1', asked.get('login') === '1'];
    const held = { player, address, count: undefined, signed: false, spoke: false, token: null, door, relog, login };
    this.players.set(server, held);
    this.breach?.joined(player, breachAsked(request, this.name));
    this.guarded(() => this.aboard?.joined(player, request), undefined);
    if (held.door !== null) setTimeout(() => !held.signed && this.outOfDoor(server), TOKEN_WAIT_MS);
    // In a run no one plays before the room keeps their character, nor in a sea island's dungeon before the sea says
    // they are landed on its island: their inputs are taken in their order and stand still until then.
    if (
      privateRun(this.name) ||
      passageRoom(this.name) ||
      forestRoom(this.name) ||
      this.name.startsWith('sea-dungeon-') ||
      this.outpost ||
      this.dwelling
    )
      this.guarded(() => this.room.hold(player, true), false);
    // A sea island's dungeon whose sea never says the player landed sends them off to join again, rather than hold
    // them.
    if (this.name.startsWith('sea-dungeon-'))
      setTimeout(() => {
        if (this.players.get(server) === held && !this.ashore.has(player))
          this.dismiss(server, AGAIN, 'the sea did not answer');
      }, LAND_WAIT_MS);
    void (this.tester ?? this.keeper)?.tokenDue(
      player,
      () => held.signed,
      () => this.players.get(server) === held,
    );
    server.addEventListener('message', (event) => this.message(server, event.data));
    server.addEventListener('close', () => this.left(server));
    server.addEventListener('error', () => this.left(server));
    // Ticking first: a room waking from rest sets its first tick's time anew, which the welcome carries.
    this.startTicking();
    const welcome = this.guarded(() => this.room.joined(player), null);
    if (welcome) server.send(welcome);
    return new Response(null, { status: 101, webSocket: client });
  }

  /** Opens the room its name says once (one that did not open, again at the next ask), restoring its Breach. */
  private openOnce(name: string): Promise<boolean> {
    const again = () => (this.opened = null);
    const trapped = () => this.trapped();
    return (this.opened ??= restoring(this.openRoom(name), () => this.breach, again, trapped));
  }

  /** Opens the room its name says: a node's from its baked file, which only that node's room reads, a patrol's
   *  shared dungeon's from its patrol's, a run from its name alone, and a sea island's dungeon from its name on its
   *  sea's word (`behindDoor`). */
  private async openRoom(name: string): Promise<boolean> {
    this.name = name;
    const accounts = this.env.ACCOUNTS;
    const guard = <T>(call: () => T, fallback: T) => this.guarded(call, fallback);
    const room = toldBreach(() => this.breach, {
      ...keptRoomOn(this.room, guard),
      own: (player: number, account: string) => {
        const owned = this.guarded(() => this.room.own(player, account), false);
        // Kept, a run's player plays; a sea island's dungeon's waits on the sea's word that they are landed.
        if (owned && !this.name.startsWith('sea-dungeon-')) this.guarded(() => this.room.hold(player, false), false);
        const landing = { name: this.name, ashore: this.ashore, room: this.room, guard, letGo: this.letGo };
        if (owned && this.island) void landOn(this.env.ROOMS, this.island, player, account, landing);
        if (owned) this.shore.own(player, account, seaRoom(this.name));
        if (owned) void this.aboard?.owned(player, account);
        if (owned) this.dwelling?.owned(player, account);
        return owned;
      },
    });
    // A test room asks the accounts nothing but who is a developer: its zone copy holds one launched at once.
    const tested = testRoom(name);
    this.breach = new Breach(name, {
      room: breachRoom(this.room, guard),
      zone: (zone) => this.env.ROOMS.getByName(zone),
      launched: (account, run, within) => (tested ? Promise.resolve(true) : accounts.launched(account, run, within)),
      ...{ storage: this.ctx.storage, runs: accounts },
    });
    // The game's nodes, dungeons, islands and the sea keep characters (at sea, with their ship's hurts): the Test
    // Ground grants gear to try it, a test room gives its test character, and a fleet room is the World Editor's.
    const seas = seaRoom(name);
    const kinds = ['node-', 'sea-dungeon-', 'region-dungeon-', 'isle-', 'passage-', 'forest-', 'home-', 'cabin-'];
    const keeps = kinds.some((kind) => name.startsWith(kind)) || seas !== null;
    const away = (player: number, why?: string, rejoinable?: boolean) => {
      const socket = [...this.players].find(([, held]) => held.player === player)?.[0];
      const code = why === undefined ? ELSEWHERE : rejoinable ? AGAIN : SHUT;
      if (socket) this.dismiss(socket, code, why ?? 'your character joined another room');
    };
    this.keeper = new Keeper(keeps && !tested ? accounts : null, room, name, away);
    const boarding = boardingOn(this.room, guard);
    if (seas !== null) this.aboard = new Aboard(boarding, (account) => accounts.companions(account, name), away);
    const gateOpen = breachRun(name) ? () => this.breach?.gateOpen() ?? Promise.resolve(false) : undefined;
    this.tester = tested ? new TestRun({ accounts, room, away, ...(gateOpen ? { gateOpen } : {}) }) : null;
    if (privateRun(name)) this.keeper.forCompany();
    this.breach?.keep(this.keeper);
    // A node's room, its dungeons' and its runs' judge where each kept character comes from; a passage zone takes only
    // the dives its ways lead in, and a block of a forest the trips, whoever of their company plays here.
    const reached = name.startsWith('node-') ? nodeRoom(name.slice('node-'.length)) : null;
    const [passage, forest] = [passageRoom(name), forestRoom(name)];
    if (reached?.guild) this.keeper.forGuild(reached.guild);
    const region = regionDungeonRoom(name);
    const judged = (reached !== null && !tested) || passage !== null || region !== null || forest !== null;
    const ports = this.guarded(() => this.room.mainPorts(), '[]');
    const reach = await roomReach(this.env.NODES, reached && !tested ? reached.id : null, region, ports);
    const judge = (from: string | null, body: string | null) =>
      arrives(name, from, shipOf(body), reach, passagesOf(websOn(this.room, guard), body), stoodIn(body));
    if (judged) this.keeper.judgingArrivals(judge, passage !== null || forest !== null);
    if ((reached && !tested) || passage) this.shore.stand(placeOf(name, reach, null));
    // Every room on land, and the sea's flotsam and decks, roll their loot from seeds of their own that no player sees:
    // the sea's own seed shows in its islands'.
    const [lootLow = 0, lootHigh = 0, worldLow = 0, worldHigh = 0] = crypto.getRandomValues(new Uint32Array(4));
    const seeds = [lootLow, lootHigh, worldLow, worldHigh] as const;
    // At sea a player's courses wait for the keeper's word, so a ship comes back where the room last kept it.
    if (seas !== null)
      return (
        this.room.openSea(SEA_REQUEST, crypto.getRandomValues(new Uint32Array(1))[0] ?? 0, Date.now() / 1000) &&
        this.room.reseed(seeds) &&
        this.room.difficulty(seas) &&
        this.room.keepCharacters()
      );
    if (name.startsWith('fleet-')) return this.room.openFleet(Date.now() / 1000);
    if (passage) this.why = openPassageRoom(this.room, name, Math.floor(Date.now() / MINUTE_MS));
    if (forest) this.why = openForestRoom(this.room, name, Math.floor(Date.now() / MINUTE_MS));
    if (passage || forest) return this.why === '' && this.room.reseed(seeds);
    const isle = /^isle-(.+)$/.exec(name)?.[1];
    if (isle !== undefined) {
      const opened = await openIsland(this.room, isle, (sea) => this.env.ROOMS.getByName(sea));
      this.island = opened?.island ?? null;
      this.shore.stand(placeOf(this.name, null, this.island));
      return opened?.opened ?? false;
    }
    if (dwellingOf(name)) {
      const send = (player: number, words: string) =>
        [...this.players].find(([, held]) => held.player === player)?.[0].send(words);
      const saveWith = (player: number, keep: Keep) => this.keeper?.saveWith(player, keep) ?? Promise.resolve(false);
      this.dwelling = await openDwelling({ name, room: this.room, accounts: this.env.ACCOUNTS, send, saveWith });
      this.keeper?.behindGate((account) => this.dwelling?.gate(account) ?? Promise.resolve(''));
      if (dwellingOf(name)?.kind === 'cabin') this.keeper?.judgingArrivals(cabinArrives(name));
      return this.dwelling !== null && this.room.reseed(seeds);
    }
    const node = /^node-(.+)$/.exec(name)?.[1];
    // A guild dungeon's run opens only while its guild's Delve Gate stands at its tier (`delveHost.ts`).
    if (reached?.guild && reached.run !== null) {
      const outposts = (room: string) => this.env.ACCOUNTS.outpost(room);
      const delve = await delveAsk(name, Math.floor(Date.now() / MINUTE_MS), outposts, (id) =>
        nodeText(this.env.NODES, id),
      );
      return delve !== null && this.room.openRun(delve) && this.room.reseed(seeds);
    }
    const breach = breachAsk(name, Math.floor(Date.now() / MINUTE_MS));
    if (breach !== null) return this.room.openBreach(breach) && this.room.reseed(seeds);
    const ask = regionAsk(name, Math.floor(Date.now() / MINUTE_MS)) ?? runAsk(name, Math.floor(Date.now() / MINUTE_MS));
    if (ask !== null || name.startsWith('sea-dungeon-')) {
      if (name.startsWith('sea-dungeon-')) this.island = await behindDoor(name, (sea) => this.env.ROOMS.getByName(sea));
      if (name.startsWith('sea-dungeon-') && !this.island) return false;
      if (this.island) this.shore.stand(placeOf(this.name, null, this.island));
      // A patrol's dungeon's run reads its patrol's file, as its shared dungeon does, and keeps its lock.
      const patrol = node === undefined ? null : nodeRoom(node);
      const text = patrol && patrol.dungeon !== null ? await nodeText(this.env.NODES, patrol.id) : '';
      return ask !== null && text !== null && this.room.openRun(ask, text) && this.room.reseed(seeds);
    }
    if (node === undefined)
      return (
        name.startsWith(TEST_GROUND) &&
        this.room.open(course.start, course.blocks) &&
        this.room.furnish(course.stall, course.resources) &&
        this.room.reseed(seeds)
      );
    const named = nodeRoom(node);
    if (!named) return false;
    const text = await nodeText(this.env.NODES, named.id);
    this.places = joinPlacesOf(text, named.dungeon === null && named.run === null);
    // A guild's outpost opens only on a node whose file has an outpost's ground; the bare node is the wild site.
    const ground = named.guild !== null && text !== null ? outpostGround(text) : null;
    if (named.guild !== null && !ground) return false;
    const ready =
      text !== null && (named.dungeon === null ? this.room.openNode(text) : this.room.openDungeon(text, named.dungeon));
    if (ready && ground && named.guild !== null && this.room.outpost(named.guild, ground.muster, name)) {
      const saved = (player: number) => this.keeper?.saveNow(player) ?? Promise.resolve(false);
      this.outpost = new OutpostHost(this.room, this.env.ACCOUNTS, name, ground, guard, saved);
      void this.outpost.read();
    }
    const opened = ready && this.room.difficulty(named.seas);
    return opened && this.room.reseed(seeds) && this.room.minute(Math.floor(Date.now() / MINUTE_MS));
  }

  /** Stands a player joined before an entrance or at a crossing gate at a spawn, as an ordinary join, unless the room
   *  keeps their character as come out of that entrance's dungeon or run, by its exit door or its open portal, or as
   *  come across from the node the gate leads to. */
  private outOfDoor(socket: WebSocket): void {
    const held = this.players.get(socket);
    if (!held || held.door === null) return;
    const door = held.door;
    held.door = null;
    const cameOut = cameOutOf(this.name, this.keeper?.cameFrom(held.player) ?? null, door);
    if (!cameOut || (typeof door === 'number' && !this.keeper?.leftByWayOut(held.player)))
      this.guarded(() => this.room.standAtSpawn(held.player), false);
  }

  private message(socket: WebSocket, message: string | ArrayBuffer): void {
    const held = this.players.get(socket);
    // A flood still arriving when its socket was let go of costs nothing more.
    if (!held) return;
    const { player } = held;
    const { count, within } = counted(held.count, Date.now());
    const here = () => this.players.get(socket) === held;
    if (typeof message === 'string' && TOKEN.test(message) && !held.signed) {
      held.signed = true;
      held.count = count;
      // Whatever the keeper answers, the sea then sails the course it held: from where it kept the ship, if it did.
      void ((this.tester ?? this.keeper)?.signIn(player, message, Date.now, here, held.login) ?? Promise.resolve(false))
        .catch(() => false)
        .then(async (kept) => {
          // At sea a ship played unkept is its session's, so a rejoin brings it back where the sea last had it.
          const owner = !kept && seaRoom(this.name) !== null ? `unkept:${await sessionHash(message)}` : null;
          if (here() && owner !== null) this.guarded(() => this.room.own(player, owner), undefined);
          // A passenger played unkept has no company here, so is sent away as one whose has no such ship.
          if (here() && owner !== null) void this.aboard?.owned(player, owner);
          if (here()) this.guarded(() => this.room.noneKept(player), undefined);
          // Logging back in, the kept character stands where it left this social space, by the room's own word on it.
          if (here() && kept && held.relog) this.guarded(() => this.room.standWhereLeft(player), false);
          this.outOfDoor(socket);
        });
      // At sea the room also says who is there, for the Roster; the next second says in which water.
      if (seaRoom(this.name) !== null) {
        held.token = message;
        present(this.env.ACCOUNTS, this.name, held, null);
      }
      return;
    }
    held.count = count;
    // An input before any token plays unkept: at sea the ship sails at once (a token after it still gives the ship back
    // where it was kept), and on land the character the room holds is the player's own.
    if (!held.signed && !held.spoke) {
      held.spoke = true;
      this.guarded(() => this.room.noneKept(player), undefined);
    }
    if (!within) return this.dismiss(socket, 1008, 'too many messages');
    if (typeof message === 'string' && this.dwelling && message.startsWith('{') && message.length <= MESSAGE_MOST)
      return void this.dwelling.heard(player, message).catch((error: unknown) => console.error('dwelling:', error));
    const taken = tellsTaken(count) ? this.guarded(() => this.room.taken(count.taken), new Uint8Array()) : null;
    if (taken?.length) socket.send(taken);
    // The token again, from a player who took a username since: they are named anew, once in a while at most.
    if (typeof message === 'string' && TOKEN.test(message) && held.signed) {
      if (Date.now() - (held.renamed ?? 0) < RENAMED_EVERY_MS) return;
      held.renamed = Date.now();
      void this.keeper?.rename(player, message).catch(() => undefined);
      return;
    }
    if (typeof message !== 'string' && message.byteLength > MESSAGE_MOST)
      return this.dismiss(socket, 1009, 'too large');
    const answer =
      typeof message === 'string'
        ? 'not an input'
        : this.guarded(() => this.room.input(player, new Uint8Array(message)), 'not an input');
    // A second course in a tick is only dropped, and a course the sea will not sail only refused; anything else but
    // an input taken means the browser is not speaking the protocol, so it goes.
    if (answer !== 'taken' && answer !== 'too soon' && answer !== 'refused') this.dismiss(socket, 1008, answer);
  }

  /** Lets a player go by their number, if their socket is still here. */
  private readonly letGo = (player: number, code: number, reason: string): void => {
    const socket = [...this.players].find(([, held]) => held.player === player)?.[0];
    if (socket) this.dismiss(socket, code, reason);
  };

  /** Closes a socket and takes its player out at once, so no snapshot is sent to it while it closes. */
  private dismiss(socket: WebSocket, code: number, reason: string): void {
    this.left(socket);
    socket.close(code, reason);
  }

  private left(socket: WebSocket): void {
    const held = this.players.get(socket);
    if (!held) return;
    this.players.delete(socket);
    this.ashore.delete(held.player);
    this.dwelling?.left(held.player);
    this.shore.left(held.player);
    const token = held.token;
    // After any word on the water still in flight, so leaving is the last the accounts hear.
    if (token)
      void (held.presenting ?? Promise.resolve()).then(() => this.env.ACCOUNTS.present(token, null)).catch(() => false);
    const keeper = this.tester ?? this.keeper;
    const part = () => partFrom(this.room, keeper, held.player, (call) => this.guarded(call, undefined));
    partWhenSettled({ outpost: this.outpost, dwelling: this.dwelling }, held.player, part);
    this.breach?.left(held.player);
    const others = this.open().filter((each) => each !== socket);
    if (others.length === 0 && this.ticking) {
      clearInterval(this.ticking);
      this.ticking = null;
    }
    if (others.length === 0 && privateRun(this.name) && !this.closing)
      this.closing = setTimeout(() => {
        this.closing = null;
        // The next to come opens a fresh run, its clock from its own first tick.
        if (this.open().length > 0) return;
        this.opened = null;
        this.ticks = 0;
      }, RUN_LINGER_MS);
  }

  /** The sockets still open, and not one this object has already let go of. */
  private open(): WebSocket[] {
    return [...this.players.keys()].filter((socket) => socket.readyState === WebSocket.OPEN);
  }

  /** A call into the room; if the room's WebAssembly traps, it cannot be trusted again: every player is told and the
   *  object starts over. */
  private guarded<T>(call: () => T, fallback: T): T {
    try {
      return call();
    } catch {
      this.trapped();
      return fallback;
    }
  }

  /** The room's WebAssembly trapped: every player is told and the object starts over. */
  private trapped(): void {
    for (const socket of this.players.keys()) socket.close(1011, 'the room failed');
    this.ctx.abort('the room trapped');
  }

  /** Ticks the room as often as its clock says, catching up whole ticks the timer was late for. */
  private startTicking(): void {
    if (this.ticking) return;
    const tickMs = this.room.tickSeconds * 1000;
    this.started = Date.now() - this.ticks * tickMs;
    this.guarded(() => this.room.epoch(this.started), undefined);
    // Before the first tick, so a room just opened or woken from rest answers its first gear and asks by today.
    this.guarded(() => this.room.minute(Math.floor(Date.now() / MINUTE_MS)), false);
    this.ticking = setInterval(() => {
      const due = Math.floor((Date.now() - this.started) / tickMs);
      if (this.ticks >= due) return;
      while (this.ticks < due) {
        this.guarded(() => this.room.tick(), undefined);
        this.ticks++;
      }
      this.outpost?.tick();
      // Taken once, then cut for each player: on land what changed since the snapshot their screen last showed, and at
      // sea what the sea tells one goes to them alone.
      this.guarded(() => this.room.snapshotPrepare(), undefined);
      for (const socket of this.open()) {
        const held = this.players.get(socket);
        if (!held) continue;
        const snapshot = this.guarded(() => this.room.snapshotFor(held.player), new Uint8Array());
        // Each player's own gear goes to them alone, when it changed.
        const gear = this.guarded(() => this.room.gear(held.player), new Uint8Array());
        if (gear.length > 0) this.keeper?.changed(held.player);
        try {
          // Gear first, so the browser predicts a change of trim or arms from this snapshot on.
          if (gear.length > 0) socket.send(gear);
          if (snapshot.length > 0) socket.send(snapshot);
        } catch {
          // A socket that closed between the check and the send misses this snapshot; the rest still get theirs.
        }
      }
      const now = Date.now();
      // Said again before the last word lapses, for each player at sea, and at once when their ship crosses into
      // another water.
      const again = now - this.lastPresent >= PRESENT_EVERY_MS;
      if (again) this.lastPresent = now;
      if (now - this.lastKept >= 1000 || again)
        for (const held of this.players.values()) {
          if (!held.token) continue;
          const water = this.guarded(() => this.room.water(held.player), null);
          if (!again && water === held.water) continue;
          present(this.env.ACCOUNTS, this.name, held, water);
        }
      this.shore.due(now);
      if (now - this.lastKept >= 1000) {
        this.lastKept = now;
        void this.keeper?.due(now);
        this.guarded(() => this.room.minute(Math.floor(now / MINUTE_MS)), false);
        this.guarded(() => this.breach?.tick(now), undefined);
      }
    }, tickMs);
  }
}

/** Sends a WebSocket's join of `/room/<name>` to that room's object (`joinedRoom`); answers `/health`. */
export default {
  fetch(request: Request, env: Env): Response | Promise<Response> {
    const joined = joinedRoom(request);
    return typeof joined === 'string' ? env.ROOMS.getByName(joined).fetch(request) : joined;
  },
} satisfies ExportedHandler<Env>;
