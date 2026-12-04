// The houses' roads in the browser, and the story walked beside them from the pledge: once the prologue and the
// welcome are past, the tracker shows the active quest (the road's until the story is made active); each lane's lines
// are said one scene after another (questWatch.ts), in the keeper's screen or the dialogue box; a counter a talk goal
// names (or whose keeper offers the quest) offers to speak with its keeper; the HUD marks where the task's next goal
// stands and the held map the nodes its goals name; a varied step's figures and ward stand in the world
// (questFigures.ts); and what a road gives is noticed at the foot of the screen (obtained.ts), and so is a house's
// horde, unbounded and bound again. Each is the room's word read, never a judgement of the page's own.
import arts from '../../../../content/arts/arts.json' with { type: 'json' };
import cast from '../../../../content/story/cast.json' with { type: 'json' };
import houses from '../../../../content/story/houses.json' with { type: 'json' };
import actOne from '../../../../content/story/actOne.json' with { type: 'json' };
import type { EventProp } from '../../city/eventProps.ts';
import type { MarkedFoe } from '../../combat/foePlate.ts';
import type { Rider } from '../../combat/horseSounds.ts';
import type { GearState } from '../../network/gearMessages.ts';
import type { QuestState } from '../../network/questMessages.ts';
import { forwardOf, poseOf } from '../../overworld/overworldCamera.ts';
import { placeMarks } from '../../overworld/overworldMarks.ts';
import type { CardAt, Cards } from '../../player/cards.ts';
import { MOUNT_SLOT, worn } from '../../player/gear.ts';
import type { FoeType } from '../../rules/roster.ts';
import { type Cast, type Line, castOf, scenesOf } from '../../speech/cast.ts';
import { DialogueBox } from '../../speech/dialogue.ts';
import { continueCap } from '../hudParts.ts';
import { movesOnByItself } from '../../speech/pace.ts';
import type { Stack } from '../../ui/stack.ts';
import type { Shot } from '../camera.ts';
import type { Use } from '../footGear.ts';
import type { ScreenMark } from '../hudMarks.ts';
import { distanceText } from '../../plus/compass.ts';
import { type Station, openGearWindow } from '../gearScreen.ts';
import { keeperOf } from '../keepers.ts';
import { sayInScreen } from '../npc/npcSpeech.ts';
import { rosterFor } from '../footRoom.ts';
import { actorCards } from '../prologue/actors.ts';
import type { Quest } from '../tasks.ts';
import { worldOutput } from '../uiSounds.ts';
import { BINDS } from '../../player/input.ts';
import { type Notice, notify } from '../obtained.ts';
import { buyAt, goalNodes, talkAt, trackedOf, underWay, walked } from './questBook.ts';
import { activeOf } from './activeQuest.ts';
import { lessonAsks, lessonKeys } from './lessons.ts';
import { artIcon } from './questNews.ts';
import { FIGURE_MOVES, FigureGlides, cratesCarried, questActors, wardPlate } from './questFigures.ts';
import { type Chart, type Guide, type Standing, guideOf } from './waypoint.ts';
import { QuestWatch } from './questWatch.ts';
import { calledScenes } from '../welcome/callScenes.ts';

/** What the lines are said in: the dialogue box, as the welcome's (welcome.ts WelcomeVoice). */
export interface QuestVoice {
  play(lines: readonly Line[], cast: Cast, options: { auto: boolean }): Promise<void>;
  frame(seconds: number): void;
  /** A fight begun while lines are said: from now they move on by themselves. */
  fightBegins(): void;
}

type Art = (typeof arts.arts)[number];
/** What is noticed of a horde's Art, under its emblem: as it begins, and as it ends. */
export const unboundedNotice = (art: Art): Notice => ({
  title: `${art.name} unbounded`,
  line: 'Every ability ready.',
  icon: artIcon(art),
});
export const boundNotice = (art: Art): Notice => ({
  title: `${art.name} bound again`,
  line: 'Its abilities cost as before.',
  icon: artIcon(art),
});
/** How far over the ground the quest's mark stands, metres; its size on the screen; and how far in from the top and
 *  foot it is held, clear of the place's name and the fight's bars. */
