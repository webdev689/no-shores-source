// Offline QA: stands the player at a point of the loaded node, to picture many places in one page load. Only an
// offline page with `&spawn=` in its address installs it; online play never does.
import { QA_BOSS } from './bossMoments.ts';
import { insideRing, type Spot } from '../editor/placeDrawing.ts';
import type { Player } from '../player/player.ts';
import { FIRST_PERSON, type ViewMode } from '../player/playerCamera.ts';
import { SKY_NOW, type ToldSky } from '../sky/skyDriver.ts';
import { drawnWhole } from '../standIns.ts';
import { QA_EYE } from './camera.ts';
import { QA_SHIP } from './qaShip.ts';
import { QA_AHEAD } from './lateTicks.ts';
import { askRoom } from './qaRoom.ts';
import { doorOf, type Entrance } from './entrances.ts';
import type { PropTable } from '../models/tables.ts';
import type { Ring } from './bossRingLook.ts';
import { QA_RING } from './bossRingView.ts';
import { QA_RANK } from './rankLayer.ts';
import type { NodeInfo } from './worldData.ts';
import type { GearState } from '../network/gearMessages.ts';

/** East and south in metres, the bearing in degrees, and the camera: `first`, or `third,<m>[,<degrees looking
 *  down>]`. */
export type QaView = readonly [number, number, number, string];

/** The way a view looks: its bearing as the player's yaw, and its camera; null for a camera not understood, or where
 *  the point is outside the node's section, since the ground there is not loaded. */
export function qaLook(
  ring: readonly Spot[],
  [east, south, bearing, camera]: QaView,
): { yaw: number; pitch: number; view: ViewMode } | null {
  if (!insideRing(ring, [east, south])) return null;
  // Not `askedView`: the wheel's 10 m limit would pull a high view down.
  const [kind, metres, down] = camera.split(',');
  const distance = Number(metres);
  const pitch = down === undefined ? 0.1 : (Number(down) * Math.PI) / 180;
  if (kind !== 'first' && !(kind === 'third' && distance > 0 && Number.isFinite(pitch))) return null;
  const view = kind === 'first' ? FIRST_PERSON : { firstPerson: false, distance, shown: distance };
  return { yaw: (bearing * Math.PI) / 180, pitch, view };
}

/** What the page lends the hook: the node the player is on foot in, a way to arrive in a node (the room places the
 *  body, so only an arrival moves it), and the player. */
export interface QaHost {
  readonly node: () => NodeInfo | null;
  readonly arrive: (node: NodeInfo, facing: number) => Promise<void>;
  readonly walker: { player: Player };
  /** Whether the player lies dead. */
  readonly dead?: () => boolean;
  /** Sets out for the ship, as the menu's "Return to ship" does. */
  readonly sea?: () => void;
  /** The game's state, for a development page's picture steps: its flow says whether the player stands on foot, and
   *  the rooms it plays alone on foot and at sea take the hooks' asks (`qaRoom.ts`). */
  readonly game?: {
    readonly flow: { readonly mode: string };
    readonly foot?: {
      readonly link: unknown;
      readonly held?: { readonly entrances: { readonly entrances: readonly Entrance[] } };
      readonly context?: { readonly trips: { props(): PropTable | null } };
    } | null;
    readonly sea?: { readonly sighted: { readonly link: unknown } | null } | null;
  };
  /** The sky drawn, which a told sky overrides. */
  readonly sky?: { told: ToldSky | null };
}

/** Says why a hook did nothing, where the driver prints it (it prints the console's errors), and answers false. */
function refused(hook: string, why: string): false {
  console.error(`${hook}: ${why}`);
  return false;
}

/** Stands the camera at any point (east, south, up), looking along a bearing and down so many degrees, on foot, at
 *  sea and in the story alike; null lets it go back to the player's. */
