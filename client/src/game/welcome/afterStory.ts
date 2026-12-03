// What the story leaves to play on foot in Overlook's social space: the stranger's last moment (`Epilogue`), in which
// she welcomes the player to Overlook (`tour.ts`). While she speaks the view is hers, on the pair face to face, and
// the player's keys are held; a press of Continue moves her words on a line (`dialogue.ts`). Her farewell asks the
// room to hear her task done. Leaving the place ends it all at once, the view and the keys the player's again.
import { ASKS, type GearAsk, type GearState } from '../../network/gearMessages.ts';
import type { CardAt } from '../../player/cards.ts';
import { IDLE, type InputFrame } from '../../player/input.ts';
import type { Block } from '../../rules/movementRules.ts';
import type { Hearing } from '../audio/music/directorLaw.ts';
import type { Shot } from '../camera.ts';
import type { Epilogue } from '../prologue/epilogue.ts';
import { isExploreHub } from '../nodes.ts';
import { COUNTERS, talkAt } from '../quests/questBook.ts';
import { lineClear, pairLamp } from './framing.ts';
import { type CallHere, type KerraCall, callOn } from './kerraCall.ts';
import { StrangerWelcome } from './tour.ts';

/** How far along her way the player is turned to look as she walks off, metres. */
const AHEAD_M = 3;
/** While she speaks no figure is drawn nearer the tour's eye than this, metres: a townsman walking past the camera
 *  would fill the view. Her pair stands some 9 m off it (`framing.ts`). */
export const TOUR_CLEAR_M = 4;

/** The figures a tour's eye sees: the player's own (`own`, null while it is not drawn) wherever it stands, the rest
 *  all but those nearer it than `TOUR_CLEAR_M`. She is drawn apart from these and never kept off. */
export function clearOfEye<Card extends { readonly x: number; readonly y: number }>(
  cards: readonly Card[],
  eye: readonly [number, number, number],
  own: Card | null = null,
): Card[] {
  return cards.filter((card) => card === own || Math.hypot(card.x - eye[0], card.y - eye[1]) >= TOUR_CLEAR_M);
}

type You = { readonly x: number; readonly y: number; readonly z: number; readonly facing: number };

/** Where the player stands as the stranger meets them: the place's kind, the floor a figure stands on,
 *  the blocks the camera's lines must clear, this room's word on the player's gear, and how an ask reaches it; and what
 *  Kerra's call comes by (`CallHere`). */
export interface Arrival extends Omit<CallHere, 'node'> {
  readonly node: { readonly kind: string; readonly id: string };
  readonly floor: (x: number, y: number) => number;
  readonly blocks: readonly Block[];
  readonly gear: GearState | null;
  readonly ask: (asked: GearAsk) => void;
  /** Whether a menu or a keeper's screen is open over the view. */
  readonly held?: boolean;
}

/** Whether a word of the room on the player's own character (`claimed`) shows the stranger's task waiting. */
const waiting = (gear: GearState | null): boolean =>
  gear?.quest?.claimed === true && talkAt(gear.quest, 'stranger') !== null;

/** Whether the player stands in a city's social space, where she meets them and her task is heard; a town is none,
 *  and its room hears her not. */
const inCity = (node: Arrival['node']): boolean => node.kind === 'social' && !isExploreHub(node);

export class AfterStory {
  /** The stranger's last moment, set as the story hands the player over; null once she has gone or been left. */
  private epilogue: Epilogue | null = null;
  /** Her welcome, set on the first frame in a social space. */
  private welcome: StrangerWelcome | null = null;
  /** Whether her farewell has been said, and whether the room has been asked to hear her in this page. */
  private farewell = false;
  /** The bearing to turn the player to as she walks off, until the frame takes it. */
  private turn: number | null = null;
  private told = false;
  /** Whether the lamp over the pair is lit. */
  private lit = false;
  /** Where the player stood on the last frame. */
  private you: You = { x: 0, y: 0, z: 0, facing: 0 };
  /** Kerra's call, staged once the story's last moment is past; none where the page plays without it (a test's). */
  private readonly call: KerraCall | null;

  constructor(call: KerraCall | null = null) {
    this.call = call;
  }

  /** The story has ended and hands over the stranger's last moment, none where it was not played through. */
  storyEnded(epilogue: Epilogue | null): void {
    [this.epilogue, this.welcome] = [epilogue, null];
  }

  /** A frame on foot in `here`; `veiled` while the arrival's veil is still up. The cards of whoever is drawn. */
  frame(
    shot: Shot,
    viewport: { readonly width: number; readonly height: number },
    seconds: number,
    clock: number,
    you: You,
    veiled: boolean,
    here: Arrival,
  ): CardAt[] {
    this.hear(here);
    this.you = you;
    const epilogue = this.epilogue;
    if (!epilogue || epilogue.done) {
      if (this.lit) epilogue?.light([]);
      [this.epilogue, this.welcome, this.lit] = [null, null, false];
      return this.call?.frame(shot, viewport, seconds, clock, you, veiled, here) ?? [];
    }
    if (!this.welcome && inCity(here.node)) {
      const welcome = new StrangerWelcome(here.blocks, {
        play: (scene) => epilogue.say(scene),
        heard: () => {
          this.farewell = true;
          this.turn = this.toward(epilogue);
        },
        faces: () => {
          const her = epilogue.where;
          if (!her) return null;
          // Face to face: the player is turned toward her, as she stands facing them.
          this.turn = Math.atan2(her.x - this.you.x, this.you.y - her.y);
          return { stranger: [her.x, her.y, her.z], player: [this.you.x, this.you.y, this.you.z] };
        },
      });
      epilogue.words = () => welcome.run();
      epilogue.clear = lineClear(here.blocks);
      epilogue.floor = here.floor;
      this.welcome = welcome;
    }
    const cards = epilogue.frame(shot, viewport, seconds, clock, you, veiled, here.held);
    const her = epilogue.where;
    const lamps = this.holding && her ? [pairLamp(her, you)] : [];
    if (lamps.length > 0 || this.lit) epilogue.light(lamps);
    this.lit = lamps.length > 0;
    return cards;
  }

