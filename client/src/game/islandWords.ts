// What the island's tiles say, docked at its port or gone ashore on its coast, in place of marks on the map: its port
// (a snapshot of the city, its counters and its moorings), the Playlist beside it, the region's town to explore from,
// its patrol zones and Elite Dungeons, the region's own dungeons of the day, and in Overlook's region its guild
// outposts, each with its levels, its state and what a click on it does, in words short enough for a tile. The day's
// and week's draws (`activities.ts`) add what is on there today and this week; before they are read it says what the
// island holds alone.
import type { QuestState } from '../network/questMessages.ts';
import type { Point2 } from '../overworld/ground.ts';
import { nearestRegion, regionHolds, regionWords } from '../overworld/regions.ts';
import { dayOf, drawnTier, openTiers, type RegionDungeon, regionDungeons } from '../../../server/regionDungeons.ts';
import type { Activities, Gates } from './activities.ts';
import { type IconName, modifierIcon } from './journalIcons.ts';
import { dayDungeonTier, levelWords } from './activityWords.ts';
import { veilWords } from './explore/forestWays.ts';
import { ISLANDS } from './hudLaw.ts';
import type { Landmass } from './landmass.ts';
import { isCitySocial, isExploreHub, LOCKED_WORDS, portOf, socialLater, socialLocked } from './nodes.ts';
import { type Mission, missionOfGoal } from './missions.ts';
import { openGoals } from './quests/questBook.ts';
import { lockedWords, type NodeKind, type NodeInfo } from './worldData.ts';
import { inSentence } from '../inSentence.ts';

/** What choosing an entry does: lands at its node (a town's too), opens its Elite Dungeon's card or a region's
 *  dungeon's to go in from the sea, opens the Playlist beside the port, opens the region's outpost sites to choose
 *  from, or lands at the landing zone nearest a story mission's mouth. */
export type IslandDoes = 'land' | 'dungeon' | 'depths' | 'playlist' | 'outposts' | 'mission';

/** A detail a tile shows as a small icon in place of words: its icon, its colours where the icon takes others, what
 *  it says (read out, and the tile's label), and whether it stands dim. */
export interface IslandGlyph {
  readonly icon: IconName;
  readonly tones?: Readonly<Record<string, string>>;
  readonly says: string;
  readonly dim?: boolean;
}

/** One entry of the panel: its id (a node's, a town's under Explore, or the Playlist's `<city>-playlist`), its kind,
 *  its name and the line under it, its levels in short ("Lv 1–5"), its details as label and value and as glyphs, why
 *  it cannot be chosen if it cannot, and its press. An Elite Dungeon that is the week's Abyss is `abyss`. */
export interface IslandEntry {
  readonly id: string;
  readonly kind: NodeKind | 'playlist' | 'depths' | 'outposts' | 'explore';
  readonly name: string;
  readonly line: string;
  readonly levels: string | null;
  readonly rows: readonly (readonly [string, string])[];
  readonly glyphs: readonly IslandGlyph[];
  readonly shut: string | null;
  readonly act: { readonly words: string; readonly does: IslandDoes };
  readonly abyss?: boolean;
  /** The tier it is met at (0 Normal, 1 Elite, 2 Abyss), where it has one of its own: its edge and words wear it. */
  readonly tier?: number;
}

/** A region's dungeon of the day: which it is, the tier the character meets it at, and its style's word. */
export interface DepthsEntry extends IslandEntry {
  readonly dungeon: RegionDungeon;
  readonly tier: number;
}

/** The Outposts tile: its region's outpost sites, each a tile of its own once it is opened. */
export interface OutpostsEntry extends IslandEntry {
  readonly sites: readonly IslandEntry[];
}

/** The city whose region alone shows the Outposts tile. */
const OUTPOSTS_AT = 'overlook';

/** Each kind of tile in a word or two, said after its levels ("Lv 1–5 · Patrol zone"). */
export const KIND_WORDS: Readonly<Record<IslandEntry['kind'], string>> = {
  social: 'Port',
  playlist: 'Playlist',
  patrol: 'Patrol zone',
  dungeon: 'Elite Dungeon',
  depths: 'Dungeon',
  mission: 'Mission',
  boss: 'World boss',
  outpost: 'Outpost',
  outposts: 'Outposts',
  explore: 'Explore',
};

