// The passages' map: held in a passage zone, the held map shows the week's web instead of the land, as a land sheet
// (heldmap/landSheet.ts) the map paints as it paints any land: every zone a mark at its place on the island, a mission
// by its kind's glyph, named beside its mark by its foes' levels (a lamp by its number too); every way of the web
// faintly, the week's public way inked, the way the player has come as a track and the ways on from where they stand
// as footpaths. It is built
// only in a passage zone: the sea, the island's side and the land's map show nothing of the web.
import type { LandGlyph } from '../../heldmap/landGlyphs.ts';
import type { LandMark, LandSheet } from '../../heldmap/landSheet.ts';
import type { Point2 } from '../../islands/islePlan.ts';
import type { PassageDeal, PassageWeb, PassageZone } from '../../rules/passageRules.ts';

/** Each deal by its kind's name, the same word on its sign, the mouths' card, the tracker and the map. */
export const DEAL_KINDS: Readonly<Record<Exclude<PassageDeal, 'lamp'>, string>> = {
  skirmish: 'Skirmish',
  kindle: 'Kindle',
  hold: 'Hold',
  hunt: 'Hunt',
  reckoning: 'Reckoning',
  gauntlet: 'Gauntlet',
  ambush: 'Ambush',
  sever: 'Sever',
  vault: 'Vault',
  vein: 'Vein',
  reliquary: 'Reliquary',
};

/** Each deal's glyph and what the map's table calls it: a mission's, a vault's and a reliquary's its kind's own on the
 *  passages' ringed disc, a lamp's its lamp, a skirmish's and a vein's the land map's foes and resource. */
export const DEAL_MARKS: Readonly<Record<PassageDeal, { readonly glyph: LandGlyph; readonly word: string }>> = {
  skirmish: { glyph: 'foes', word: 'Skirmish' },
  kindle: { glyph: 'kindle', word: 'Kindle' },
  hold: { glyph: 'hold', word: 'Hold' },
  hunt: { glyph: 'hunt', word: 'Hunt' },
  reckoning: { glyph: 'reckoning', word: 'Reckoning' },
  gauntlet: { glyph: 'gauntlet', word: 'Gauntlet' },
  ambush: { glyph: 'ambush', word: 'Ambush' },
  sever: { glyph: 'sever', word: 'Sever' },
  vault: { glyph: 'strongbox', word: 'Vault' },
  vein: { glyph: 'resource', word: 'Vein' },
  reliquary: { glyph: 'reliquary', word: 'Reliquary' },
  lamp: { glyph: 'lamp', word: 'Lamp' },
};

/** The public way, as a sign, the mouths' card and the map's table say it. */
export const PUBLIC_WAY = 'Public way';

/** A lamp by its number, as the map, the mouths' choice and the tracker say it: "Lamp 2". */
export const lampWords = (lamp: number): string => `Lamp ${lamp}`;

/** A zone's foes' levels as the page says them, as the sea's map says a water's band: "15-18". */
export const levelsWords = ([low, high]: readonly [number, number]): string =>
  low === high ? `${low}` : `${low}-${high}`;

/** A zone's kind as the page names it: a lamp by its place among the lamps, any other deal by its kind's name. */
export const kindWords = (zone: Pick<PassageZone, 'deal' | 'lamp'>): string =>
  zone.deal === 'lamp' ? lampWords(zone.lamp ?? 1) : DEAL_KINDS[zone.deal];

/** How many levels over the player a zone's strongest foe stands before its levels are said in the loss colour:
 *  from there the player's blows barely harm it (crates/gear `power::gap`). */
export const HARD_LEVELS = 3;

/** Whether a zone's strongest foe stands `HARD_LEVELS` or more over a player of `level`. */
export const tooHard = (zone: Pick<PassageZone, 'levels'>, level: number | null): boolean =>
  !!zone.levels && level !== null && zone.levels[1] - level >= HARD_LEVELS;

/** Where the player is in the web: the zone they stand in, the zones they came through in order (the first behind a
 *  mouth of the patrol zone), the lamps they have lit this week, by number, and their level, where known. */
export interface PassageWhere {
  readonly here: number;
  readonly come: readonly number[];
  readonly lit: readonly number[];
  readonly level?: number;
}

/** How far past the web's farthest zones the sheet reaches, a share of its span. */
const MARGIN = 0.12;
/** A way's width on the map's ground: the island's metres, so a way across kilometres still reads. */
const WAY_M = 90;
/** The web as the held map shows it, with the span it opens at and where "You" stands, the sheet's
 *  metres; the patrol zone, by its name and place, where the page knows it. */
