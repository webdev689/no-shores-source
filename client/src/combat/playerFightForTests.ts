// The player in a fight in a room in the page, as the PlayerFight tests drive it: the room's module and the movement
// rules are the test's own, built from their wasm (`npm run wasm`).
import course from '../../../content/testground/course.json' with { type: 'json' };
import { LocalRoom } from '../network/localRoom.ts';
import type { GearMessage, Snapshot } from '../network/roomConnection.ts';
import type { Cards } from '../player/cards.ts';
import { type Dress, plainDress } from '../player/dressing.ts';
import type { Action, InputFrame } from '../player/input.ts';
import { newPlayer } from '../player/player.ts';
import { Walker } from '../player/walker.ts';
import { startCombatRules } from '../rules/combatRules.ts';
import type { MovementRules } from '../rules/movementRules.ts';
import { Fighting } from './fighting.ts';
import { PlayerFight } from './playerFight.ts';

/** A frame with these actions held, and those pressed this frame, the pointer held. */
export function controls(held: Action[] = [], pressed: Action[] = []): InputFrame {
  return {
    held: (action) => held.includes(action) || pressed.includes(action),
    pressed: (action) => pressed.includes(action),
    released: () => false,
    lookX: 0,
    lookY: 0,
    wheel: 0,
    locked: true,
  };
}

/** The player with a sword drawn (or `right`, once the room's gear wears it) in a fight in a room of `compiled` in the
 *  page, on the course `movement` is set to, standing at `start` (the course's own), the first person's hands
 *  standing in: each frame's button, pose, pace and spare are kept, what the forge warms, and the room's last word on
 *  the gear. */
export const playerFights =
  (compiled: WebAssembly.Module, movement: MovementRules) =>
  (right: string | null = 'sword_iron', start: { readonly x: number; readonly y: number } = course.start) => {
    const TICK = movement.tickSeconds;
    type State = { right?: string | null; pose?: unknown; pace?: unknown; spare?: unknown };
    type Shown = {
      attackPressed: boolean;
      aimHeld: boolean;
      right: unknown;
      pose: unknown;
      pace: unknown;
      spare: unknown;
      way: number | null;
    };
    const shown: Shown[] = [];
    const said: { gear: GearMessage | null } = { gear: null };
    const loads = { count: 0 };
    const hands = {
      strokes: () => 0,
      swing: null,
      muzzle: null,
      cancel: () => undefined,
      loaded: () => (loads.count += 1),
      update: (_seconds: number, button: { attackPressed: boolean; aimHeld?: boolean }, state: State) => {
        const { right = null, pose = null, pace = null, spare = null } = state;
        // The way, 1 to 6, the hands draw a swing begun now: their share of DFO's six, as the walker sets it.
        const way = button.attackPressed ? Math.floor(hands.strokes() * 6) + 1 : null;
        shown.push({
          attackPressed: button.attackPressed,
          aimHeld: button.aimHeld ?? false,
          right,
          pose,
          pace,
          spare,
          way,
        });
      },
    } as unknown as ConstructorParameters<typeof Walker>[2];
    const warmed: { right: string | null; glow: unknown; owner: unknown }[] = [];
    const forge = {
      frames: () => 4,
      draws: () => true,
      warm: (dress: Dress, _anims: unknown, glow: unknown, owner: unknown) =>
        warmed.push({ right: dress.outfit.right, glow, owner }),
      walking: () => null,
      pump: () => undefined,
      card: () => null,
    } as unknown as Cards;
    const dress = plainDress('human', 0.3);
    const you = { id: 1, x: 0, y: 0, z: 0, facing: 0, dress, anim: 'idle', frame: null, spin: false };
    you.dress = { ...dress, outfit: { ...dress.outfit, right, drawn: true } };
    const walker = new Walker(newPlayer(movement, start.x, start.y), you, hands, forge);
    let fight: Fighting | null = null;
    const room = LocalRoom.open(
      compiled,
      start,
      course.blocks,
      (snapshot: Snapshot) => fight?.receive(snapshot),
      (gear) => (said.gear = gear),
    );
    // Every input the page sends the room, counted.
    const sent = { count: 0 };
    const send = room.send.bind(room);
    room.send = (bytes) => {
      sent.count += 1;
      send(bytes);
    };
    const rules = startCombatRules(compiled);
    rules.setCourse(course.blocks);
    const fighting = new Fighting(rules, room);
    fight = fighting;
    room.pump(TICK);
    const player = new PlayerFight(fighting, rules, walker);
    const steps = fighting.steps(movement);
    let clock = 0;
    const frame = (
      input: InputFrame,
      bearer: { readonly charged: boolean } | null = null,
      running = true,
      seconds = TICK,
      hands = true,
      working = false,
    ) => {
      clock += seconds;
      const asked = { running, hands, markOf: () => null, zoomOf: () => 1, bearer, working };
      return player.frame(input, steps, seconds, clock, asked);
    };
    return { fighting, walker, shown, frame, said, warmed, loads, sent };
  };