/** What kind of place an entry is, in a word or two: a region's dungeon by the tier it is met at. */
export const kindOf = (entry: Pick<IslandEntry, 'kind' | 'tier'>): string =>
  entry.kind === 'depths' ? `${TIER_WORDS[entry.tier ?? 0] ?? 'Normal'} dungeon` : KIND_WORDS[entry.kind];

/** A tile's line under its title: its levels and its kind, the kind left out where the title says it already. */
export const tagOf = (name: string, levels: string | null, kind: string): string =>
  [levels, name === kind ? null : kind].filter((part) => part !== null).join(' · ');

/** The whole panel: the island's name, where the ship lies off it, its level at Normal, its port and the Playlist
 *  when docked, and its places by kind. */
export interface IslandPanel {
  readonly title: string;
  readonly where: string;
  /** The island's levels at Normal in short, as a tile shows them. */
  readonly levels: string | null;
  readonly port: IslandEntry | null;
  readonly playlist: IslandEntry | null;
  readonly groups: readonly { readonly title: string; readonly entries: readonly IslandEntry[] }[];
}

/** The day's and week's draws and the character's gates, once read; and every node of the world by id, for the
 *  week's dungeons' names. */
export interface IslandFacts {
  readonly activities: Activities | null;
  readonly gates: Gates | null;
  readonly named: (id: string) => string;
  /** A dungeon's name by its seed and its style's key, as the rooms name it (`dungeon::named`). */
  readonly dungeonName?: (seed: number, style: string) => string;
  /** The character's story lane as its room last told it, for the mission under way. */
  readonly story?: QuestState | null;
}

/** The counters a social space keeps, as the panel names them, by the city crate's station kind. */
const COUNTERS: Readonly<Record<string, string>> = {
  mage: 'Mage',
  vault: 'Vault',
  armorsmith: 'Armorsmith',
  weaponsmith: 'Weaponsmith',
  tailor: 'Tailor',
  tack: 'Tack',
  stormcallers: 'the houses',
  lamplighters: 'the houses',
  veiled: 'the houses',
  harbourmaster: 'Harbourmaster',
  chandler: 'Chandler',
  mail: 'Postmaster',
  cabinetmaker: 'Cabinetmaker',
  angler: 'Angler',
};

/** The places by kind, in the order the panel lists them after the port and the Playlist. */
const GROUPS: readonly { readonly kind: NodeKind; readonly title: string }[] = [
  { kind: 'patrol', title: 'Patrol zones' },
  { kind: 'dungeon', title: 'Elite Dungeons' },
];

const LAND = { words: 'Land here', does: 'land' } as const;

/** The island's band at a tier (0 Normal to 2 Abyss), in words, once the draws are read. */
const bandOf = (facts: IslandFacts, continent: string, tier: number): string | null => {
  const band = facts.activities?.bands[continent]?.[tier];
  return band ? levelWords(band) : null;
};

/** A band in short, as a tile shows it: "Lv 1–5", "Lv 26". */
const shortBand = ([low, high]: readonly [number, number]): string =>
  low === high ? `Lv ${low}` : `Lv ${low}–${high}`;

/** The modifiers' icons, each saying its name, after `lead` where given ("Today: Burn (Shadow)"). */
const modifierGlyphs = (facts: IslandFacts, keys: readonly string[], lead?: string): IslandGlyph[] =>
  keys.flatMap((key) => {
    const icon = modifierIcon(key);
    const name = facts.activities?.modifiers[key]?.name ?? key;
    const says = lead ? `${lead}: ${name}` : name;
    return icon ? [{ icon: icon.name, ...(icon.tones && { tones: icon.tones }), says }] : [];
  });

/** Each detail's icon, by the label it is read under. */
const DETAIL_ICONS: Readonly<Record<string, IconName>> = {
  Counters: 'counters',
  Moorings: 'moorings',
  Dungeons: 'dungeon',
  'Dungeons of the day': 'dungeon',
  Resources: 'resources',
  Foes: 'foes',
  'Elite seas': 'seas-elite',
  'Abyss seas': 'seas-abyss',
  Blocks: 'blocks',
  Seals: 'seals',
  Company: 'company',
  Pays: 'cache',
  Kind: 'dungeon',
  Drawn: 'dawn',
  "Week's Elite": 'elite-dungeon',
  "Week's Abyss": 'abyss-dungeon',
  Rewards: 'cache',
  Sites: 'land',
};

