// The story as the game holds it: the tap to start shown at once, the story started once the game has loaded (at the
// helm for a player back from Discord who has not played it through; or, if it cannot start, the player sent on to
// Overlook), its frames, keys, pointer and touches, and its end, which lets the story's own parts go and hands the
// player to the game with the epilogue to play on foot and their look to dress them.
import type { Context } from '../../player/binds.ts';
import type { InputFrame } from '../../player/input.ts';
import type { Dress } from '../../player/dressing.ts';
import type { GearHere } from '../gearScreen.ts';
import { rosterOf } from '../../rules/roster.ts';
import { characterGate } from '../characters/characterGate.ts';
import { qaEye } from '../qaViews.ts';
import type { NodeInfo } from '../worldData.ts';
import { backAtHelm } from './accountAsk.ts';
import { beatNamed, prologuePlayed } from './beat.ts';
import type { Epilogue } from './epilogue.ts';
import { fightPointer } from './fightPointer.ts';
import { fightHears } from '../seaPointer.ts';
import { FingerPresses, phoneFightNode, TAKEN } from '../phoneSea.ts';
import { PHONE } from '../../player/phone.ts';
import { plainDressOf } from './look.ts';
import { type Started, startStory, type StoryGame } from './storyStart.ts';
import { tapToStart } from './tap.ts';
import type { Stack } from '../../ui/stack.ts';

/** How the story leaves the player: with the epilogue to play if they played it through, and their everyday dress. */
export interface StoryLeft {
  readonly epilogue: Epilogue | null;
  readonly dress: Dress;
}

export class StoryHost {
  private story: Started | null = null;
  private started: (story: Started | null) => void = () => undefined;
  private readonly ready = new Promise<Started | null>((resolve) => (this.started = resolve));
  private readonly canvas: HTMLCanvasElement;

  /** The story on `canvas`, its pointer let alone while `covered` (the sheet of every control over it takes it). */
  constructor(stack: Stack, canvas: HTMLCanvasElement, covered: () => boolean = () => false) {
    this.canvas = canvas;
    void tapToStart(stack, this.ready).then(async () => (this.story = await this.ready));
    canvas.addEventListener('pointerdown', () => covered() || this.story?.prologue.press());
    // A touch held anywhere on the view skips, so it is heard from the window.
    addEventListener('pointerdown', (event) => event.pointerType === 'touch' && this.story?.prologue.touch(true));
    for (const ending of ['pointerup', 'pointercancel'] as const)
      addEventListener(ending, (event) => event.pointerType === 'touch' && this.story?.prologue.touch(false));
    const fight = () => this.story?.prologue.fight ?? null;
    fightPointer(canvas, () => (covered() ? null : fight()), fight);
    // On a phone the story's sea fight has the sea's own buttons by the right thumb: hold fire, brace, burst, the shot.
    const presses = new FingerPresses();
    stack.add((ui) => {
      const fought = fight();
      if (!PHONE.on) return null;
      presses.frame(TAKEN.fingers(), (id) => ui.boxOf(id), ui.inward);
      return (
        fought &&
        phoneFightNode(ui, presses, {
          ...{ aiming: fought.aiming, load: fought.load, boardable: false },
          act: (id, down) => fought.act(id, down),
          board: () => undefined,
        })
      );
    });
    // A key let go while the window is away is never heard: the sea fight holds none of them on, as at sea.
    addEventListener('blur', () => this.story?.prologue.fight?.letGo());
    document.addEventListener('visibilitychange', () => this.story?.prologue.fight?.letGo());
  }

  /** Starts the story on the game's parts, once the rooms' module has compiled; `failed` if it cannot start. */
  begin(game: Omit<StoryGame, 'roster' | 'gate'> & { readonly nodes?: readonly NodeInfo[] }, failed: () => void): void {
    // A player back from Discord picks the story up at the helm, where they left it; the mark is read and cleared
    // here, and a story played through is never begun again from it.
    const back = backAtHelm(sessionStorage, prologuePlayed(localStorage)) ? 'creation' : null;
    // Under `npm run dev`, `?arrival=1` ends the story as the shore would, so the arrival in Overlook plays at once.
    const asked = new URLSearchParams(location.search);
    const arrival = import.meta.env.DEV && asked.get('arrival') === '1';
    const from = (import.meta.env.DEV ? beatNamed(arrival ? 'shore' : asked.get('prologue')) : null) ?? back;
    // Where the page has accounts, beginning at the title opens the character screen.
    const gate = game.link ? characterGate({ ...game, link: game.link }) : undefined;
    game.roomModule
      .then((module) => startStory({ ...game, roster: rosterOf(module), gate }, from))
      .then(
        (started) => {
          // A headless check reads the story's state from the page, plays it ahead and stands its camera.
          if (import.meta.env.DEV) Object.assign(window, { __prologue: started.prologue, __qaEye: qaEye });
          if (arrival) started.prologue.end = 'played';
          this.started(started);
        },
        (error: unknown) => {
          // A story that cannot start leaves the player arriving at Overlook.
          console.error('the story could not start:', error);
          this.started(null);
          failed();
        },
      );
  }

  key(key: string, down: boolean): void {
    this.story?.prologue.key(key, down);
  }

  /** Where the player's controls act in the story: in its sea fight while one is on, else on foot. */
  get context(): Context {
    return this.story?.prologue.fight ? 'fight' : 'foot';
  }

  /** The pad's and the phone's parts of a frame, for the story's sea fight while one is on, as the sea's fight hears
   *  them (`fightHears`). */
  padFrame(heard: { readonly pad: InputFrame; readonly touch: InputFrame }, seconds: number): void {
    const fight = this.story?.prologue.fight;
    if (fight) fightHears(fight, heard, false, seconds);
  }

  /** A tap or click, as the pad's A is one: the title's beginning, or the stranger's hand taken. */
  press(): void {
    this.story?.prologue.press();
  }

  /** The player's gear for the menu, while the story keeps any: on the wreck, as they play it. */
  get gear(): GearHere | null {
    return this.story?.prologue.gear ?? null;
  }

  /** Whether a click should lock the pointer for the story's play on foot. */
  get wantsPointer(): boolean {
    return this.story?.prologue.wantsPointer ?? false;
  }

  /** A frame of the story; once it ends, what it leaves the player with (and the story is let go). */
  frame(controls: InputFrame, seconds: number, size: { width: number; height: number }): StoryLeft | null {
    const story = this.story;
    if (!story) return null;
    const viewport = { width: this.canvas.clientWidth, height: this.canvas.clientHeight };
    story.prologue.frame(controls, seconds, size, viewport);
    const ended = story.prologue.end;
    if (!ended) return null;
    this.story = null;
    const played = ended === 'played';
    story.leave(played);
    return { epilogue: played ? story.epilogue : null, dress: plainDressOf(story.look()) };
  }
}
