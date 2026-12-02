// The game added to a phone's home screen: its web app manifest (its name, full screen, held either way up, on black)
// and its icon, the desktop app's own (`serverIconSheet`, as `desktop/release/icon.ts` writes it), which a home screen
// draws down to its size. Made at build time, as the desktop's icon is, so no picture is kept in git.
import { serverIconSheet } from './logo.ts';
import { pngOf } from './png.ts';

/** The icon's file, as the manifest and the page (an iPhone's home screen icon) name it. */
export const ICON = 'icon.png';

/** The files the page serves beside itself for its install, by name: the manifest and the icon. */
export function webAppFiles(): Map<string, string | Uint8Array> {
  const icon = serverIconSheet();
  const manifest = {
    name: 'No Shores',
    short_name: 'No Shores',
    start_url: './',
    scope: './',
    display: 'fullscreen',
    orientation: 'any',
    background_color: '#000000',
    theme_color: '#000000',
    // Night to its edges, its letter in the middle: a phone may cut it to its own shape.
    icons: [{ src: ICON, sizes: `${icon.width}x${icon.height}`, type: 'image/png', purpose: 'any maskable' }],
  };
  return new Map<string, string | Uint8Array>([
    ['manifest.webmanifest', `${JSON.stringify(manifest, null, 2)}\n`],
    [ICON, pngOf(icon)],
  ]);
}