/** The details as glyphs, each saying its label and value as the tile's label reads them; those labelled `dim`
 *  stand dim. */
const detailGlyphs = (rows: readonly (readonly [string, string])[], dim: readonly string[] = []): IslandGlyph[] =>
  rows.flatMap(([label, value]) => {
    const icon = DETAIL_ICONS[label];
    return icon ? [{ icon, says: rowWords([label, value]), ...(dim.includes(label) && { dim: true }) }] : [];
  });

/** A row as the card says it: "Today: Burn (Shadow)", or a row of several lines each on its own under its name. */
export const rowWords = ([label, value]: readonly [string, string]): string =>
  value.includes('\n') ? `${label}\n${value}` : `${label}: ${value}`;

/** The modifiers' names by their keys, as the draws name them. */
const modifierNames = (facts: IslandFacts, keys: readonly string[]): string =>
  keys.map((key) => facts.activities?.modifiers[key]?.name ?? key).join(', ');

/** A patrol zone's entry: its levels, its three dungeons, its resources, its foes' sites, and the harder seas. */
function patrolEntry(node: NodeInfo, facts: IslandFacts, shut: string | null): IslandEntry {
  const holds = [...new Set((node.resources ?? []).flatMap((place) => (place.holds ? [place.holds] : [])))];
  const resources = node.resources?.length
    ? `${node.resources.length} places${holds.length ? `: ${holds.join(', ')}` : ''}`
    : 'None';
  const harder = (tier: number) => facts.gates?.seas[tier] ?? bandOf(facts, node.continent, tier) ?? '—';
  const rows: [string, string][] = [
    ['Dungeons', 'Three'],
    ['Resources', resources],
    ['Foes', node.foes?.length ? `${node.foes.length} Grey Tithe sites` : 'The Grey Tithe'],
    ['Elite seas', harder(1)],
    ['Abyss seas', harder(2)],
  ];
  // A harder sea's glyph stands dim while the character may not sail it.
  const shutSeas = ['Elite seas', 'Abyss seas'].filter(
    (_label, tier) => (facts.gates?.seas[tier + 1] ?? null) !== null,
  );
  return { ...base(node, 'Patrol zone', facts, shut), rows, glyphs: detailGlyphs(rows, shutSeas), act: LAND };
}

/** An Elite Dungeon's entry: its run, its levels, whether it is one of the week's two, and its gate; its press opens
 *  its card to go in from the sea. */
function dungeonEntry(node: NodeInfo, facts: IslandFacts, shut: string | null): IslandEntry {
  const drawn = facts.activities;
  const week =
    drawn?.weekElite.place === node.id ? drawn.weekElite : drawn?.weekAbyss.place === node.id ? drawn.weekAbyss : null;
  const which = week && drawn && week === drawn.weekElite ? 'Elite' : 'Abyss';
  const rows: [string, string][] = [
    ['Blocks', 'Four or five, a Court'],
    ['Seals', 'Two or three, a Boss'],
    ['Company', 'Up to four, or matched'],
    ['Pays', 'Kills, cache and clear'],
  ];
  const glyphs: IslandGlyph[] = [
    ...detailGlyphs(rows),
    ...(week
      ? [
          {
            icon: which === 'Elite' ? 'elite-dungeon' : 'abyss-dungeon',
            says: `${which} of the week, level ${week.level}`,
          } as const,
          ...modifierGlyphs(facts, week.modifiers),
        ]
      : []),
  ];
  if (week) rows.push(['This week', `${which}, level ${week.level}, ${modifierNames(facts, week.modifiers)}`]);
  const gate = facts.gates?.eliteDungeon ?? null;
  return {
    ...base(node, 'Elite Dungeon', facts, shut ?? gate),
    rows,
    glyphs,
    act: { words: 'Go in from the sea', does: 'dungeon' },
    abyss: week !== null && which === 'Abyss',
  };
}

/** What every entry of a node starts from: its id, kind and name, its line (its kind and levels, or why it is shut),
 *  and why it is shut. */
