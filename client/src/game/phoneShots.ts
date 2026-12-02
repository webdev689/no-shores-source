// Pictures of the HUD as a phone shows it, headless (`tools/uiShot.mjs`), over a plain dusk in place of the world: on
// foot in a fight and out of one, dead, and with the use prompt up; foes beside the view marked at its edge; the
// gestures' marks; laid for the left hand, and with Large buttons; each at the size the shot is drawn at (390 by 844
// upright, 360 by 640, 844 by 390 sideways). The game never imports it.
import { viewProjection } from '../editor/orbit.ts';
import type { MarkedFoe } from '../combat/foeBars.ts';
import { Hud as FightHud, type HudFrame } from '../combat/hud.ts';
import type { GearItem, GearState } from '../network/gearMessages.ts';
import { abilityPictures } from '../player/artGlyphs.ts';
import { KINDS, WORN } from '../player/gear.ts';
import type { FighterView } from '../rules/fighters.ts';
import { PHONE } from '../player/phone.ts';
import type { Node } from '../ui/node.ts';
import type { Interface } from '../ui/ui.ts';
import { type OnFoot, keysShown, withFollow, withMapAndChat } from './hints.ts';
import { Hud } from './hud.ts';
import { AcquiredFeed } from './acquiredFeed.ts';
import { hudKeys } from './controls.ts';
import type { GearHere } from './gearScreen.ts';
import { sizesOf } from './gearNodes.ts';
import { capFace } from './hudParts.ts';
import { noticeNode } from './obtained.ts';
import { XpBar } from './xpBar.ts';
import type { ItemPictures } from '../player/itemPictures.ts';
import { NOTHING, PhoneControls } from './phoneControls.ts';
import { NO_TOUCH, stickHome, TOUCH } from '../player/touch.ts';

const DUSK = '#4a5662';
const DRAWN: OnFoot = {
  worn: 1,
  drawn: true,
  ranged: false,
  aiming: false,
  daggers: false,
  mounted: false,
  mode: 'ground',
  free: false,
};

const BODY: FighterView = {
  x: 0,
  y: 0,
  z: 0,
  facing: 0,
  mode: 'ground',
  crouched: false,
  aim: 0,
  side: 'players',
  arms: 0,
  health: 64,
  healthMax: 100,
  grace: 40,
  graceMax: 100,
  target: null,
  action: { kind: 'idle' },
  charges: 2,
  meter: 0.4,
};

/** A worn weapon of `kind` in loadout `slot`. */
const item = (kind: string, slot: number, rarity: number): GearItem =>
  ({
    id: 10 + slot,
    kind: KINDS.indexOf(kind as (typeof KINDS)[number]),
    rarity,
    level: 1,
    named: null,
    name: 0,
    resource: null,
    breach: false,
    hard: false,
    xp: 0,
    xpMost: 1,
    bought: 0,
    chosen: [],
    bucket: slot,
    at: WORN + slot,
    attack: 10,
    defense: 0,
    prestige: 0,
    columns: [],
    price: 0,
    element: 0,
    source: 0,
  }) as GearItem;

const GEAR = {
  items: [item('sword', 0, 2), item('crossbow', 1, 1)],
  ammo: 4,
  ammoMost: 24,
} as unknown as GearState;

/** A frame of the fight's display at `width` by `height`: a Warden fought ahead and a Gunner beside it, or none; and
 *  where `beside`, a foe off the view to the left and one to the right winding up a lunge on the player. */
