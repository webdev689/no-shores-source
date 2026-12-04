// Measures the Drowned Vale's music as it plays in a browser, offline: each song rendered through the game's own song
// player in headless Chromium (render.mjs), its loudness and peak at the full music volume in each mood's layers,
// its energy over the partials ceiling and what its notes cost to schedule and to synthesise; each instrument alone;
// and, with an out folder, each piece's first 30 s as an MP3 to listen to.
//
//   node tools/music/measure.mjs <figures.json> [mp3 folder]
//
// The figures carry the fingerprint of the songs and instruments they were measured on (fingerprint.ts), and
// valeLoudness.test.ts holds them to the music's targets and to that fingerprint.

import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { format, resolveConfig } from 'prettier';

const here = dirname(fileURLToPath(import.meta.url));
const [figuresPath, mp3s] = process.argv.slice(2);
if (!figuresPath) throw new Error('usage: node tools/music/measure.mjs <figures.json> [mp3 folder]');

const bundled = await build({ entryPoints: [join(here, 'render.mjs')], bundle: true, write: false, format: 'iife' });
const script = bundled.outputFiles[0].text;
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage();
page.on('pageerror', (error) => console.error(error));
await page.addScriptTag({ content: script });

const { fingerprint } = await import(join(here, 'fingerprint.ts'));

/** The pieces the owner hears first, by the names render.mjs gives them, and what each is called. */
const PIECES = {
  waking: 'the Waking',
  mending: 'the Mending',
  choir: 'the Choir',
  ways: 'the Unlit Ways',
  shores: 'the Two Shores',
  scrivener1: 'the Scrivener',
  steward1: 'the Steward',
  'vale-descent': 'the Descent',
  'vale-stair': 'the Broken Stair',
  'vale-after-bells': 'After the Bells',
};

const figures = { fingerprint: fingerprint(), songs: {}, voices: await page.evaluate(() => globalThis.voices()) };
const names = await page.evaluate(() => globalThis.songNames());
for (const name of names) {
  const calm = name.startsWith('vale-');
  const moods = calm ? ['calm'] : ['tension', 'combat', 'peak'];
  figures.songs[name] = {};
  for (const mood of moods) {
    const found = await page.evaluate(([song, moodOf]) => globalThis.render(song, 60, moodOf, 7), [name, mood]);
    figures.songs[name][mood] = found;
    console.log(
      name,
      mood,
      found.rms.toFixed(2),
      found.peak.toFixed(2),
      found.over6k.toExponential(1),
      found.scheduleMs.perSecond.toFixed(2),
      found.renderSpeed.toFixed(1),
    );
  }
}
// Laid out as Prettier lays it out, so the commit hook's format check takes a fresh measure as it is written.
const options = { ...(await resolveConfig(figuresPath)), filepath: figuresPath };
writeFileSync(figuresPath, await format(`${JSON.stringify(figures, null, 2)}\n`, options));

if (mp3s) {
  mkdirSync(mp3s, { recursive: true });
  const scratch = mkdtempSync(join(tmpdir(), 'vale-'));
  for (const [name, title] of Object.entries(PIECES)) {
    const mood = name.startsWith('vale-') ? 'calm' : 'peak';
    const found = await page.evaluate(([song, moodOf]) => globalThis.render(song, 30, moodOf, 7, true), [name, mood]);
    const raw = join(scratch, `${name}.raw`);
    writeFileSync(raw, Buffer.from(found.pcm, 'base64'));
    const file = join(mp3s, `${title.replace(/^the /, '').replace(/ /g, '-').toLowerCase()}.mp3`);
    execFileSync('ffmpeg', [
      '-y',
      '-loglevel',
      'error',
      '-f',
      's16le',
      '-ar',
      '48000',
      '-ac',
      '2',
      '-i',
      raw,
      '-b:a',
      '192k',
      file,
    ]);
    console.log('wrote', file, found.rms.toFixed(2), found.peak.toFixed(2));
  }
}
await browser.close();