function base(node: NodeInfo, kind: string, facts: IslandFacts, shut: string | null) {
  const band = bandOf(facts, node.continent, 0);
  const levels = facts.activities?.bands[node.continent]?.[0];
  const line = shut ?? (band ? `${kind} · ${band}` : kind);
  return { id: node.id, kind: node.kind, name: node.name, line, levels: levels ? shortBand(levels) : null, shut };
}

/** Why a node cannot be landed at: a patrol zone no one may enter yet, or a social space still locked. */
const shutOf = (node: NodeInfo): string | null =>
  node.locked === true
    ? lockedWords(node.name)
    : socialLocked(node.id)
      ? socialLater(node.id)
        ? LOCKED_WORDS
        : lockedWords(node.name)
      : null;

/** The port's snapshot: the city, whether its social space is open, its counters and its moorings. */
function portEntry(landmass: Pick<Landmass, 'plan' | 'nodes'>): IslandEntry | null {
  const port = portOf(landmass.plan);
  const social = landmass.nodes.find(isCitySocial);
  if (!port || !landmass.plan || !social) return null;
  const counters = [...new Set((social.stations ?? []).map((station) => COUNTERS[station.kind] ?? station.kind))];
  const shut = shutOf(social);
  const moorings = landmass.plan.social.moorings?.length ?? 0;
  const rows: [string, string][] = [
    ['Counters', counters.length ? counters.join(', ') : 'None yet'],
    ['Moorings', moorings ? `${moorings} ships by its pier` : 'Its roadstead'],
  ];
  return {
    id: social.id,
    kind: 'social',
    name: port.name,
    line: shut ? `Port city · ${shut}` : 'Port city · its plaza open',
    levels: null,
    rows,
    glyphs: detailGlyphs(rows),
    shut,
    act: { words: 'Land in its plaza', does: 'land' },
  };
}

/** A town's Explore tile: the region's hub, landed at from the sea. A town is no fight, so it names no levels. Its
 *  forest's dungeons of the day stand on it, each on a line of its own by the block, depth and tier to ride to, with
 *  the day's modifier. */
function exploreEntry(town: NodeInfo, facts: IslandFacts): IslandEntry {
  const shut = shutOf(town);
  const words = { id: town.id, kind: 'explore', name: town.name, line: shut ?? KIND_WORDS.explore } as const;
  const drawn = facts.activities;
  const today = (drawn?.ofTheDay ?? []).filter((one) => one.hub === town.id);
  const named = today.map((one) => `${veilWords(one.block, one.depth)}, ${dayDungeonTier(one.tier)}`);
  const rows: [string, string][] = today.length ? [['Dungeons of the day', named.join('\n')]] : [];
  // The day's modifier is carried at Elite and Abyss: it stands only beside a dungeon of either.
  const modified = drawn && today.some((one) => one.tier !== 'normal');
  const glyphs: IslandGlyph[] = [
    ...detailGlyphs(rows),
    ...(modified ? modifierGlyphs(facts, [drawn.dayModifier], 'Today') : []),
  ];
  if (modified) rows.push(['Today', modifierNames(facts, [drawn.dayModifier])]);
  return { ...words, levels: null, rows, glyphs, shut, act: { words: KIND_WORDS.explore, does: 'land' } };
}

/** The Outposts tile over a region's outpost sites, each landed at as a guild's outpost there, or the wild site. An
 *  outpost is no fight, so neither it nor a site names levels. */
function outpostsEntry(id: string, sites: readonly NodeInfo[]): OutpostsEntry {
  const siteOf = (site: NodeInfo, shut: string | null): IslandEntry => ({
    ...{ id: site.id, kind: site.kind, name: site.name, line: shut ?? 'Outpost', levels: null, rows: [], glyphs: [] },
    ...{ shut, act: LAND },
  });
  const rows: [string, string][] = [['Sites', sites.map((site) => site.name).join(', ')]];
  return {
    ...{
      id,
      kind: 'outposts',
      name: 'Outposts',
      line: `${sites.length} guild outpost site${sites.length === 1 ? '' : 's'}`,
      levels: null,
      rows,
    },
    ...{ glyphs: detailGlyphs(rows), shut: null, act: { words: 'Choose a site', does: 'outposts' } },
    sites: sites.map((site) => siteOf(site, shutOf(site))),
  };
}

