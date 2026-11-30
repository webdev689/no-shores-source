// How the dialogue box moves on, as the player chooses in Settings: by default a typed line waits for a press (Click to
// continue), or under Auto it moves on by itself. A line said while a fight is on moves on by itself under either.
// The choice is kept with the account, beside the controls (`bindsKept.ts`), and in this browser for the moments the
// accounts have not answered.

export type Pace = 'click' | 'auto';

/** The choices as Settings lists them, the default first. */
export const PACES: readonly { readonly value: Pace; readonly words: string }[] = [
  { value: 'click', words: 'Click to continue' },
  { value: 'auto', words: 'Auto' },
];

const PACE_KEY = 'noshores.dialogue';

/** `value` as a pace, or null for anything else (a body from another build, nothing kept). */
export const readPace = (value: unknown): Pace | null => (value === 'click' || value === 'auto' ? value : null);

/** Who hears each choice: told whether it came from the account rather than the player. */
const heard: ((pace: Pace, fromAccount: boolean) => void)[] = [];
export const onPaceChange = (listener: (pace: Pace, fromAccount: boolean) => void): void => void heard.push(listener);

/** Where the choice is kept: this browser's storage, which may be missing or refuse. */
interface Kept {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}
const browser = (): Kept | undefined => (globalThis as { localStorage?: Kept }).localStorage;

/** The pace chosen while the storage refused to keep it, which holds until the page closes. */
let unkept: Pace | null = null;

/** The pace chosen, Click to continue where none is kept. */
export function dialoguePace(kept: Kept | undefined = browser()): Pace {
  try {
    return (unkept ?? kept?.getItem(PACE_KEY)) === 'auto' ? 'auto' : 'click';
  } catch {
    return 'click';
  }
}

export function setDialoguePace(pace: Pace, kept: Kept | undefined = browser(), fromAccount = false): void {
  try {
    kept?.setItem(PACE_KEY, pace);
    unkept = null;
  } catch {
    unkept = pace;
  }
  for (const listener of heard) listener(pace, fromAccount);
}

/** Whether a line moves on by itself: said while a fight is on (`fight`), or under Auto. */
export const movesOnByItself = (fight: boolean, kept: Kept | undefined = browser()): boolean =>
  fight || dialoguePace(kept) === 'auto';