const MARK_RISE_M = 2;
const MARK_PX = 28;
const MARK_EDGES = { top: 96, foot: 160 } as const;
/** The scenes Kerra's call says itself, which the roads' lines leave out. */
const CALLED = calledScenes();

export class Quests {
  private readonly watch: QuestWatch;
  /** The story's lines, as the road's are watched (questWatch.ts). */
  private readonly storyWatch: QuestWatch;
  private readonly voice: () => QuestVoice;
  private readonly cast: Cast;
  private readonly scenes: Readonly<Record<string, readonly Line[]>>;
  private readonly now: () => number;
  private spoken: QuestVoice | null = null;
  private gear: GearState | null = null;
  /** The room's word on the player's gear where they are now, none until the room there has said it. */
  private here: GearState | null = null;
  private past = false;
  private readonly waiting: string[] = [];
  /** The scene being said, if one is. */
  private saying: string | null = null;
  /** The scenes said since last taken, in order, for what follows one (a reel). */
  private readonly said: string[] = [];
  /** A moment's scene asked for `now`: said on the next frame or dropped, never late. */
  private urgent: string | null = null;
  /** The Art a horde holds unbounded in the room the player is in, while it runs. */
  private unbounded: Art | null = null;
  /** Where what the roads give is noticed (obtained.ts). */
  private readonly notify: (...notices: readonly Notice[]) => void;
  /** The step's figures, drawn between the room's words on them. */
  private readonly glides = new FigureGlides();
  /** The step's figures on horseback as last drawn, heard as riders are, by numbers no fighter has. */
  private riding: Rider[] = [];
  /** When the room's last word on the quest came, milliseconds on `now`. */
  private heardAt = 0;
  /** Where the compass last pointed for the quest walked, and each step's word, from where the player stood. */
  private guided: Guide = { at: null, notes: [] };
  /** The forge the figures are drawn by, and the rules' roster their looks are read from, once it has come. */
  private readonly forge: Cards | null;
  roster: readonly FoeType[] = [];

  /** The roads with their lines (`parts`), the browser's keeping of the begins said for the account `parts.account`
   *  names, a dialogue box made when first wanted, and a clock in milliseconds. */
  constructor(
    parts: {
      readonly cast: Cast;
      readonly scenes: Readonly<Record<string, readonly Line[]>>;
      readonly kept?: Pick<Storage, 'getItem' | 'setItem'>;
      readonly account?: () => string | null;
      readonly forge?: Cards;
      readonly notify?: (...notices: readonly Notice[]) => void;
    },
    voice: () => QuestVoice,
    now: () => number = () => performance.now(),
  ) {
    [this.cast, this.scenes, this.voice, this.now] = [parts.cast, parts.scenes, voice, now];
    this.watch = new QuestWatch(parts.kept ?? null, parts.account);
    this.storyWatch = new QuestWatch(parts.kept ?? null, parts.account, true);
    this.forge = parts.forge ?? null;
    this.notify = parts.notify ?? notify;
  }

  /** The step's figures and its ward's figure in the room the player is in, as cards for an eye at `eye` at `clock`
   *  (seconds), standing on `groundAt`'s ground. */
  cards(
    eye: readonly [number, number, number],
    clock: number,
    groundAt: (x: number, y: number) => number | null,
  ): CardAt[] {
    const actors = this.actors(groundAt);
    const ridden = actors.filter((actor) => actor.anim.startsWith('horse'));
    this.riding = ridden.map((actor) => ({
      id: -actor.id,
      feet: [actor.x, actor.y, actor.z],
      mounted: true,
      boosting: 0,
    }));
    const forge = this.forge;
    if (!forge) return [];
    for (const actor of actors) forge.warm(actor.dress, () => FIGURE_MOVES, 0, actor.id);
    return actorCards(actors, forge, eye, clock);
  }