/** The Playlist's banner beside a port city `city`: what is on today and this week. */
function playlistBanner(city: string, facts: IslandFacts): IslandEntry {
  const drawn = facts.activities;
  const rows: [string, string][] = drawn
    ? [
        ['Today', modifierNames(facts, [drawn.dayModifier])],
        ["Week's Elite", `${facts.named(drawn.weekElite.place)}, level ${drawn.weekElite.level}`],
        ["Week's Abyss", `${facts.named(drawn.weekAbyss.place)}, level ${drawn.weekAbyss.level}`],
        ['Rewards', 'Daily, and three a week'],
      ]
    : [['Rewards', 'Daily, and three a week']];
  return {
    id: `${city}-playlist`,
    kind: 'playlist',
    name: 'Playlist',
    line: 'Elite and Abyss, matchmade',
    levels: null,
    rows,
    glyphs: [...(drawn ? modifierGlyphs(facts, [drawn.dayModifier], 'Today') : []), ...detailGlyphs(rows)],
    shut: null,
    act: { words: 'Open the Playlist', does: 'playlist' },
  };
}

/** The tiers' words, by the gear crate's numbers. */
const TIER_WORDS = ['Normal', 'Elite', 'Abyss'] as const;
/** What each style is, in a few words. */
export const STYLE_WORDS: Readonly<Record<string, string>> = {
  crypt: 'A crypt of the dead',
  halls: 'A fortress hewn in the rock',
  cells: 'A gaol and its cells',
  sanctum: 'A sunken temple',
  caverns: 'Caverns of raw rock',
  mines: 'Worked-out mines',
};

/** The region's dungeons of the day, each at the tier the character meets it at, drawn among the tiers their level
 *  opens; none before the day's draws are read, or on an island no region cuts. */
function depthsEntries(island: string, region: number, facts: IslandFacts): DepthsEntry[] {
  const drawn = facts.activities;
  if (!drawn || region < 0) return [];
  const day = dayOf(drawn.minute);
  const open = openTiers(facts.gates?.seas);
  return regionDungeons(island, region, day).map((dungeon): DepthsEntry => {
    const id = `depths-${island}-r${region}-n${dungeon.slot}`;
    const tier = drawnTier(id, day, open);
    const band = drawn.bands[island]?.[tier];
    // Its tier is its skulls, its frame's tone and its line ("Elite dungeon"), so no row or glyph says it again.
    const rows: [string, string][] = [
      ['Kind', STYLE_WORDS[dungeon.style] ?? dungeon.style],
      ['Company', 'Alone or with your company'],
      ['Pays', 'Kills, chests and the cache'],
      ['Drawn', 'A new one each day'],
    ];
    const glyphs: IslandGlyph[] = [
      ...detailGlyphs(rows),
      ...(tier === 2 ? [{ icon: 'revive', says: 'Five revives shared; a wipe starts it over' } as const] : []),
    ];
    const name = facts.dungeonName?.(dungeon.seed, dungeon.style) ?? 'A dungeon';
    const kind = `${TIER_WORDS[tier] ?? 'Normal'} dungeon`;
    return {
      ...{ id, kind: 'depths', name, rows, glyphs, shut: null, dungeon, tier },
      line: band ? `${kind} · ${levelWords(band)}` : kind,
      levels: band ? shortBand(band) : null,
      act: { words: 'Go in from the sea', does: 'depths' },
      abyss: tier === 2,
    };
  });
}

/** The story mission the task walked leads to, while one does: a goal not yet met at its mouth (finding the way down,
 *  the guards there) or in its run (its fights and its boss); null for none, before its first such task and once its
 *  boss has fallen. */
export function missionUnderWay(story: QuestState | null | undefined): Mission | null {
  return (
    openGoals(story)
      .map(({ goal }) => missionOfGoal(goal))
      .find((mission) => mission !== null) ?? null
  );
}

/** The story's mission under way as its tile: its name, its levels, its kind (its caves, the harbour it is laid on, or
 *  its block of the forest), its company, and its press landing where its file names (`missionLanding`). */
