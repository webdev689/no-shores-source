// The interface the game draws itself (`ui/`), as the game's frame runs it: its face read as the page starts (until
// then it draws nothing), the canvas's events heard each frame, its tree drawn over the frame, and what it is typing
// in and the pointer's look (the gauntlet) handed back to the page.
import type { Gpu } from '../gpu.ts';
import { eventsOn, type PageEvents } from '../ui/canvasEvents.ts';
import { launcherStanding } from './launcher/launcher.ts';
import { readFace } from '../ui/faceReader.ts';
import { gauntletOver } from '../ui/gauntlet.ts';
import type { Stack } from '../ui/stack.ts';
import { seen } from '../ui/seen.ts';
import { Interface } from '../ui/ui.ts';
import { UiRenderer } from '../ui/uiRenderer.ts';
import { interfaceScale } from '../ui/interfaceSize.ts';
import { FrameGuard } from '../frameGuard.ts';
import { PHONE, phoneNow } from '../player/phone.ts';
import { phoneInterface } from './phoneNow.ts';
import { drawnPress, drawnReach } from './uiSounds.ts';

export class DrawnInterface {
  private ui: Interface | null = null;
  private readonly canvas: HTMLCanvasElement;
  private readonly events: PageEvents;
  /** When this frame's input was heard, so a press sounds unless its own sound played since. */
  private heardAt = 0;
  /** Whether the game's own frames have begun, which end the interface's frames alone. */
  private framing = false;
  /** What a frame alone throws is reported, and the frames alone go on. */
  private readonly guard = new FrameGuard();
  /** Whether the pointer is hidden: the world's while its lock is owed (`lookRound.ts`). */
  private hidden = false;

  /** With `stack`, draws it alone each frame (the tap to start, while the world loads) until the game's frames
   *  begin hearing it. */
  constructor(gpu: Gpu, canvas: HTMLCanvasElement, stack?: Stack) {
    this.canvas = canvas;
    this.events = eventsOn(canvas);
    if (stack) this.alone(stack, performance.now());
    readFace()
      .then((face) => (this.ui = seen(new Interface(new UiRenderer(gpu, face)))))
      .catch((error: unknown) => console.error('the face could not be read:', error));
  }

  /** Whether words are being typed into it, so keys are not the game's. */
  get typing(): boolean {
    return Boolean(this.ui?.typing);
  }

  /** What has the focus, if anything: a press the keys or the pad press themselves. */
  get focused(): string | null {
    return this.ui?.focusedId ?? null;
  }

  /** Whether the pointer is over it now, so a click is not the world's: where the page last heard the pointer, as the
   *  click is heard before the interface's next frame takes it. */
  get takesPointer(): boolean {
    const pointer = this.events.pointer;
    return Boolean(pointer && this.ui?.takes(pointer.x, pointer.y));
  }

  /** Whether it takes a finger landing at `x`, `y` (the page's CSS pixels), so a phone's touch there is not the
   *  world's: asked as the touch comes, before the interface's next frame hears it. */
  takes(x: number, y: number): boolean {
    return Boolean(this.ui?.takes(x, y));
  }

  /** Hears the events since the last frame, `seconds` ago; with the pointer `free` it can be pressed, and with `keys`
   *  (a menu up) it takes the keys and the pad; a `hidden` pointer wears no cursor. Answers whether it took the
   *  wheel. */
  hear(seconds: number, free: boolean, keys: boolean, hidden = false): boolean {
    this.framing = true;
    this.hidden = hidden;
    const taken = this.events.take();
    this.heardAt = performance.now();
    this.ui?.frame(this.view, taken, seconds, free, keys);
    return Boolean(this.ui?.tookWheel);
  }

  /** Draws `stack`'s layers over the frame. */
  present(stack: Stack): void {
    const ui = this.ui;
    if (!ui) return;
    const view = this.view;
    // Before the game's frames set `PHONE`, the page itself says whether it plays as a phone.
    phoneInterface(ui, this.framing ? PHONE.on : phoneNow());
    ui.draw(stack.node(ui));
    // As a page's presses sound: a tick as a control is reached, the press unless what it did sounded already.
    if (ui.reached) drawnReach();
    if (ui.pressed) drawnPress(this.heardAt);
    ui.renderer.present(view.width, view.height);
    this.events.sync(ui.typing, this.hidden ? 'none' : gauntletOver(ui.cursor));
  }

  /** A frame of `stack` alone, before the game's own frames, and the next asked for. */
  private alone(stack: Stack, before: number): void {
    requestAnimationFrame((now) => {
      if (this.framing) return;
      // Heard by nothing while the world loads (the tap to start hears the page itself), so no key pressed then
      // presses what takes the focus once the game's frames begin; but by the launcher, which has its window alone.
      const taken = this.events.take();
      this.guard.run(() => {
        this.ui?.frame(this.view, launcherStanding() ? taken : [], Math.min(0.1, (now - before) / 1000));
        this.present(stack);
      });
      this.alone(stack, now);
    });
  }

  private get view() {
    const ratio = devicePixelRatio;
    return { width: this.canvas.width, height: this.canvas.height, scale: interfaceScale(ratio), ratio };
  }
}
