// What Settings' Gameplay tab chooses for a phone, under its Phone heading and shown on a phone only, each kept in this
// browser as the graphics' choices are: whether it buzzes, whether it is laid for the left hand, how far back its
// camera stands (which a pinch sets as well, the two one choice), whether its buttons are large, and whether it saves
// its battery. Told to the phone's state each frame (`phoneChosen`).
import { PHONE } from '../player/phone.ts';
import { CAMERA_REACH, PHONE_CAMERA } from '../player/phoneLook.ts';
import { type Choices, keptChoice } from './graphicsChoices.ts';

export const VIBRATION = keptChoice('noshores.vibration', [
  { value: 'on', words: 'On' },
  { value: 'off', words: 'Off' },
]);
export const LEFT_HANDED = keptChoice('noshores.leftHanded', [
  { value: 'off', words: 'Off' },
  { value: 'on', words: 'On' },
]);
export const BUTTONS = keptChoice('noshores.buttons', [
  { value: 'normal', words: 'Normal' },
  { value: 'large', words: 'Large' },
]);
/** Off unless chosen: a fight's timing reads best at the screen's own rate, and a hidden page draws nothing anyway. */
export const BATTERY_SAVER = keptChoice('noshores.batterySaver', [
  { value: 'off', words: 'Off' },
  { value: 'on', words: 'On' },
]);

/** The camera's steps in Settings and how far back each stands, metres: Middle the computer's own. */
const CAMERA_STEPS = [
  { value: 'near', words: 'Near', metres: 1.5 },
  { value: 'middle', words: 'Middle', metres: PHONE_CAMERA.back },
  { value: 'far', words: 'Far', metres: 4 },
] as const;
/** Its own key, apart from the one the high camera's distances were kept under, which stand too far for this one. */
const CAMERA_KEY = 'noshores.phoneCamera';

/** How far back the camera stands, metres: read once, then held; and whether a change waits to be kept. */
let reach: number | null = null;
let unkept = false;

/** How far back the camera stands, metres, as last chosen or pinched. */
export function cameraReach(): number {
  if (reach !== null) return reach;
  let kept = Number.NaN;
  try {
    kept = Number(localStorage.getItem(CAMERA_KEY) ?? Number.NaN);
  } catch {
    // A browser that keeps nothing stands the camera where a phone's does.
  }
  reach = kept >= CAMERA_REACH.near && kept <= CAMERA_REACH.far ? kept : PHONE_CAMERA.back;
  return reach;
}

/** Keeps the camera's reach in this browser, if it changed since it was last kept. */
export function keepCamera(): void {
  if (!unkept) return;
  unkept = false;
  try {
    localStorage.setItem(CAMERA_KEY, String(Math.round(cameraReach() * 100) / 100));
  } catch {
    // A browser that keeps nothing still hears the change until the page closes.
  }
}

/** Two fingers drawn apart by `ratio` (their spread now over before) bring the camera nearer as much, and pinched
 *  together send it farther, within `CAMERA_REACH`; kept once the pinch ends (`keepCamera`). */
export function pinchCamera(ratio: number): void {
  if (!(ratio > 0)) return;
  const moved = Math.min(CAMERA_REACH.far, Math.max(CAMERA_REACH.near, cameraReach() / ratio));
  if (moved !== reach) [reach, unkept] = [moved, true];
}

/** The camera as Settings offers it: the step nearest where it stands, and a step chosen stands it there. */
export const CAMERA = {
  choices: CAMERA_STEPS as Choices,
  get(): string {
    const now = cameraReach();
    const nearest = (step: (typeof CAMERA_STEPS)[number]) => Math.abs(step.metres - now);
    return [...CAMERA_STEPS].sort((one, two) => nearest(one) - nearest(two))[0]?.value ?? 'middle';
  },
  set(value: string): void {
    const step = CAMERA_STEPS.find((each) => each.value === value);
    if (!step) return;
    [reach, unkept] = [step.metres, true];
    keepCamera();
  },
};

/** Tells the phone's state what Settings chose, read each frame. */
export function phoneChosen(): void {
  PHONE.buzz = VIBRATION.get() === 'on';
  PHONE.left = LEFT_HANDED.get() === 'on';
  PHONE.large = BUTTONS.get() === 'large';
  PHONE.reach = cameraReach();
  PHONE.saver = BATTERY_SAVER.get() === 'on';
}