  /** The sealed crate the story's porter carries to the ship, at his hands as he is drawn for an eye at `eye`; none
   *  while no porter walks. */
  carried(eye: readonly [number, number, number]): EventProp[] {
    return cratesCarried(
      this.here?.story,
      this.actors(() => null),
      eye,
    );
  }

  /** The step's figures as drawn now, between the room's words on them, standing on `groundAt`'s ground. */
  private actors(groundAt: (x: number, y: number) => number | null) {
    const now = this.now();
    return questActors(this.here?.quest, this.roster, groundAt, (index, figure) => {
      return this.glides.place(index, now) ?? [figure.x, figure.y, figure.z, figure.facing];
    });
  }

  /** The plate over the ward the step defends in the room the player is in, as the fight's display draws a
   *  companion's; none without one. */
  wardPlate(groundAt: (x: number, y: number) => number | null): MarkedFoe | null {
    return wardPlate(this.here?.quest, this.cast, groundAt);
  }

  /** The room's word on the player's gear, wherever they are: none, as a room just joined has given, keeps the last
   *  for the roads but marks no place, which only that room can say; a word not on the player's own character (a
   *  room's starting character) is none at all. */
  hear(gear: GearState | null | undefined): void {
    const own = gear && gear.quest?.claimed !== false ? gear : null;
    if (own !== this.here) this.glides.heard(own?.quest?.figures ?? [], this.now());
    // Each word sets the step's clock afresh; between words the tracker runs it down from when it came.
    if (own && own.quest !== this.gear?.quest) this.heardAt = this.now();
    const art = arts.arts.find((each) => each.id === own?.arts?.art);
    const unbounded = own?.quest?.horde && art ? art : null;
    // The horde over, fallen or left, the power ends where the player sees it.
    if (this.unbounded && this.unbounded !== unbounded) this.notify(boundNotice(this.unbounded));
    if (unbounded && this.unbounded !== unbounded) this.notify(unboundedNotice(unbounded));
    this.unbounded = unbounded;
    this.here = own;
    if (own) this.gear = own;
  }

  /** A frame `seconds` long, `past` whether the story and the welcome are past, `held` while a screen stands over the
   *  view, `fighting` while the player is in a fight: what is new is taken, and the next scene waiting is said once
   *  none is and nothing holds the view. */
  frame(seconds: number, past: boolean, held: boolean, fighting = false): void {
    this.past = past;
    for (const news of [this.watch.look(this.gear, past), this.storyWatch.look(this.gear, past)]) {
      // The story's words with the stranger are Kerra's call's, said face to face as she comes (`kerraCall.ts`).
      this.waiting.push(...news.scenes.filter((scene) => !CALLED.has(scene)));
      // A moment's line waiting or being said already is not said twice: the player hears it once for the moment.
      for (const line of news.moments)
        if (line !== this.saying && !this.waiting.includes(line)) this.waiting.push(line);
      this.notify(...news.notices);
    }
    // While a screen stands over the view, only a scene its keeper says alone is said, in their screen.
    const head = this.saying === null ? this.waiting[0] : undefined;
    const onScreen = head !== undefined && held ? sayInScreen(this.scenes[head] ?? []) : null;
    if (head !== undefined && (onScreen || !held)) this.say(this.waiting.shift() ?? head, onScreen, fighting);
    // A scene asked for at once that this frame could not say is dropped: heard late it would be out of its moment.
    if (this.urgent !== null && this.waiting[0] === this.urgent) this.waiting.shift();
    this.urgent = null;
    // A fight begun mid-scene: its lines move on by themselves from now, so the player's presses are the fight's.
    if (fighting) this.spoken?.fightBegins();
    this.spoken?.frame(held ? 0 : seconds);
  }

  /** Whether a scene of the roads is being said or waits its turn: Kerra's call waits for none. */
  get busy(): boolean {
    return this.saying !== null || this.waiting.length > 0;
  }

