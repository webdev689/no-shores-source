// Grace Felled on a phone, for headless pictures (`tools/uiShot.mjs`): the fight's display over a view `ui` sizes,
// the player's own fighter Felled from the first frame, so the words strike in and stand as the game draws them.
import { Hud as FightHud } from '../combat/hud.ts';
import { viewProjection } from '../editor/orbit.ts';
import { abilityPictures } from '../player/artGlyphs.ts';
import { PHONE } from '../player/phone.ts';
import type { FighterView } from '../rules/fighters.ts';
import type { Node } from '../ui/node.ts';
import type { Interface } from '../ui/ui.ts';

const huds = new WeakMap<Interface, FightHud>();

const FELLED = {
  ...{ x: 0, y: 0, z: 0, facing: 0, mode: 'ground', crouched: false, aim: 0, side: 'players', arms: 0 },
  ...{ health: 80, healthMax: 100, grace: 0, graceMax: 100, target: null, charges: 2 },
  action: { kind: 'staggered', elapsed: 0, cause: 'felled' },
} as unknown as FighterView;

/** The fight's display with the player Felled, a frame on each call. */
export function felledShot(ui: Interface): Node {
  const { width, height } = ui.size;
  [PHONE.on, PHONE.width, PHONE.height, PHONE.upright] = [true, width, height, height >= width];
  const fight = huds.get(ui) ?? new FightHud(abilityPictures);
  huds.set(ui, fight);
  const matrix = viewProjection({ targetX: 0, targetY: 0, targetZ: 1.7, yaw: 0, pitch: -0.5, distance: 9 }, 1);
  const where = () => [0, 0, 0] as const;
  const frame = { own: FELLED, foes: [], where, matrix, width, height, events: [], player: 1 };
  fight.update({ ...frame, firstPerson: false, lost: null, groundAt: null }, 1 / 60);
  return { width: 'grow', height: 'grow', fill: '#24303a', children: [fight.node(ui)] };
}
