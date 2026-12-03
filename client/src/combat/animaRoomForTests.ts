// A fight on the Test Ground in a room in the page whose word reaches the page late, as a server's does: the rig the
// Anima prediction's tests drive the real room and the real page through.
import course from '../../../content/testground/course.json' with { type: 'json' };
import arts from '../../../content/arts/arts.json' with { type: 'json' };
import { ASKS } from '../network/gearMessages.ts';
import { LocalRoom } from '../network/localRoom.ts';
import type { Snapshot } from '../network/roomConnection.ts';
import { startCombatRules } from '../rules/combatRules.ts';
import type { Body, Controls, MovementRules } from '../rules/movementRules.ts';
import { type FightButtons, Fighting } from './fighting.ts';

export const TICK = 1 / 60;
export const STILL: Controls = {
  forward: 0,
  sideways: 0,
  yaw: 0,
  run: false,
  jump: false,
  crouch: false,
  mounted: false,
};
const UNPRESSED: FightButtons = { swing: false, shoot: false, guard: false, dodge: false, pitch: 0 };
/** How late the room's word reaches the page: a server's round trip, longer than an Anima's release. */
export const LATE = 24;

/** One tick of the rig: the page steps once with `buttons` and `controls`, each word on its way comes a tick nearer,
 *  and the room's clock runs a tick unless `held` (the room behind the page, as a catch-up burst leaves it). */
export interface RigTick {
  (buttons?: Partial<FightButtons>, options?: { readonly controls?: Partial<Controls>; readonly held?: boolean }): void;
}

/** A fight with a sword in hand, the room's word reaching it `late` ticks after it is sent, a foe standing a pace
 *  ahead (none if `foe` is false), and `art` worn at `level` with its Anima filled; `compiled` the room's module
 *  (`room_wasm.wasm`, which a test reads). */
export function swordsman(
  compiled: WebAssembly.Module,
  art: number,
  {
    late = LATE,
    foe = true,
    level = arts.levels.lasting.length,
  }: { late?: number; foe?: boolean; level?: number } = {},
) {
  let fight: Fighting | null = null;
  const coming: { snapshot: Snapshot; left: number }[] = [];
  const room = LocalRoom.open(compiled, course.start, course.blocks, (snapshot: Snapshot) =>
    coming.push({ snapshot, left: late }),
  );
  const rules = startCombatRules(compiled);
  rules.setCourse(course.blocks);
  const fighting = new Fighting(rules, room);
  fight = fighting;
  fighting.arms = rules.armsCode('sword_iron', null, true);
  room.pump(TICK);
  const steps = fighting.steps({ tickSeconds: TICK } as unknown as MovementRules);
  const tick: RigTick = (buttons = {}, { controls = {}, held = false } = {}) => {
    fighting.press({ ...UNPRESSED, ...buttons });
    steps.step({} as Body, { ...STILL, ...controls });
    for (const each of coming) each.left -= 1;
    while (coming[0] && coming[0].left <= 0) fight?.receive(coming.shift()!.snapshot);
    if (!held) room.pump(TICK);
  };
  const foeId = foe ? room.standFoe(8, 1, course.start.x, course.start.y - 0.8, Math.PI, 1) : null;
  const asks = [
    { kind: ASKS.wearArt, column: art },
    { kind: ASKS.grantArtLevel, column: art, level },
  ];
  for (const ask of [...asks, { kind: ASKS.grantArts }]) {
    fighting.askGear(ask);
    for (let count = 0; count < late + 15; count += 1) tick();
  }
  return { fighting, tick, room, foe: foeId };
}