  /** A moment's scene the place brings on itself (a boss waking as the player first sees it, or calling its own,
   *  `bossMoments.ts`), unless it is being said or waits already: said once its turn comes (`last`), ahead of every
   *  scene still waiting (`first`), or next if nothing is being said and else never, so it is never heard late
   *  (`now`, a bark of the moment). */
  moment(scene: string, turn: 'last' | 'first' | 'now' = 'last'): void {
    if (!this.scenes[scene]) return console.error(`the moment's scene ${scene} is in no story file`);
    if (scene === this.saying || this.waiting.includes(scene)) return;
    if (turn === 'last') this.waiting.push(scene);
    else if (turn === 'first') this.waiting.unshift(scene);
    else if (this.saying === null) {
      this.waiting.unshift(scene);
      this.urgent = scene;
    }
  }

  /** The scene being said now, if one is. */
  get sayingNow(): string | null {
    return this.saying;
  }

  /** Says `scene`'s lines (in a keeper's screen where it took them, `onScreen`), the next waiting once they end; in the
   *  dialogue box each line waits for a press, unless it moves on by itself (in a `fight`, or under Auto). */
  private say(scene: string, onScreen: Promise<void> | null = null, fight = false): void {
    const lines = this.scenes[scene];
    if (!lines) return console.error(`the roads' scene ${scene} is in no story file`);
    this.saying = scene;
    const said = () => {
      this.saying = null;
      this.said.push(scene);
    };
    if (onScreen) return void onScreen.then(said);
    this.spoken ??= this.voice();
    this.spoken.play(lines, this.cast, { auto: movesOnByItself(fight) }).then(said, (error: unknown) => {
      console.error(`the roads' scene ${scene} could not be played:`, error);
      said();
    });
  }

  /** The scenes said since this was last asked, in the order they were said. */
  takeSaid(): string[] {
    return this.said.splice(0);
  }

  /** Where the compass points for the quest walked from where the player stands (`standing`), over `chart`, kept for
   *  the tracker's words; none before the story and the welcome are past. At sea, where no frame runs the roads (their
   *  lines and notices wait for land), `past` says whether they are. */
  guide(standing: Standing, chart: Chart, past = this.past): Guide {
    this.past = past;
    const where = { ...standing, marked: this.goalAt };
    this.guided = this.past ? guideOf(this.active(this.gear), where, chart) : { at: null, notes: [] };
    return this.guided;
  }

  /** The lane of the active quest in a word (`activeOf`): the road's, until the player makes the story active. */
  private active(gear: GearState | null): QuestState | undefined {
    const [road, story] = [gear?.quest, gear?.story];
    return activeOf(underWay(road, story)) === walked(story)?.quest.id ? story : road;
  }

  /** The step's figures on horseback as last drawn (`cards`), for their hooves to be heard. */
  get riders(): readonly Rider[] {
    return this.riding;
  }

  /** What the tracker shows: the active quest (`activeQuest.ts`), the road's walked or the story's once the player
   *  makes it active, once the story and the welcome are past, each step with its way, and a lesson's step its keys as
   *  bound now on the keys or the pad played last. */
  get tracked(): Quest | null {
    const horsed = !this.gear || worn(this.gear, MOUNT_SLOT) !== undefined;
    const state = this.active(this.gear);
    const tracked = this.past ? trackedOf(state, (this.now() - this.heardAt) / 1000, horsed) : null;
    if (!tracked) return null;
    const { notes } = this.guided;
    const goals = walked(state)?.task.goals ?? [];
    return {
      ...tracked,
      steps: tracked.steps.map((step, index) => {
        const goal = goals[index];
        const keys = goal && !step.done ? lessonKeys(goal, BINDS.device, BINDS.now) : [];
        const asks = goal && !step.done ? lessonAsks(goal) : undefined;
        return {
          ...step,
          ...(notes[index] ? { note: notes[index] } : {}),
          ...(keys.length > 0 ? { keys } : {}),
          ...(asks && { asks }),
        };
      }),
    };
  }

