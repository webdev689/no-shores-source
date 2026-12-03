// The screen's safe area: how far in from each edge of the view nothing the game draws should stand, CSS pixels, for a
// phone's notch or cut-out, its rounded corners and its home bar. The page reads it from the browser's
// `env(safe-area-inset-*)`, which the page's style puts on its root's padding (index.html, with
// `viewport-fit=cover`, so the world may fill the whole screen); the game's worker has what the page last sent.
// `&insets=47,0,34,0` in the address (top, right, bottom, left) stands in for a phone's on any screen, to picture it.

/** The safe area's insets from each edge, CSS px. */
export interface Insets {
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly left: number;
}

export const NO_INSETS: Insets = { top: 0, right: 0, bottom: 0, left: 0 };

/** How far in from the safe area a window's frame and a held map's parchment stand on a phone, CSS px: windows want
 *  the room, so less than the HUD's edge. */
export const PHONE_INSET = 8;

/** The stand-in insets the address asks for (`insets=top,right,bottom,left`), or null. */
export function insetsAsked(search: string): Insets | null {
  const asked = new URLSearchParams(search).get('insets')?.split(',').map(Number);
  if (asked?.length !== 4 || !asked.every((inset) => Number.isFinite(inset) && inset >= 0)) return null;
  const [top = 0, right = 0, bottom = 0, left = 0] = asked;
  return { top, right, bottom, left };
}

/** The insets as the page's style resolves them: its root's padding, which a browser resolves to the pixels it lays
 *  (CSSOM's resolved value for padding is its used value); none where it has none (a computer's screen, or a test's
 *  page). */
function pageInsets(): Insets {
  const root = globalThis.document?.documentElement;
  if (!root || typeof getComputedStyle !== 'function') return NO_INSETS;
  const padding = getComputedStyle(root);
  const read = (side: string) => Math.max(0, Number.parseFloat(padding.getPropertyValue(`padding-${side}`)) || 0);
  return { top: read('top'), right: read('right'), bottom: read('bottom'), left: read('left') };
}

/** What the page sent, in the game's worker; null on the page itself. */
let sent: (() => Insets) | null = null;

/** The safe area's insets now: the address's stand-ins where it asks, else the page's, read on the page or sent from
 *  it to the game's worker. */
export function safeInsets(): Insets {
  if (sent) return sent();
  return insetsAsked(globalThis.location?.search ?? '') ?? pageInsets();
}

/** In the game's worker, where no page is: `read` answers what the page last sent. */
export function insetsFrom(read: () => Insets): void {
  sent = read;
}

/** A view `size` less the safe area's `insets`: the room a screen set against it (`Float.to: 'safe'`) has. */
export const safeSizeOf = (
  size: { readonly width: number; readonly height: number },
  insets: Insets,
): { readonly width: number; readonly height: number } => ({
  width: Math.max(0, size.width - insets.left - insets.right),
  height: Math.max(0, size.height - insets.top - insets.bottom),
});