function fightFrame(width: number, height: number, fight: boolean, dead: boolean, beside = false): HudFrame {
  const matrix = viewProjection(
    { targetX: 0, targetY: 0, targetZ: 1.7, yaw: 0, pitch: -0.5, distance: 9 },
    width / height,
  );
  const own: FighterView = { ...BODY, ...(dead && { health: 0, action: { kind: 'dead', elapsed: 60 } as const }) };
  const foe = (id: number, name: string, rank: number, x: number, y: number): MarkedFoe => ({
    id,
    name,
    rank,
    faction: 'The Grey Tithe',
    phase: 1,
    alert: 2,
    level: 5,
    view: { ...BODY, side: 'foes', x, y, health: 90, healthMax: 150, target: 1 },
  });
  const foes = fight ? [foe(13, 'Tithe Warden', 3, 0, -5), foe(12, 'Tithe Gunner', 2, 3, -8)] : [];
  if (beside) {
    const winding: FighterView['action'] = {
      kind: 'telegraph',
      shape: 'lunge',
      elapsed: 10,
      windup: 40,
      origin: [11, -2, 0],
      bearing: 0,
      ahead: 1,
      iron: false,
      feintAt: null,
    };
    foes.push(foe(14, 'Tithe Gunner', 2, -9, 1), {
      ...foe(15, 'Tithe Warden', 3, 11, -2),
      view: { ...foe(15, '', 3, 11, -2).view, target: 1, action: winding },
    });
  }
  return {
    own: { ...own, target: fight ? 13 : null },
    foes,
    where: (id) =>
      id === 1 ? [0, 0, 0] : ((view) => (view ? [view.x, view.y, 0] : null))(foes.find((each) => each.id === id)?.view),
    matrix,
    width,
    height,
    events: [],
    player: 1,
    firstPerson: false,
    lost: null,
    groundAt: null,
    abilities: { art: 1, animaShare: 0.6, tenets: [0.35, 1] },
    arms: { gear: GEAR, loadout: 0, drawn: true, dress: null },
  };
}

/** What a shot shows: in a fight or not, dead, and the use prompt up; foes beside the view, the gestures' marks, laid
 *  for the left hand, Large buttons. */
export interface Moment {
  readonly fight: boolean;
  readonly dead: boolean;
  readonly use: boolean;
  readonly beside?: boolean;
  readonly gestures?: boolean;
  readonly left?: boolean;
  readonly large?: boolean;
}

/** Each shot's displays, kept across its frames. */
const kept = new Map<string, { hud: Hud; fight: FightHud; phone: PhoneControls; bar: XpBar; feed: AcquiredFeed }>();

/** The gear before and after a few gains, which the Acquired feed shows. */
const BEFORE = { ...GEAR, xp: 0n, aurem: 10, stocks: [], resources: [0, 0], vestiges: [], drops: [] } as GearState;
const AFTER = { ...BEFORE, xp: 120n, aurem: 130, resources: [3, 0] } as GearState;

