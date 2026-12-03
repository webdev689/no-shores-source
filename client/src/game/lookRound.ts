// When the mouse looks round: a click on the view takes it where the player may look, and coming back from any screen
// to where it looks round (a window or the chat shut, the held map or the dungeon's lowered, a respawn, an arrival)
// takes it again at once, so the player is never handed the pointer. A browser may refuse the lock without a press
// (Escape is none): it is then owed, the pointer hidden and its moves looking round, and taken at the next key or
// click.
import { playedByTouch } from '../cinema/screen.ts';
import { BINDS, type Input } from '../player/input.ts';
import { DUNGEON_MAP } from './dungeonMap/dungeonMap.ts';
import { PHONE } from '../player/phone.ts';
import type { Playing } from './gameFrame.ts';
import { clickedOnLine } from './gameKeys.ts';
import { gearScreenOpen } from './gearWindow.ts';
import type { StoryHost } from './prologue/host.ts';

/** Listens for the click on `canvas` and the screens shut that hand `input` the mouse to look round with. */
export function listenForLook(
  canvas: HTMLCanvasElement,
  input: Input,
  ui: { readonly takesPointer: boolean },
  playing: Pick<Playing, 'flow' | 'foot' | 'sea' | 'helmMap'>,
  story: Pick<StoryHost, 'wantsPointer'> | null,
): void {
  /** Whether the mouse looks round here once it is held: in a scene of the story that wants it, standing on foot with
   *  no map up, or walking a deck. */
  const looksRound = (): boolean => {
    const { flow, foot, sea, helmMap } = playing;
    if (flow.mode === 'story') return !!story?.wantsPointer;
    const onFoot = flow.mode === 'foot' && !helmMap.looking && !DUNGEON_MAP.open && foot?.standing.kind !== 'dead';
    return onFoot || (flow.mode === 'sea' && !!(sea?.aboard.walking || sea?.boarding.onDeck));
  };
  // A press while the lock is owed takes it at the next frame, once a window the press opened is up to keep it.
  let [looked, pressed] = [false, false];
  // Any button takes a lock owed wherever the hidden pointer is: the right, which swings, clicks nothing.
  canvas.addEventListener('mousedown', () => void (input.owed && (pressed = true)));
  canvas.addEventListener('click', () => {
    // A click on what the game draws of its interface is the interface's, not a look round; while the menu is open
    // the pointer stays free, though the click comes before the interface has heard where it is.
    // A phone's finger never locks the pointer: its stick and taps play without it.
    if (input.owed || PHONE.on || ui.takesPointer || gearScreenOpen() || clickedOnLine(input.locked)) return;
    if (!input.locked && looksRound()) input.lock();
  });
  addEventListener('keydown', (event) => void (event.key !== 'Escape' && (pressed = true)));
  // Each frame: come to look round with nothing over the game, the lock is asked for and owed until it is held. A
  // pad's player, whose stick looks round, is asked for it only at a press; a touch or a phone has no pointer to lock.
  input.onWindow(() => {
    const looks = !input.covered && looksRound();
    const came = looks && !looked && !input.locked && !playedByTouch() && !PHONE.on;
    if (came) input.owed = true;
    // Owed where the view no longer looks round (the helm taken), the lock asked is withdrawn, lest it land there.
    if (!looks && input.owed) {
      input.owed = false;
      document.exitPointerLock();
    }
    if (input.owed && !input.locked && ((came && BINDS.device === 'keys') || pressed)) input.lock();
    if (input.locked) input.owed = false;
    [looked, pressed] = [looks, false];
  });
}