  /** The nodes the task's goals name, for the held map. */
  get nodes(): string[] {
    return this.past ? goalNodes(this.active(this.gear)) : [];
  }

  /** Where the task's next goal with a place stands in the player's room, x and y; null where none is here. */
  get goalAt(): readonly [number, number] | null {
    const where = this.past ? this.active(this.here)?.at : null;
    return where ? [where[0], where[1]] : null;
  }

  /** Whether the keeper at the counter `counter` (a station's kind) has something for the player, once the story
   *  and the welcome are past: a step of the quest walked asks to speak with them (or to acquire it from them), as
   *  `speak` answers, or to buy one of their wares. */
  wants(counter: string): boolean {
    const buys = [this.gear?.quest, this.gear?.story].some((lane) => buyAt(lane, counter));
    return this.speak(counter) !== null || (this.past && buys);
  }

  /** What E does at the counter of a station of kind `counter` (its offer's view), while a talk goal of the task names
   *  it, or its keeper offers the quest walked: "Speak with" its keeper, opening their screen, where the word is asked
   *  of the room and its lines said (npc/npcScreen.ts). Null otherwise, so the counter opens as before. */
  speak(counter: string): Use | null {
    const goal = this.past ? (talkAt(this.gear?.quest, counter) ?? talkAt(this.gear?.story, counter)) : null;
    const keeper = keeperOf(counter);
    if (!goal || !keeper) return null;
    const name = this.cast.speakers[keeper.speaker]?.name ?? keeper.title;
    // A counter with a keeper is a station's.
    return { words: `Speak with ${name}`, run: () => openGearWindow({ view: counter as Station }) };
  }

  /** The quest's mark on the screen through `shot` on a picture `viewport` CSS pixels, standing on `groundAt`'s
   *  ground where the compass points (`guide`), named for the goal it points at, its distance from the player at
   *  `from`; none while it points nowhere. */
  marks(
    shot: Shot,
    viewport: { readonly width: number; readonly height: number },
    from: readonly [number, number],
    groundAt: (x: number, y: number) => number | null,
  ): ScreenMark[] {
    const { at: where, goal } = this.guided;
    if (!where || !goal) return [];
    const [x, y] = where;
    const point = [x, y, (groundAt(x, y) ?? shot.eye[2]) + MARK_RISE_M] as const;
    const pose = poseOf({ eye: [...shot.eye], forward: forwardOf(shot.yaw, -shot.pitch) }, shot.fov);
    const mark = { id: 'quest', kind: 'mission', name: goal.text, at: point, edge: true } as const;
    const note = distanceText(Math.hypot(x - from[0], y - from[1]));
    return placeMarks([mark], pose, viewport, MARK_EDGES).map((placed) => ({
      ...placed,
      kind: 'quest',
      sizePx: MARK_PX,
      note,
      chosen: false,
      named: true,
      locked: false,
    }));
  }
}

/** The scenes the roads and the story say, from every story file they name. */
export const questScenes = (read: Cast): Record<string, readonly Line[]> => ({
  ...scenesOf(houses, read),
  ...scenesOf(actOne, read),
});

/** The roads on the game's page: their lines read from content/story/, said in a dialogue box of their own, their
 *  begins said kept in the browser for the account `account` names, their figures drawn by `forge` in the looks of the
 *  roster `module`'s rules hold. */
export function questsOn(
  stack: Stack,
  account: () => string | null,
  forge: Cards,
  module: Promise<WebAssembly.Module>,
): Quests {
  const read = castOf(cast);
  const parts = { cast: read, scenes: questScenes(read), kept: localStorage, account, forge };
  const quests = new Quests(parts, () => new DialogueBox(stack, worldOutput, continueCap));
  rosterFor(module).then(
    (roster) => (quests.roster = roster),
    (error: unknown) => console.error('the roads have no roster to dress their figures by:', error),
  );
  return quests;
}
