// The Test Room's six entries and the test room each launches: the Elite and Abyss Playlists (an Elite Dungeon drawn
// from the rules' list, its foes at the top band's level), the week's Elite and Abyss Dungeons, and the Breach at
// Normal and at Hard, named as the rules name them (`activities_json`, `room_breach`). A test room is named as its real
// run is but for its last part, `--test-<instance>` for `--run-<instance>` (server/roomNames.ts).
import book from '../../../../content/quests/quests.json' with { type: 'json' };
import type { Activities } from '../activities.ts';
import type { BreachPlan } from '../breachPlan.ts';
import { MISSIONS, missionOfGoal, missionRoom } from '../missions.ts';
import type { PlaylistKind } from '../playlistWords.ts';

/** One entry: what it is, what it is called, a line under its name, and its test room for an instance; a walk of the
 *  story's (`storyWalk.ts`) may carry `#reel` after its room, for its introduction alone. */
export interface TestEntry {
  readonly kind: PlaylistKind | 'story';
  readonly name: string;
  readonly about: string;
  readonly room: (instance: string) => string;
}

/** The test character every test room makes as a developer joins, and the test runs' own rules, in words. */
export const TEST_CHARACTER = { level: 30, prestige: 120 } as const;
export const TEST_RULES = 'Test runs: ten times the harm, never falls, one counts as a company';

/** The six entries, in the Playlist's order; the Breach's two only where its plan is read. `pick` draws one of a
 *  count, as each Launch draws its Elite Dungeon. */
export function testEntries(
  drawn: Activities,
  plan: BreachPlan | null,
  placeName: (id: string) => string,
  pick: (count: number) => number,
): TestEntry[] {
  const playlist = (key: 'elite' | 'abyss'): TestEntry[] => {
    const given = drawn.playlists.find((each) => each.key === key);
    const top = given?.bands.at(-1)?.[2];
    if (!given || top === undefined || drawn.elites.length === 0) return [];
    return [
      {
        kind: key,
        name: given.name,
        about: `An Elite Dungeon drawn as it starts · Foes at level ${top}`,
        room: (instance) => {
          const place = drawn.elites[pick(drawn.elites.length)] ?? drawn.elites[0];
          return `node-${place}--${key}--playlist-${top}--test-${instance}`;
        },
      },
    ];
  };
  const week = (key: 'elite' | 'abyss'): TestEntry => {
    const shown = key === 'elite' ? drawn.weekElite : drawn.weekAbyss;
    const tier = key === 'elite' ? 'Elite' : 'Abyss';
    return {
      kind: key === 'elite' ? 'week-elite' : 'week-abyss',
      name: `${tier} Dungeon of the week`,
      about: `${placeName(shown.place)} · Foes at level ${shown.level}`,
      room: (instance) => `node-${shown.place}--${key}--test-${instance}`,
    };
  };
  const breach = (tier: 'normal' | 'hard'): TestEntry[] =>
    plan
      ? [
          {
            kind: tier === 'normal' ? 'breach-normal' : 'breach-hard',
            name: `${plan.name} · ${tier === 'normal' ? 'Normal' : 'Hard'}`,
            about: `From the gate in a copy of ${placeName(plan.zone)} of its own`,
            room: (instance) => `node-${plan.zone}--breach-${tier}--test-${instance}`,
          },
        ]
      : [];
  return [
    ...playlist('elite'),
    ...playlist('abyss'),
    week('elite'),
    week('abyss'),
    ...breach('normal'),
    ...breach('hard'),
    ...MISSIONS.flatMap(storyEntries),
  ];
}

/** The file's story quests, and their tasks one after another: a test copy's story task counts along them all. */
const STORIES: readonly { readonly tasks: readonly { readonly goals: readonly object[] }[] }[] = book.quests.filter(
  (quest) => 'story' in quest && quest.story,
);
const STORY_TASKS = STORIES.flatMap((quest) => quest.tasks);

/** A story mission's entries: the whole mission from Kerra's call in Overlook, the first's introduction alone, and its
 *  run (the caves from the way down to its boss's fall, or a harbour's from the way over to its boss's duel); each a
 *  walk of the story through test copies, whether it is live or not (bible: "Mission 1 Plays in the Test Room Before
 *  It Ships Live"). */
function storyEntries(mission: (typeof MISSIONS)[number]): TestEntry[] {
  const down = STORY_TASKS.findIndex((task) =>
    task.goals.some((goal) => missionOfGoal(goal as { node?: string; place?: string })?.id === mission.id),
  );
  const story = STORIES.find((quest) => quest.tasks.some((task) => task === STORY_TASKS[down]));
  if (down < 0 || !story) return [];
  const begin = STORY_TASKS.indexOf(story.tasks[0] ?? STORY_TASKS[down]!);
  const overlook = (instance: string) => `node-overlook-social--story-${begin}--test-${instance}`;
  const shipped = mission.live ? '' : ' · Not yet live';
  const [part, from, end, last] = mission.land
    ? ['The harbour', 'the way over', 'duel', 'setting sail']
    : ['The caves', 'the way down', 'fall', "Thule's orders"];
  const whole: TestEntry = {
    kind: 'story',
    name: `${mission.name} · The whole mission`,
    about: `From Kerra's call in Overlook to ${last}${shipped}`,
    room: overlook,
  };
  const introduction: TestEntry = {
    kind: 'story',
    name: `${mission.name} · The introduction`,
    about: 'Her telling of the world, alone',
    room: (instance) => `${overlook(instance)}#reel`,
  };
  const run: TestEntry = {
    kind: 'story',
    name: `${mission.name} · ${part}`,
    about: `From ${from} to ${mission.boss.type}'s ${end}${shipped}`,
    room: (instance) => `${missionRoom(mission)}--story-${down}--test-${instance}`,
  };
  return begin === 0 ? [whole, introduction, run] : [whole, run];
}