  /** Her task, asked heard of the room once in a page: after her farewell, or waiting with no welcome to hear in a
   *  city's social space (a reload mid-welcome, a browser that played the story before); never before this room's gear
   *  is the player's own and shows her task waiting, so no temporary character, nor another room's, has it heard. */
  private hear(here: Arrival): void {
    const due = inCity(here.node) && (this.farewell || this.past);
    if (this.told || !due || !waiting(here.gear)) return;
    this.told = true;
    here.ask({ kind: ASKS.speakWith, column: COUNTERS.stranger ?? 0 });
  }

  /** The bearing to turn the player's own view to, once, as she walks off: toward a point a few metres along her way,
   *  so the view easing back over their shoulder sees her go into the town. */
  takeTurn(): number | null {
    const turn = this.turn ?? this.call?.takeTurn() ?? null;
    this.turn = null;
    return turn;
  }

  private toward(epilogue: Epilogue): number | null {
    const her = epilogue.where;
    if (!her) return null;
    const [toX, toY] = [epilogue.goingTo[0] - her.x, epilogue.goingTo[1] - her.y];
    const away = Math.hypot(toX, toY) || 1;
    const [x, y] = [her.x + (toX / away) * AHEAD_M, her.y + (toY / away) * AHEAD_M];
    return Math.atan2(x - this.you.x, this.you.y - y);
  }

  /** The view this frame, the player's own being `own`: the welcome's while she speaks. */
  shot(own: Shot, seconds: number): Shot {
    return this.welcome?.shot(own, seconds) ?? this.call?.shot(own, seconds) ?? own;
  }

  /** The tour's shot last shown while she speaks, for the figures to be drawn for its eye; null in the player's own
   *  view. */
  get seen(): Shot | null {
    return this.holding ? (this.welcome?.last ?? this.call?.seen ?? null) : null;
  }

  /** Whether the player's keys are held: while she speaks her welcome, and while Kerra's call holds the view. */
  get holding(): boolean {
    return (this.welcome?.holding ?? false) || (this.call?.holding ?? false);
  }

  /** Whether the roads' scenes wait their turn: while she speaks her welcome, and while Kerra's words or reel hold
   *  the view, though not as Kerra walks in (`KerraCall.roadsHeld`). */
  get roadsHeld(): boolean {
    return (this.welcome?.holding ?? false) || (this.call?.roadsHeld ?? false);
  }

  /** What the music hears while Kerra's call holds the view (the story's theme, softly); null for the place's own. */
  hearing(): Hearing | null {
    return this.call?.hearing() ?? null;
  }

  /** The town's folk heard of `folk`: drawn back while Kerra's call holds the view, none under her reel. */
  folkHeard<Folk>(folk: readonly Folk[]): readonly Folk[] {
    return this.call?.folkHeard(folk) ?? folk;
  }

  /** The story's reel drawn over the finished picture while one plays. */
  get reel(): KerraCall['after'] {
    return this.call?.after;
  }

  /** A scene of the roads was said: the reel that follows it plays, if one does, said in a story mission's run
   *  (`inRun`). */
  afterScene(scene: string, inRun: boolean): void {
    this.call?.afterScene(scene, inRun);
  }

  /** The keys the player's own play hears this frame of those pressed (`controls`): none while she speaks, Continue
   *  moving her words on apart from them (`gameKeys`). */
  heard(controls: InputFrame): InputFrame {
    return this.holding ? IDLE : controls;
  }

  /** Continue pressed while she speaks under Auto: her words move on a line. A line that waits for the press is
   *  moved on as every waiting line is (`gameFrame.ts`). */
  press(): void {
    if (this.welcome?.holding) this.epilogue?.advance();
    else this.call?.press();
  }

  /** The place is left: the stranger goes, her welcome with her. Before the player has arrived anywhere the
   *  stranger has no place to leave, and waits for it. */
  leave(): void {
    if (this.lit) this.epilogue?.light([]);
    this.lit = false;
    this.welcome?.end();
    this.welcome = null;
    this.call?.leave();
    this.epilogue?.leave();
    if (this.epilogue?.done) this.epilogue = null;
  }

  /** Whether the story's last moment is past: the stranger has gone, or none waits. */
  get past(): boolean {
    return !this.epilogue || this.epilogue.done;
  }
}

/** The story's last moment and Kerra's call on the game's page (`callOn`). */
export const afterStoryOn = (parts: Parameters<typeof callOn>[0]): AfterStory => new AfterStory(callOn(parts));

/** The HUD's parts of the player's own play that a cutscene hides; `quiet` sets aside the use prompt, the toasts and
 *  a gate's offer. */
export interface HeldHud {
  quiet: boolean;
  strip(strip: null): void;
  marks(marks: readonly never[]): void;
  readonly tasks: { show(quest: null): void };
}

/** The HUD this frame: while she speaks (`told`), as a cutscene's, the fight's bars and compass, the tracker, the
 *  marks, the key strip, the use prompt, the toasts and a gate's offer hidden, the dialogue box hers; after, each as
 *  the game sets it. */
export function heldHud(hud: HeldHud, display: { hideDisplay(): void }, told: boolean): void {
  hud.quiet = told;
  if (!told) return;
  display.hideDisplay();
  hud.strip(null);
  hud.marks([]);
  hud.tasks.show(null);
}
