/** The most inputs kept waiting: 4 s of ticks. A room silent that long has let the player go, so the oldest go. */
const WAITING_MOST = 240;

/** The player's own inputs that a room has not taken yet, and how to set the player's state by the room's word. */
export class Prediction<Ask> {
  private sequence = 0;
  private waiting: { readonly sequence: number; readonly ask: Ask }[] = [];

  /** Numbers one tick's input, the next after the last, and keeps it until the room takes it. */
  next(ask: Ask): number {
    this.sequence += 1;
    this.waiting.push({ sequence: this.sequence, ask });
    if (this.waiting.length > WAITING_MOST) this.waiting.shift();
    return this.sequence;
  }

  /** How many inputs wait on the room: the ticks the predicted state runs ahead of its last word. */
  get pending(): number {
    return this.waiting.length;
  }

  /** The inputs waiting on the room, oldest first. */
  get asks(): readonly Ask[] {
    return this.waiting.map((input) => input.ask);
  }

  /** The state the room saw after the player's input `acknowledged`, with every input it has not taken yet stepped
   *  on top by the same rules. While the room agrees, this is the state the browser already predicted, to the bit. */
  corrected<State>(state: State, acknowledged: number, step: (state: State, ask: Ask) => State): State {
    this.waiting = this.waiting.filter((input) => input.sequence > acknowledged);
    return this.waiting.reduce((stepped, input) => step(stepped, input.ask), state);
  }
}
