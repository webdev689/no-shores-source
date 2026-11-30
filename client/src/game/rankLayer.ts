// The rank-ups' layer: each frame it reads the gear the room the player plays in last sent, finds a character's or a
// ship's rise (`rankUps.ts`), and shows its notice (`rankNotice.ts`) and the XP bar (`xpBar.ts`) while the play view
// stands. Under a window (a menu, the map, a cutscene, the dialogue, a loading screen) both are hidden, and a notice
// and the bar's run wait there to show when the view returns.
import { motionReduced } from '../plus/kit.ts';
import { speaking } from '../speech/dialogue.ts';
import type { Child } from '../ui/node.ts';
import { interfaceScale } from '../ui/interfaceSize.ts';
import type { Layer } from '../ui/stack.ts';
import { charactersOpen } from './characters/characterScreen.ts';
import { PAPER } from './dungeonMap/mapPaper.ts';
import type { GearState } from '../network/gearMessages.ts';
import { type GearHere, gearScreenOpen } from './gearScreen.ts';
import { keeperSpeaking } from './npc/npcSpeech.ts';
import { creationOpen } from './prologue/creation.ts';
import { RankNotices, rankNoticeNode } from './rankNotice.ts';
import { type LevelRules, RankWatch, barOf, characterLine, levelRules, shipLine } from './rankUps.ts';
import { socialUp } from './social/social.ts';
import { type Cue, play } from './uiSounds.ts';
import { XpBar } from './xpBar.ts';

/** What the layer reads of the game: the room the player plays in on foot, the sea room their ship is in, and the
 *  story's own room on the wreck (each none while the player is elsewhere); whether the ship they sail is their own;
 *  whether the game holds a window of its own over the view; and the room module whose rules say what a level opens. */
export interface RankParts {
  readonly foot: () => { readonly gear: GearHere | null; readonly rejoining: boolean } | null;
  readonly sea: () => { readonly gearSent: GearState | null; readonly rejoining: boolean } | null;
  readonly story: () => { readonly gear: GearHere | null } | null;
  readonly ownShip: () => boolean;
  readonly covered: () => boolean;
  readonly module: Promise<WebAssembly.Module>;
  readonly clock?: () => number;
  readonly sound?: (cue: Cue) => void;
}

/** The game's own parts, as `rankParts` reads them. */
export interface RankGame {
  readonly playing: {
    readonly flow: { readonly mode: string };
    readonly foot: { readonly gear: GearHere | null; readonly rejoining: boolean } | null;
    readonly sea: {
      readonly sighted: { readonly gearSent: GearState | null; readonly rejoining: boolean } | null;
      readonly travelling?: unknown;
    } | null;
    readonly helmMap: { readonly shown: boolean };
  };
  readonly hud: { readonly veiled: boolean; readonly controls: { readonly open: boolean } };
  readonly story: { readonly gear: GearHere | null } | null;
  /** The company member whose ship the player sails aboard; none aboard their own. */
  readonly aboard: () => string | null;
  readonly module: Promise<WebAssembly.Module>;
}

/** The layer's parts from the game's: the rooms by the mode played, and the game's windows over the view (the loading
 *  screen's veil, a fast travel's among them, the controls' sheet, the held map and a voyage's travel). */
export function rankParts({ playing, hud, story, aboard, module }: RankGame): RankParts {
  const mode = () => playing.flow.mode;
  return {
    foot: () => (mode() === 'foot' ? playing.foot : null),
    sea: () => (mode() === 'sea' ? (playing.sea?.sighted ?? null) : null),
    story: () => (mode() === 'story' ? story : null),
    ownShip: () => aboard() === null,
    covered: () => hud.veiled || hud.controls.open || playing.helmMap.shown || Boolean(playing.sea?.travelling),
    module,
  };
}

/** The gear a development page's picture stands in for the room's (playing alone, a room sends none on foot):
 *  `__qaRank` (`qaViews.ts`) sets it, and the clock its notice and bar stand at, as a picture's slow frames want; never
 *  set in play. */
export const QA_RANK: { gear: GearState | null; clock: number | null } = { gear: null, clock: null };

const mapUp = (): boolean => PAPER.node !== null;

/** The windows of the interface's own that stand over the play view: the menu, the social screen, the character
 *  screen, the character's creation, a dungeon's map, and a named speaker's words. */
export const WINDOWS: readonly (() => boolean)[] = [
  gearScreenOpen,
  socialUp,
  charactersOpen,
  creationOpen,
  mapUp,
  speaking,
  keeperSpeaking,
];

/** The most seconds one frame steps the notice and the bar: a page hidden a while holds them, not ends them. */
const STEP_MOST = 0.1;

/** The rank-ups' layer over the game's `parts`, under `windows` (the interface's own unless said). */
export function rankLayer(parts: RankParts, windows: readonly (() => boolean)[] = WINDOWS): Layer {
  let module: WebAssembly.Module | null = null;
  parts.module.then(
    (read) => void (module = read),
    () => undefined,
  );
  let prologueDone = true;
  const rules = (): LevelRules | null => (module ? levelRules(module, prologueDone) : null);
  const watch = new RankWatch();
  const notices = new RankNotices(
    (rise) => (rise.kind === 'ship' ? shipLine(rise.from, rise.to) : characterLine(rise.from, rise.to, rules())),
    parts.sound ?? play,
  );
  const bar = new XpBar();
  const clock = parts.clock ?? (() => performance.now() / 1000);
  let last: number | null = null;
  return (ui): Child => {
    const now = QA_RANK.clock ?? clock();
    // A picture's held clock steps as far as it is told.
    const most = QA_RANK.clock === null ? STEP_MOST : Number.POSITIVE_INFINITY;
    const seconds = last === null ? 0 : Math.min(most, Math.max(0, now - last));
    last = now;
    const sea = parts.sea();
    const foot = sea ? null : parts.foot();
    // The story's room on the wreck is read too, so a level it gives shows once the play view returns.
    const story = sea || foot ? null : parts.story();
    const room = sea ?? foot ?? story;
    const gear = room && (QA_RANK.gear ?? (sea ? sea.gearSent : ((foot ?? story)?.gear?.gear ?? null)));
    const rises = watch.look(room, gear, (sea ?? foot)?.rejoining ?? false);
    if (gear) prologueDone = gear.prologueDone ?? true;
    notices.hear(rises);
    const shown = (sea ?? foot) !== null && !parts.covered() && !windows.some((up) => up());
    if (gear) {
      const { kind, share, still, rose } = barOf(gear, watch.previous, sea !== null && parts.ownShip());
      bar.set(kind, share, still, rose);
    }
    // Under a window the bar's run waits with the notice.
    bar.frame(shown ? seconds : 0);
    const standing = notices.frame(seconds, !shown);
    if (!shown) return null;
    return {
      width: 'grow',
      height: 'grow',
      through: true,
      children: [
        gear && bar.node(ui.size, motionReduced()),
        standing &&
          rankNoticeNode(standing, ui.size, ui.renderer.face, interfaceScale(globalThis.devicePixelRatio || 1)),
      ],
    };
  };
}