export function qaEye(eye: readonly number[] | null): boolean {
  QA_EYE.shot = eye && {
    eye: [eye[0] ?? 0, eye[1] ?? 0, eye[2] ?? 0],
    yaw: ((eye[3] ?? 0) * Math.PI) / 180,
    pitch: ((eye[4] ?? 0) * Math.PI) / 180,
  };
  return true;
}

/** Puts `__qaView(view)`, `__qaEye(eye)` and `__qaWhere()` on `target` for the picture driver, when the page plays
 *  alone (`offline`) and asks for a spawn, and on a development page (`dev`) `__qaLook(view)`, `__qaSea()`,
 *  `__qaSky(weather)`, `__qaShip(look)`, `__qaRing(ring)`, `__qaRank(gear, clock)`, `__qaBoss(staged)`,
 *  `__qaClock(seconds)`, `__qaHold(held)`, `__qaHealth(share)`, `__qaFight(metres)` and `__qaDoors()` too; a
 *  development page lends `__qaGame` whether it plays alone or in a live room. A view arrives again in the same node
 *  with its point as the spawn, as `&spawn=` does, then sets the camera. Each hook answers whether it did, and one that
 *  did nothing says why on the console. */
export function installQaViews(
  target: object,
  search: string,
  offline: boolean,
  host: QaHost,
  dev: boolean = import.meta.env?.DEV ?? false,
): void {
  // A development page lends the game it plays to the driver's steps, a live room's too.
  if (dev) Object.assign(target, { __qaGame: host.game });
  if (!offline || !new URLSearchParams(search).has('spawn')) return;
  const hook = target as { __qaView?: (view: QaView) => Promise<boolean>; __qaWhere?: () => object };
  hook.__qaView = async (view) => {
    const node = host.node();
    const look = node && qaLook(node.ring, view);
    if (!node || !look) return false;
    await host.arrive({ ...node, spawns: [[view[0], view[1]]] }, look.yaw);
    host.walker.player = { ...host.walker.player, view: look.view, pitch: look.pitch };
    return true;
  };
  Object.assign(target, { __qaEye: qaEye });
  // `whole`: the last frames drew the place with nothing standing in, a layout's city built among it.
  hook.__qaWhere = () => {
    const { body, pitch, view } = host.walker.player;
    return { x: body.x, y: body.y, z: body.z, pitch, view, dead: host.dead?.() ?? false, whole: drawnWhole() };
  };
  if (!dev) return;
  // A development build's alone: turning the camera to a view without arriving again, so the room (and an event it
  // runs) plays on, the body staying; the way to sea; a told sky; and the game's state, which a picture's steps read
  // and drive.
  const lookAt = (view: QaView) => {
    const node = host.node();
    const look = node && qaLook(node.ring, view);
    if (!look) return false;
    host.walker.player = { ...host.walker.player, yaw: look.yaw, view: look.view, pitch: look.pitch };
    return true;
  };
  // The trip sets out only from on foot: under the arrival's veil, or already under way, it is not taken.
  const toSea = () => {
    const mode = host.game?.flow.mode;
    if (!host.sea) return refused('__qaSea', 'no way to sea lent');
    if (mode !== 'foot') return refused('__qaSea', `the player is ${mode ?? 'nowhere'}, not on foot`);
    host.sea();
    return host.game?.flow.mode === 'loading' || refused('__qaSea', 'the trip to the ship was not taken');
  };
  // The sky as told: the weather's parts given (`{ cloud: 1, falling: 1 }`) over the sky's own now, at world time
  // `worldS` (now unless given), its clouds held still; null gives the world's sky back.
  const tellSky = (weather: Partial<ToldSky['weather']> | null, worldS = SKY_NOW.current.worldS) => {
    const { reading } = SKY_NOW.current;
    if (!host.sky || !reading) return refused('__qaSky', host.sky ? 'the sky has not come yet' : 'no sky lent');
    host.sky.told = weather && {
      hourS: worldS,
      worldS,
      weather: Object.assign({ ...reading }, weather),
      strikes: [],
    };
    return true;
  };
  // The own ship's hull, dress and emblem (`{ hull: 2, dress: [2, 17, 25, 37, 45], emblem: 4 }`); null lets it go.
  const dressShip = (look: (typeof QA_SHIP)['look']) => ((QA_SHIP.look = look), true);
  // A boss's ring stood round a point (`[east, south, radius]`), drawn as the room's would be; null lets it go.
  const standRing = (ring: Ring | null) => ((QA_RING.ring = ring), true);
  // A story mission's boss staged as the story would have him (`{ atFight: true }`, `{ call: true }`).
  const stageBoss = (staged: Partial<typeof QA_BOSS>) => (Object.assign(QA_BOSS, staged), true);
  // The page's clock moved on by `seconds` at the next frame, so a breath, a light's breathing or a flicker can be
  // pictured at a moment of its own: a headless frame moves it too little.
  const clockAhead = (seconds: number) =>
    Number.isFinite(seconds) && seconds > 0
      ? ((QA_AHEAD.seconds += seconds), true)
      : refused('__qaClock', `${seconds} is not seconds ahead`);
  // The page's clock held still between `__qaClock` steps (`true`), so an effect a tenth of a second long is pictured
  // at a moment of its own; `false` lets it run.
  const holdClock = (held: boolean) => ((QA_AHEAD.held = held), true);
  // The player's own health set to `share` of their most (0 fells them), on foot in the room played alone.
  const health = async (share: number) => {
    const link = host.game?.foot?.link;
    if (!link) return refused('__qaHealth', `the player is ${host.game?.flow.mode ?? 'nowhere'}, not on foot`);
    const answer = await askRoom(link, { ask: 'health', share });
    if (answer === null) return refused('__qaHealth', 'the room is no room played alone');
    return answer === 1 || refused('__qaHealth', `the room did not take ${share} as a share of the player's health`);
  };
  // Each of a patrol's entrances' doors as its room last gave them: the door's middle, the way its face looks out and
  // its sill (null for a model with no door), for a plan to picture each from its front.
  const doors = () => {
    const foot = host.game?.foot;
    const props = foot?.context?.trips.props() ?? null;
    if (!foot?.held || !props)
      return (refused('__qaDoors', 'the player is not on foot, or the props are not read'), []);
    return foot.held.entrances.entrances.map((entrance) => {
      const door = doorOf(entrance, props);
      return door && { middle: door.middle, out: door.out, bottom: door.bottom };
    });
  };
  // A sea fight started offline: a captain stood `metres` east of the player's ship, which meets it.
  const fight = async (metres = 300) => {
    const link = host.game?.sea?.sighted?.link;
    if (!link) return refused('__qaFight', `the player is ${host.game?.flow.mode ?? 'nowhere'}, not at sea in a room`);
    const answer = await askRoom(link, { ask: 'hostile', metres });
    if (answer === null) return refused('__qaFight', 'the room is no room played alone');
    if (answer === -1)
      return refused(
        '__qaFight',
        "this room module has no picture door: route the page's room.wasm to the scratch one",
      );
    return answer === 1 || refused('__qaFight', 'no ship of the player at sea to meet');
  };
  // The gear the rank-ups read in the room's place: its level, shares and ship (`{ level: 10, toNext: 0.4, ship: {
  // level: 7, toNext: 0.5 } }`), each call a message of its own, and the seconds their clock stands at (the page's
  // own unless given); null lets it go.
  const rank = (gear: GearState | null, clock: number | null = null) => (
    Object.assign(QA_RANK, { gear: gear && { ...gear }, clock }),
    true
  );
  Object.assign(target, {
    __qaRank: rank,
    __qaLook: lookAt,
    __qaSea: toSea,
    __qaSky: tellSky,
    __qaShip: dressShip,
    __qaRing: standRing,
    __qaBoss: stageBoss,
    __qaClock: clockAhead,
    __qaHold: holdClock,
    __qaHealth: health,
    __qaFight: fight,
    __qaDoors: doors,
  });
}
