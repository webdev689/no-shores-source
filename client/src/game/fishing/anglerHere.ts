// Where the player stands for the rod, as the page judges a cast on foot: their feet and look, the rod kept, and
// whether the node is a social space or a home, where nothing is fished.
import type { GearState } from '../../network/gearMessages.ts';
import type { Walker } from '../../player/walker.ts';
import type { NodeInfo } from '../worldData.ts';
import type { AnglerHere } from './footFishing.ts';

/** The player in `node` as the rod sees them this frame. The look's pitch is the room's: up positive. */
export function anglerHere(
  node: NodeInfo,
  walker: Walker,
  gear: GearState | null,
  able: boolean,
  menu: boolean,
): AnglerHere {
  const { body, yaw, pitch, mounted } = walker.player;
  return {
    feet: [body.x, body.y, body.z],
    yaw,
    pitch: -pitch,
    rod: gear?.rod === true,
    skin: gear?.rodSkin ?? 0,
    mounted,
    able,
    social: node.kind === 'social' || node.dwelling !== undefined,
    pond: false,
    menu,
  };
}