export function passageSheet(
  web: PassageWeb,
  where: PassageWhere,
  name: string,
  patrol: { readonly name: string; readonly at: Point2 } | null,
): { readonly sheet: LandSheet; readonly you: Point2 } {
  const byNumber = new Map(web.zones.map((zone) => [zone.number, zone]));
  const here = byNumber.get(where.here);
  if (!here) throw new Error(`the web holds no zone ${where.here}`);
  const places = [...web.zones.map((zone) => zone.at), ...(patrol ? [patrol.at] : [])];
  const [west, north] = [Math.min(...places.map((place) => place[0])), Math.min(...places.map((place) => place[1]))];
  const [east, south] = [Math.max(...places.map((place) => place[0])), Math.max(...places.map((place) => place[1]))];
  const margin = MARGIN * Math.max(east - west, south - north, 1);
  const origin: Point2 = [west - margin, north - margin];
  const local = (place: Point2): Point2 => [place[0] - origin[0], place[1] - origin[1]];
  // A lamp lit this week burns on the map; the patrol zone is the way in, its mouths' mark, named beside it.
  const lit = (zone: PassageZone) => zone.lamp !== null && where.lit.includes(zone.lamp);
  const marks: LandMark[] = web.zones.map((zone) => ({
    ...(lit(zone) ? { glyph: 'litLamp' as const, word: 'Lit lamp' } : DEAL_MARKS[zone.deal]),
    at: local(zone.at),
  }));
  if (patrol) marks.push({ glyph: 'passage', at: local(patrol.at), word: 'Way in' });
  // Each depth named once by its zones' foes' levels as their signs say them, its glyphs and the table saying their
  // kinds; a lamp by its number too, and lit this week said to be. The name stands by the outer end of those at a depth
  // that read the same, the lane farthest from the web's middle, where it has the most room.
  const label = (zone: PassageZone): string => {
    const lamp = zone.lamp !== null ? [`${lampWords(zone.lamp)}${lit(zone) ? ' lit' : ''}`] : [];
    return [...lamp, ...(zone.levels ? [`Foes ${levelsWords(zone.levels)}`] : [])].join(' · ');
  };
  const rows = new Map<string, PassageZone[]>();
  for (const zone of web.zones) {
    const key = `${zone.depth} ${label(zone)}`;
    rows.set(key, [...(rows.get(key) ?? []), zone]);
  }
  const middle = [(west + east) / 2, (north + south) / 2] as const;
  const outward = (zone: PassageZone) => Math.hypot(zone.at[0] - middle[0], zone.at[1] - middle[1]);
  const named = [...rows.values()].flatMap((row) => {
    const lanes = [...row].sort((one, other) => one.lane - other.lane);
    const ends = [lanes[0], lanes.at(-1)].filter((end) => end !== undefined);
    const [outer] = ends.sort((one, other) => outward(other) - outward(one));
    return outer && label(outer) ? [outer] : [];
  });
  const hard = (zone: PassageZone) => tooHard(zone, where.level ?? null);
  const come = where.come.flatMap((number) => {
    const zone = byNumber.get(number);
    return zone ? [local(zone.at)] : [];
  });
  const path = [...(patrol ? [local(patrol.at)] : []), ...come, local(here.at)];
  const ways = here.onward.flatMap((number) => {
    const zone = byNumber.get(number);
    return zone ? [{ track: false, width: WAY_M, points: [local(here.at), local(zone.at)], word: 'Ways on' }] : [];
  });
  // Every way of the web, faint, so a route can be planned past the ways on from here.
  const webWays = web.zones.flatMap((zone) =>
    zone.onward.flatMap((number) => {
      const to = byNumber.get(number);
      const points = [local(zone.at), local(to?.at ?? zone.at)];
      return to ? [{ track: false, faint: true, width: WAY_M, points, word: 'Other ways' }] : [];
    }),
  );
  // The week's public way, inked from zone to zone, so players in public rooms find where the others pass.
  const publicWay = web.zones.flatMap((zone) =>
    !zone.public
      ? []
      : zone.onward.flatMap((number) => {
          const to = byNumber.get(number);
          return to?.public
            ? [{ track: false, inked: true, width: WAY_M, points: [local(zone.at), local(to.at)], word: PUBLIC_WAY }]
            : [];
        }),
  );
  const sheet: LandSheet = {
    name,
    origin,
    width: east - west + 2 * margin,
    height: south - north + 2 * margin,
    // The whole web: no span is too wide, so the map opens at the least scale, every mark inside it, and the wheel
    // draws in to the names that stand too close to be lettered from there.
    span: Number.POSITIVE_INFINITY,
    sea: [],
    coast: [],
    relief: [],
    index: [],
    rivers: [],
    grounds: [],
    walks: [],
    paths: [
      ...webWays,
      ...publicWay,
      ...(path.length > 1 ? [{ track: true, width: WAY_M, points: path, word: 'The way you came' }] : []),
      ...ways,
    ],
    standing: [],
    low: [],
    overhead: [],
    plants: [],
    ring: [],
    places: [
      ...named.map((zone) => ({ name: label(zone), at: local(zone.at), near: true, loss: hard(zone) })),
      ...(patrol ? [{ name: patrol.name, at: local(patrol.at), near: true }] : []),
    ],
    marks,
  };
  return { sheet, you: local(here.at) };
}