/** The phone's HUD over dusk in a view `ui` sizes, as `moment` has it. */
export function phoneOver(ui: Interface, moment: Moment): Node {
  [PHONE.on, PHONE.left, PHONE.large] = [true, moment.left ?? false, moment.large ?? false];
  const { width, height } = ui.size;
  [PHONE.width, PHONE.height, PHONE.upright] = [width, height, height >= width];
  const name = `${width}x${height} ${JSON.stringify(moment)}`;
  let shot = kept.get(name);
  if (!shot) {
    Math.random = () => 0.5;
    // The keycaps as the game binds them, which a phone names by touch or not at all (`hudKeys`).
    const fight = new FightHud(abilityPictures, null, () => [], { caps: () => hudKeys(), face: capFace });
    let gear = BEFORE;
    let clock = 0;
    const feed = new AcquiredFeed(
      () => ({ gear }) as unknown as GearHere,
      () => null as unknown as ItemPictures,
      () => clock,
    );
    feed.look();
    [gear, clock] = [AFTER, 10_000];
    shot = { hud: new Hud(), fight, phone: new PhoneControls(), bar: new XpBar(), feed };
    shot.bar.set('character', 0.62, true, false);
    shot.hud.veil(null);
    shot.hud.place('Overlook', 'Social space · Saltmere');
    shot.hud.onBesides(() => ({ fight: true, bossed: false, speaking: false, map: false }));
    for (let step = 0; step < 10; step++)
      shot.fight.update(fightFrame(width, height, moment.fight, moment.dead, moment.beside), 1 / 60);
    if (moment.gestures) gesturesMade(shot.phone, width, height);
    kept.set(name, shot);
  }
  const { hud, fight, phone, bar, feed } = shot;
  // Fallen in the fight, Respawn offered and a Breach's company followed (`withFollow`).
  const fallen = moment.dead
    ? { offered: true, canRespawn: true, line: 'Struck down by the Tithe Warden', waited: 1 }
    : null;
  hud.reach({ kind: 'inside' }, fallen);
  const strip = keysShown({ kind: 'inside' }, DRAWN, fallen);
  hud.strip(moment.dead ? withFollow(strip, 'Mara') : withMapAndChat(strip));
  hud.tasks.show({
    name: 'The Opening',
    task: 'Meet the houses',
    steps: [{ text: 'Hear the three houses' }, { text: 'Visit the Quartermaster' }],
  });
  hud.usePrompt.show(moment.use ? 'Speak with the Quartermaster' : null);
  hud.toast(moment.fight ? 'Tithe Warden is enraged' : 'Saved');
  hud.notices(['Gained 120 XP']);
  // In the fight a thumb holds the stick, leant up and right; out of it the stick waits.
  const home = stickHome(width, height);
  const ring =
    moment.fight && !moment.dead
      ? { x: home.x, y: home.y - 20, knobX: home.x + 30, knobY: home.y - 50, reach: TOUCH.reach }
      : null;
  phone.show({
    ...NOTHING,
    where: moment.dead ? 'dead' : 'foot',
    ring,
    arms: fight.phoneArms,
    top: { map: !moment.dead, chat: true, horse: !moment.dead, leave: moment.fight || moment.dead ? null : 0.4 },
    follow: moment.dead,
  });
  // Out of the fight a notice of a weapon obtained stands; in it the feed says what was gained.
  const notice = {
    title: 'Portwatch Saber',
    line: 'Rare. Press {key} to open your inventory.',
    icon: null,
    key: 'inventory',
  };
  return {
    width: 'grow',
    height: 'grow',
    fill: DUSK,
    children: [
      // Dead, the fight's display has fallen away (`FootView.fallAway`).
      !moment.dead && fight.node(ui),
      hud.node(ui),
      bar.node(ui.size, true),
      !moment.fight && !moment.use && noticeNode(notice, ui.size, 1),
      moment.fight && feed.node(sizesOf(ui.size.width, ui.size.height, 2), ui.size, false),
      phone.node(ui),
    ],
  };
}

/** The gestures' marks as a moment after each was made: a tap's ring, a swipe's streak toward the right and up, and a
 *  hold's ring risen, on a phone `width` by `height`. */
function gesturesMade(phone: PhoneControls, width: number, height: number): void {
  const read = { ...NO_TOUCH };
  const [middle, high] = [width / 2, height * 0.3];
  phone.gestures.frame({ ...read, tap: { x: middle + 40, y: high } }, 'foot', 0);
  phone.gestures.frame({ ...read, swipe: { x: 0.8, y: 0.6 }, from: { x: middle - 90, y: high + 60 } }, 'foot', 0.04);
  phone.gestures.frame({ ...read, holding: true, from: { x: middle + 30, y: high + 140 } }, 'foot', 0.06);
  phone.gestures.frame({ ...read, holding: true, from: { x: middle + 30, y: high + 140 } }, 'foot', 0.1);
}

export const phoneCalmShot = (ui: Interface): Node => phoneOver(ui, { fight: false, dead: false, use: false });
export const phoneFightShot = (ui: Interface): Node => phoneOver(ui, { fight: true, dead: false, use: false });
export const phoneDeadShot = (ui: Interface): Node => phoneOver(ui, { fight: true, dead: true, use: false });
export const phoneUseShot = (ui: Interface): Node => phoneOver(ui, { fight: false, dead: false, use: true });
export const phoneBesideShot = (ui: Interface): Node =>
  phoneOver(ui, { fight: true, dead: false, use: false, beside: true });
export const phoneGesturesShot = (ui: Interface): Node =>
  phoneOver(ui, { fight: true, dead: false, use: false, gestures: true });
export const phoneLeftShot = (ui: Interface): Node =>
  phoneOver(ui, { fight: true, dead: false, use: false, beside: true, left: true });
export const phoneLeftCalmShot = (ui: Interface): Node =>
  phoneOver(ui, { fight: false, dead: false, use: false, left: true });
export const phoneLargeShot = (ui: Interface): Node =>
  phoneOver(ui, { fight: true, dead: false, use: false, large: true });
