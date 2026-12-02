// The words of the interface's fields, kept by id between frames: each field's words, caret and selection, how far
// its words are scrolled to keep the caret in sight, and which are let go once they are no longer laid.
import { emptyField, type FieldState, keyed, placeInLaid, wordAt } from './field.ts';
import type { Laid } from './node.ts';

export class KeptFields {
  private readonly states = new Map<string, FieldState>();
  /** Fields whose words were asked for or set since the last draw: kept though they are not laid. */
  private readonly asked = new Set<string>();
  /** Hidden fields laid last frame, whose words go the frame they do. */
  private secrets = new Set<string>();
  /** How far each field's words are scrolled left to keep its caret in sight, in the interface's pixels. */
  readonly scroll = new Map<string, number>();

  /** Field `id`, starting from `initial` the first time it is asked; asking keeps it though it is not laid. */
  stateOf(id: string, initial = ''): FieldState {
    this.asked.add(id);
    let state = this.states.get(id);
    if (!state) {
      state = emptyField(initial);
      this.states.set(id, state);
    }
    return state;
  }

  /** Field `id` as kept, without asking for it: what is drawn. */
  peek(id: string): FieldState | null {
    return this.states.get(id) ?? null;
  }

  set(id: string, state: FieldState): void {
    this.states.set(id, state);
  }

  /** Sets field `id`'s words afresh, kept though it is not laid. */
  setText(id: string, text: string): void {
    this.asked.add(id);
    this.states.set(id, emptyField(text));
  }

  /** Field `id` changed by `change`, given the most it holds. */
  edit(id: string, most: number, change: (state: FieldState, most: number) => FieldState): void {
    this.states.set(id, change(this.stateOf(id), most));
  }

  /** A key typed in field `id`, as a page's field takes it. */
  key(id: string, key: string, shift: boolean, ctrl: boolean, typedAlready: boolean): void {
    const next = keyed(this.stateOf(id), key, shift, ctrl, typedAlready);
    if (next) this.states.set(id, next);
  }

  /** The pointer down at `place` in field `id`: Shift (`extend`) grows the selection, a `double` click takes the word,
   *  else the caret and the selection's anchor go there. */
  pressed(id: string, place: number, extend: boolean, double: boolean): void {
    const state = this.stateOf(id);
    if (extend) this.states.set(id, { ...state, caret: place });
    else this.states.set(id, double ? wordAt(state, place) : { ...state, caret: place, anchor: place });
  }

  /** The place in field `laid`'s words nearest `x`, as its words are drawn (stars for a hidden one) by `measure`. */
  placeAt(laid: Laid, x: number, measure: (words: string, size: number) => number): number {
    const id = laid.node.id ?? '';
    return placeInLaid(laid, this.stateOf(id).text, x + (this.scroll.get(id) ?? 0), measure);
  }

  /** Lets go of the fields not `laid`: their scrolls, and their words unless asked for since the last frame; a hidden
   *  field's words the frame it goes, asked for or not. `secrets` are the hidden fields laid this frame. */
  forget(laid: ReadonlyMap<string, number>, secrets: Set<string>): void {
    for (const id of this.scroll.keys()) if (!laid.has(id)) this.scroll.delete(id);
    for (const id of this.states.keys())
      if (!laid.has(id) && (this.secrets.has(id) || !this.asked.has(id))) this.states.delete(id);
    this.secrets = secrets;
    this.asked.clear();
  }
}
