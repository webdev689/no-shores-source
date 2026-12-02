import assert from 'node:assert/strict';
import { test } from 'node:test';
import { logoSheet, serverIconSheet } from './logo.ts';
import { ICON, webAppFiles } from './webApp.ts';

/** A PNG's width and height, from its header. */
const sizeOf = (png: Uint8Array): [number, number] => {
  const view = new DataView(png.buffer, png.byteOffset, png.byteLength);
  return [view.getUint32(16), view.getUint32(20)];
};

test("the manifest opens the game full screen, either way up, on black, wearing the desktop app's icon", () => {
  const files = webAppFiles();
  const manifest = JSON.parse(String(files.get('manifest.webmanifest')));
  assert.equal(manifest.name, 'No Shores');
  assert.equal(manifest.display, 'fullscreen');
  assert.equal(manifest.orientation, 'any');
  assert.equal(manifest.background_color, '#000000');
  assert.equal(manifest.start_url, './', 'relative, so the page installs wherever it is served');
  const sides = manifest.icons.map((icon: { sizes: string }) => Number(icon.sizes.split('x')[0]));
  assert.ok(
    sides.every((side: number) => side >= 512),
    "a home screen's and a splash's sizes are drawn down from it",
  );
  for (const icon of manifest.icons) {
    const png = files.get(icon.src);
    assert.ok(png instanceof Uint8Array, `${icon.src} is made`);
    assert.deepEqual(sizeOf(png), icon.sizes.split('x').map(Number));
  }
  assert.equal(manifest.icons[0].src, ICON, "the iPhone's icon is the same");
  assert.deepEqual(sizeOf(files.get(ICON) as Uint8Array), [serverIconSheet().width, serverIconSheet().height]);
});

test("the icon's letter stands in a phone's safe middle, so a phone may cut the icon round", () => {
  const icon = serverIconSheet();
  const ground = new Set([...icon.cells.slice(0, icon.width), '#192a48', '#132039', '#0e182c', '#b4c1d6']);
  const letter = new Set(logoSheet().cells.filter((ink) => ink && !ground.has(ink)));
  const middle = icon.width / 2;
  let far = 0;
  icon.cells.forEach((ink, place) => {
    if (!letter.has(ink)) return;
    const [x, y] = [(place % icon.width) + 0.5, Math.floor(place / icon.width) + 0.5];
    far = Math.max(far, Math.hypot(x - middle, y - middle));
  });
  assert.ok(far > 10, 'the letter is found');
  assert.ok(far <= icon.width * 0.4, `the letter reaches ${far.toFixed(1)} px from the middle of ${icon.width}`);
});
