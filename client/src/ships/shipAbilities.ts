// The player's ship's abilities in a fight, as its bar shows them (`plus/seaFight.ts` ShipAbility), from the rules'
// view of its guns, its burst and its brace: each battery reloading, ready, borne on by the look or silent, the fire
// barrels with how many are left; the burst ready, running or recharging; the brace held or not; and the shot its
// guns take. Another ability is one more entry.
import type { ShipAbility } from '../plus/seaFight.ts';
import { type FightVessel, SIDE_NAMES, type SideName } from '../rules/fightRules.ts';

/** The keys the bar's keycaps show, each as a keycap draws it (`pad:` before a pad's button): the aim's, which lays a
 *  battery, the burst's, the brace's, and the step through the loads. */
export interface ShipKeys {
  readonly aim: string;
  readonly burst: string;
  readonly brace: string;
  readonly load: string;
}

/** The keys as the fight takes them before any is bound anew, and as the World Editor's fight always does. */
export const SHIP_KEYS: ShipKeys = { aim: 'Right button', burst: 'Shift', brace: 'C', load: 'Wheel' };

/** How long a burst drives the ship and then recharges, seconds (crates/naval/src/boost.rs BURST_S, RECHARGE_S): the
 *  rules send its clocks only as shares, so the bar counts its seconds by these. */
export const BURST_S = 4;
export const RECHARGE_S = 12;

const share = (value: number): number => (Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0);
const word = (name: string) => `${name[0]?.toUpperCase() ?? ''}${name.slice(1)}`;

/** Each battery's name on the bar, in DFO's words. */
const BATTERY_NAMES: Readonly<Record<SideName, string>> = {
  port: 'Port broadside',
  starboard: 'Starboard broadside',
  bow: 'Bow chasers',
  stern: 'Stern fire barrels',
};

/** The abilities of `player`'s ship in the bar's order (bow, port, starboard, stern, burst, brace, load), the look
 *  bearing on `looked` (none out of the fight's view), each with its key from `keys`. The battery the look bears on is
 *  lit whatever it is doing, as DFO's rose lights it; the stern's pause between barrels counts no seconds, as DFO's
 *  never does. Its guns are silent and it cannot burst once it is no longer afloat; going down, it no longer braces or
 *  loads either; braced, its guns hold; with no fire barrel left, its stern has none to roll. */
export function shipAbilities(player: FightVessel, looked: SideName | null, keys: ShipKeys = SHIP_KEYS): ShipAbility[] {
  const { guns, state } = player;
  const afloat = state === 'afloat';
  const heard = state !== 'sinking' && state !== 'sunk';
  const plain = { running: 0, laid: false } as const;
  const battery = (name: SideName): ShipAbility => {
    const index = SIDE_NAMES.indexOf(name);
    const left = Math.max(0, guns.left[index] ?? 0);
    const ready = left <= 0;
    const empty = name === 'stern' && guns.barrels <= 0;
    const unable = !afloat || guns.braced || empty;
    const lit = looked === name;
    const how = ready ? (lit ? 'laid, ready' : 'ready') : `${Math.ceil(left)} s to reload`;
    return {
      id: name,
      icon: name,
      name: BATTERY_NAMES[name],
      key: keys.aim,
      state: ready ? 'ready' : 'charging',
      unable,
      charge: ready ? 1 : share(guns.progress[index] ?? 0),
      left: name === 'stern' ? 0 : left,
      running: 0,
      laid: lit,
      said: !afloat ? 'guns silent' : guns.braced ? 'braced, holding fire' : empty ? 'no barrels' : how,
      ...(name === 'stern' ? { count: Math.max(0, guns.barrels) } : {}),
    };
  };
  const [burst, charged] = player.boost;
  const bursting = burst > 0;
  const recharge = (1 - share(charged)) * RECHARGE_S;
  const burstReady = !bursting && share(charged) >= 1;
  const burstHow = bursting ? 'bursting' : burstReady ? 'ready' : `${Math.ceil(recharge)} s to recharge`;
  return [
    battery('bow'),
    battery('port'),
    battery('starboard'),
    battery('stern'),
    {
      ...plain,
      id: 'burst',
      icon: 'burst',
      name: 'Burst',
      key: keys.burst,
      state: bursting ? 'active' : burstReady ? 'ready' : 'charging',
      unable: !afloat,
      charge: bursting ? 0 : share(charged),
      left: bursting ? share(burst) * BURST_S : recharge,
      running: bursting ? share(burst) : 0,
      said: afloat ? burstHow : 'cannot burst now',
    },
    {
      ...plain,
      id: 'brace',
      icon: 'brace',
      name: 'Brace',
      key: keys.brace,
      state: guns.braced ? 'active' : 'ready',
      unable: !heard,
      charge: 1,
      left: 0,
      running: guns.braced ? 1 : 0,
      said: !heard ? 'cannot brace now' : guns.braced ? 'braced' : 'ready',
    },
    {
      ...plain,
      id: 'load',
      icon: guns.load,
      name: `${word(guns.load)} shot`,
      key: keys.load,
      state: 'ready',
      unable: !heard,
      charge: 1,
      left: 0,
      said: heard ? 'loaded' : 'cannot load now',
    },
  ];
}
