// The rank-ups' layer: each frame it reads the gear the room the player plays in last sent, finds a character's or a
// ship's rise (`rankUps.ts`), and shows its notice (`rankNotice.ts`) and the XP bar (`xpBar.ts`) while the play view
// stands. Under a window (a menu, the map, a cutscene, the dialogue, a loading screen) both are hidden, and a notice
// waits there to show when the view returns.
import { motionReduced } from '../plus/kit.ts';
import { speaking } from '../speech/dialogue.ts';
import type { Child } from '../ui/node.ts';
import type { Layer } from '../ui/stack.ts';
import { charactersOpen } from './characters/characterScreen.ts';
import { PAPER } from './dungeonMap/mapPaper.ts';
import type { GearState } from '../network/gearMessages.ts';
import { type GearHere, gearScreenOpen } from './gearScreen.ts';
import { keeperSpeaking } from './npc/npcSpeech.ts';
import { creationOpen } from './prologue/creation.ts';
import { RankNotices, rankNoticeNode } from './rankNotice.ts';
import {
  type LevelRules,
  RankWatch,
  characterLine,
  characterShare,
  levelRules,
  shipLine,
  shipShare,
} from './rankUps.ts';
import { socialUp } from './social/social.ts';
import { type Cue, play } from './uiSounds.ts';
import { XpBar } from './xpBar.ts';

/** What the layer reads of the game: the room the player plays in on foot (none off foot: between rooms, in the
 *  story, behind a loading screen) and the sea room the ship is in, whether they play at sea, whether the game holds
 *  a window of its own over the view (the controls' sheet, the held map, a voyage's travel), and the room module whose
 *  rules say what a level opens. */
export interface RankParts {
  readonly foot: () => { readonly gear: GearHere | null; readonly rejoining: boolean } | null;
  readonly sea: () => { readonly gearSent: GearState | null; readonly rejoining: boolean } | null;
  readonly atSea: () => boolean;
  readonly covered: () => boolean;
  readonly module: Promise<WebAssembly.Module>;
  readonly clock?: () => number;
  readonly sound?: (cue: Cue) => void;
}

/** The gear a development page's picture stands in for the room's (playing alone, a room sends none on foot):
 *  `__qaRank` (`qaViews.ts`) sets it, and the clock its notice and bar stand at, as a picture's slow frames want; never
 *  set in play. */
export const QA_RANK: { gear: GearState | null; clock: number | null } = { gear: null, clock: null };

/** Whether a window of the interface's own stands over the play view: the menu, the social screen, the character
 *  screen, the character's creation, a dungeon's map, or a named speaker's words. */
const windowUp = (): boolean =>
  gearScreenOpen() ||
  socialUp() ||
  charactersOpen() ||
  creationOpen() ||
  PAPER.node !== null ||
  speaking() ||
  keeperSpeaking();

/** The rank-ups' layer over the game's `parts`. */
export function rankLayer(parts: RankParts): Layer {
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
    const seconds = last === null ? 0 : Math.max(0, now - last);
    last = now;
    const [sea, foot] = parts.atSea() ? [parts.sea(), null] : [null, parts.foot()];
    const room = sea ?? foot;
    const gear = room && (QA_RANK.gear ?? (sea ? sea.gearSent : (foot?.gear?.gear ?? null)));
    const rises = watch.look(room, gear, room?.rejoining ?? false);
    if (gear) prologueDone = gear.prologueDone ?? true;
    notices.hear(rises);
    if (gear) {
      const ship = sea ? gear.ship : null;
      const { share, still } = ship ? shipShare(ship) : { share: characterShare(gear), still: false };
      const kind = ship ? 'ship' : 'character';
      bar.set(
        kind,
        share,
        still,
        rises.some((rise) => rise.kind === kind),
      );
    }
    bar.frame(seconds);
    const shown = room !== null && !parts.covered() && !windowUp();
    const standing = notices.frame(seconds, !shown);
    if (!shown) return null;
    return {
      width: 'grow',
      height: 'grow',
      through: true,
      children: [
        gear && bar.node(ui.size, motionReduced()),
        standing && rankNoticeNode(standing, ui.size, ui.renderer.face),
      ],
    };
  };
}
