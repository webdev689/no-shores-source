// A test rig for the spells' looks: a fight holding just what `SpellLooks` reads, the room's spells as it sends them,
// and how the laid marks are measured (their colours, how near a point they come, their height). Shared by the tests
// of the spells' looks and of the Animas as they are drawn, so each drives the looks the page really lays.
import { GLOW_RAMPS, type GlowElement } from '../elementGlow.ts';
import type { SeenSpell } from '../network/artMessages.ts';
import type { Action, Statuses } from '../rules/fighters.ts';
import type { Fighting } from './fighting.ts';
import { MARK_FLOATS } from './marks.ts';
import { SpellEffects } from './spellEffects.ts';

export type Point = readonly [number, number, number];

export const OWN = 1;
export const OTHER = 2;
export const EYE: Point = [0, 8, 1.6];
export const TICK = 1 / 60;
export const NONE: Statuses = {
  crit: 0,
  expose: 0,
  charge: 0,
  haste: 0,
  linked: 0,
  veiled: 0,
  tempest: 0,
  lashes: 0,
  chargeImmune: 0,
};

/** A spell of `kind` cast by the player in `art`, as the room sends it, with `more` over its plain fields. */
export const spellOf = (kind: number, art: number, more: Partial<SeenSpell> = {}): SeenSpell => ({
  id: 10 + kind,
  kind,
  caster: OWN,
  art,
  at: [0, 0, 1],
  heads: null,
  seeks: null,
  age: 5,
  life: 30,
  radius: 4,
  ...more,
});

/** A fight holding just what the spells' looks read: the room's tick, its spells, the player's own fighter (where it
 *  stands, aims and what it does), the other players and the foes. */
export function fightOf({
  spells = new SpellEffects(),
  own = NONE,
  feet = [0, 0, 0] as Point,
  aim = 0,
  others = new Map<number, { body: object; fighter: Float64Array | null }>(),
  foes = new Map<number, object>(),
  tick = 100,
  action = { kind: 'idle' } as Action,
}: {
  spells?: SpellEffects;
  own?: Statuses;
  feet?: Point;
  aim?: number;
  others?: Map<number, { body: object; fighter: Float64Array | null }>;
  foes?: Map<number, object>;
  tick?: number;
  action?: Action;
} = {}): Fighting {
  const [x, y, z] = feet;
  const fight = {
    roomTick: tick,
    spells,
    player: OWN,
    own: { x, y, z, aim, statuses: own, action },
    others,
    foes,
    castSent: null,
    spared: new Set<number>(),
    inBreach: false,
    bossRing: null,
  };
  return fight as unknown as Fighting;
}

/** The room's spells holding `seen`. */
export const withSpells = (...seen: SeenSpell[]): SpellEffects => {
  const spells = new SpellEffects();
  spells.take(seen);
  return spells;
};

/** The colours an element's glow ramp holds. */
export const stopsOf = (look: GlowElement) => new Set(GLOW_RAMPS[look].map((colour) => colour.join(',')));

/** The colours laid marks are drawn in. */
export const coloursIn = (out: readonly number[]) => {
  const found = new Set<string>();
  for (let start = 0; start < out.length; start += MARK_FLOATS) found.add(out.slice(start + 3, start + 6).join(','));
  return found;
};

/** How near any mark's vertex comes to `point`. */
export function nearestTo(marks: readonly number[], point: Point): number {
  let near = Infinity;
  for (let start = 0; start < marks.length; start += MARK_FLOATS) {
    const [x = 0, y = 0, z = 0] = [marks[start], marks[start + 1], marks[start + 2]];
    near = Math.min(near, Math.hypot(x - point[0], y - point[1], z - point[2]));
  }
  return near;
}

/** The marks' height, on average over their vertices. */
export function meanHeight(marks: readonly number[]): number {
  let [height, count] = [0, 0];
  for (let start = 0; start < marks.length; start += MARK_FLOATS) {
    height += marks[start + 2] ?? 0;
    count += 1;
  }
  return height / Math.max(1, count);
}

/** Every vertex of the laid marks. */
export function pointsOf(marks: readonly number[]): Point[] {
  const points: Point[] = [];
  for (let start = 0; start < marks.length; start += MARK_FLOATS)
    points.push([marks[start] ?? 0, marks[start + 1] ?? 0, marks[start + 2] ?? 0]);
  return points;
}

/** Every vertex of the laid marks drawn in `look`'s stops. */
export function pointsIn(marks: readonly number[], look: GlowElement): Point[] {
  const stops = stopsOf(look);
  const points: Point[] = [];
  for (let start = 0; start < marks.length; start += MARK_FLOATS)
    if (stops.has(marks.slice(start + 3, start + 6).join(',')))
      points.push([marks[start] ?? 0, marks[start + 1] ?? 0, marks[start + 2] ?? 0]);
  return points;
}

/** How much light the laid marks cast: each triangle's area times its opacity, over the triangles drawn in `look`'s
 *  stops (any, unless given) whose first corner stands within `within` metres of `near` (anywhere, unless given). */
export function lightOf(
  marks: readonly number[],
  { look, near, within = Infinity }: { look?: GlowElement; near?: Point; within?: number } = {},
): number {
  const stops = look ? stopsOf(look) : null;
  const corner = (index: number): Point => [marks[index] ?? 0, marks[index + 1] ?? 0, marks[index + 2] ?? 0];
  let light = 0;
  for (let start = 0; start + 3 * MARK_FLOATS <= marks.length; start += 3 * MARK_FLOATS) {
    if (stops && !stops.has(marks.slice(start + 3, start + 6).join(','))) continue;
    const [first, second, third] = [corner(start), corner(start + MARK_FLOATS), corner(start + 2 * MARK_FLOATS)];
    if (near && Math.hypot(first[0] - near[0], first[1] - near[1], first[2] - near[2]) > within) continue;
    const [oneX, oneY, oneZ] = [second[0] - first[0], second[1] - first[1], second[2] - first[2]];
    const [twoX, twoY, twoZ] = [third[0] - first[0], third[1] - first[1], third[2] - first[2]];
    const area = Math.hypot(oneY * twoZ - oneZ * twoY, oneZ * twoX - oneX * twoZ, oneX * twoY - oneY * twoX) / 2;
    light += area * (marks[start + 6] ?? 1);
  }
  return light;
}
