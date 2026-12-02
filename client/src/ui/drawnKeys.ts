// The keys the game draws for a field, as the interface keeps them between frames: open while a touch or the pad
// typed into a field, sent away once a keyboard is used or the field loses the focus, and each of their presses typed
// into the field.
import type { KeptFields } from './keptFields.ts';
import type { Laid } from './node.ts';
import { keyAt, keysAfterPad, keysFor, pressed, SCREEN_KEY, type ScreenKeys } from './screenKeys.ts';
import type { PadButton } from './uiEvent.ts';

export class DrawnKeys {
  /** The keys while open. */
  shown: ScreenKeys | null = null;
  /** The field a touch or the pad reached this frame, which opens them. */
  opening: string | null = null;

  private readonly fields: KeptFields;
  private readonly laidOf: (id: string) => Laid | undefined;
  private readonly submits: Set<string>;
  private readonly speak: (words: string) => void;

  constructor(
    fields: KeptFields,
    laidOf: (id: string) => Laid | undefined,
    submits: Set<string>,
    speak: (words: string) => void,
  ) {
    [this.fields, this.laidOf, this.submits, this.speak] = [fields, laidOf, submits, speak];
  }

  /** Sent away once a keyboard is used (`keyboard`) or the field loses the `focus`, opened where a touch or the pad
   *  reached a field, and each of their presses among `clicks` typed. */
  heard(keyboard: boolean, focus: string | null, clicks: ReadonlySet<string>): void {
    if (this.shown && (keyboard || focus !== this.shown.field)) this.shown = null;
    if (this.opening !== null && focus === this.opening) this.shown = keysFor(this.opening);
    this.opening = null;
    for (const id of clicks) if (id.startsWith(SCREEN_KEY)) this.press(id.slice(SCREEN_KEY.length));
  }

  /** The pad on the keys: its cross walks them, A presses the one it stands on, B puts them away. */
  pad(button: PadButton): void {
    if (!this.shown) return;
    if (button === 'accept') this.press(keyAt(this.shown));
    else this.shown = keysAfterPad(this.shown, button, this.speak);
  }

  private press(key: string): void {
    const keys = this.shown;
    if (!keys) return;
    const most = this.laidOf(keys.field)?.node.field?.most ?? Number.POSITIVE_INFINITY;
    const done = pressed(keys, key, this.fields.stateOf(keys.field), most);
    this.fields.set(keys.field, done.state);
    if (done.submit) this.submits.add(keys.field);
    this.shown = done.keys;
  }
}