function missionEntry(mission: Mission, node: NodeInfo, facts: IslandFacts): IslandEntry {
  const style = mission.style ?? '';
  const kind = mission.land
    ? 'A harbour the Grey Tithe hold, then its quay'
    : mission.forest
      ? 'A block of the forest past the gate'
      : `${STYLE_WORDS[style] ?? style}, then a dig still being worked`;
  const rows: [string, string][] = [
    ['Kind', kind],
    ['Company', 'Alone or with your company'],
    ['Landing', mission.landing],
  ];
  return {
    // Under a zone no one may enter yet, shut as the zone's own tile is.
    ...base(node, 'Story mission', facts, shutOf(node)),
    id: mission.id,
    kind: 'mission',
    name: mission.name,
    rows,
    glyphs: detailGlyphs(rows),
    act: { words: `Land at ${inSentence(mission.landing)}`, does: 'mission' },
  };
}

/** The panel over `landmass`, `docked` at its port or gone ashore on its coast. With the `ship`'s place, an island
 *  cut into regions shows the region it lies off (whose centre is nearest): its town to explore from, its places and
 *  its dungeons of the day, and the port and the Playlist only where it holds the port; the story's mission under way
 *  first, in the region of the town it is begun from; the Outposts tile over its outpost sites
 *  only where it holds Overlook. A desolate city's social space is no landing and is listed nowhere; the world boss is
 *  listed nowhere yet. */
export function islandPanelOf(
  landmass: Pick<Landmass, 'id' | 'plan' | 'nodes' | 'regions'>,
  docked: boolean,
  facts: IslandFacts,
  ship?: Point2,
): IslandPanel {
  const island = ISLANDS[landmass.id] ?? landmass.plan?.name ?? 'The island';
  const regions = landmass.regions ?? [];
  const region = ship ? nearestRegion(regions, ship) : null;
  const harbour = landmass.plan?.harbour ?? null;
  const portHere = !region || (harbour !== null && nearestRegion(regions, harbour) === region);
  const port = docked && portHere ? portEntry(landmass) : null;
  const city = docked && port && landmass.plan ? landmass.plan.id : null;
  const normal = facts.activities?.bands[landmass.nodes[0]?.continent ?? landmass.id]?.[0];
  const groups = GROUPS.flatMap(({ kind, title }) => {
    const entries = landmass.nodes
      .filter((node) => node.kind === kind && (!region || regionHolds(regions, region, node.id)))
      .map((node): IslandEntry => {
        const shut = shutOf(node);
        return kind === 'patrol' ? patrolEntry(node, facts, shut) : dungeonEntry(node, facts, shut);
      });
    return entries.length ? [{ title, entries }] : [];
  });
  const towns = landmass.nodes.filter(
    (node) => isExploreHub(node) && (!region || regionHolds(regions, region, node.id)),
  );
  if (towns.length)
    groups.unshift({ title: KIND_WORDS.explore, entries: towns.map((town) => exploreEntry(town, facts)) });
  // The story's mission under way stands first, in the region of the town it is begun from, where its press lands.
  const mission = missionUnderWay(facts.story);
  const zone = mission && landmass.nodes.find((node) => node.id === mission.node);
  if (mission && zone && (!region || regionHolds(regions, region, zone.id)))
    groups.unshift({ title: 'Story', entries: [missionEntry(mission, zone, facts)] });
  const named = region ? regionWords(region.name) : null;
  const depths = region ? depthsEntries(landmass.id, regions.indexOf(region), facts) : [];
  if (depths.length) groups.push({ title: 'Dungeons', entries: depths });
  const sites = landmass.nodes.filter(
    (node) => node.kind === 'outpost' && (!region || regionHolds(regions, region, node.id)),
  );
  if (portHere && landmass.plan?.id === OUTPOSTS_AT && sites.length)
    groups.push({ title: 'Outposts', entries: [outpostsEntry(`${OUTPOSTS_AT}-outposts`, sites)] });
  const ashore = named ? `Ashore on ${inSentence(named)}` : `Ashore on the coast of ${inSentence(island)}`;
  return {
    title: island,
    where: port ? `Docked at ${inSentence(port.name)}${named ? `, on ${inSentence(named)}` : ''}` : ashore,
    levels: normal ? shortBand(normal) : null,
    port,
    playlist: city ? playlistBanner(city, facts) : null,
    groups,
  };
}

/** Every entry of the panel, in the order it lists them. */
export const entriesOf = (panel: IslandPanel): IslandEntry[] => [
  ...(panel.port ? [panel.port] : []),
  ...(panel.playlist ? [panel.playlist] : []),
  ...panel.groups.flatMap((group) => group.entries),
];
