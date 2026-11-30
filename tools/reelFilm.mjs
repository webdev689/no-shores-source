// A story reel filmed headless as the game plays it, sound and all, for the owner to watch:
// `node tools/reelFilm.mjs <out.mp4> [--reel expanse] [--size 1280x720] [--fps 24] [--pass both|pictures|sound|join]`
// [--only score|sounds] (the sound pass records the score alone, or the plates' sounds and voice alone).
// Its pictures are stepped a frame at a time through the real player and compositor (client/src/game/reels/
// reelFilm.ts), so a software GPU films it at its true pace; its sound is played once in real time through the game's
// own audio and recorded; ffmpeg joins them where the plates first rise. Record the sound on an idle machine: a loaded
// one stutters it. Frames and the recording are kept beside the film (`<out>.frames/`, `<out>.webm`) so one pass can be
// taken again alone.
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { parseArgs } from 'node:util';
import { createServer } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright');

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    reel: { type: 'string', default: 'expanse' },
    size: { type: 'string', default: '1280x720' },
    fps: { type: 'string', default: '24' },
    pass: { type: 'string', default: 'both' },
    only: { type: 'string' },
  },
});
const out = positionals[0];
if (!out) throw new Error('name the film: node tools/reelFilm.mjs <out.mp4>');
const [width, height] = values.size.split('x').map(Number);
const fps = Number(values.fps);
const frames = `${out}.frames`;
const times = `${out}.times.json`;
const kept = existsSync(times) ? JSON.parse(readFileSync(times, 'utf8')) : {};

async function passes() {
  // Port 5173, the only origin R2 answers, so the picked recordings come.
  const server = await createServer({ server: { port: 5173, strictPort: true }, logLevel: 'error' });
  await server.listen();
  const browser = await chromium.launch({
    args: [
      '--enable-unsafe-webgpu',
      '--enable-unsafe-swiftshader',
      '--use-angle=swiftshader',
      '--autoplay-policy=no-user-gesture-required',
    ],
    ...(process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } } : {}),
  });
  try {
    const page = await browser.newPage({ reducedMotion: 'no-preference' });
    page.on('console', (message) => {
      if (message.type() === 'error') console.log(`page error: ${message.text()}`);
    });
    page.setDefaultTimeout(0);
    await page.route(
      (url) => url.hostname.endsWith('.r2.dev'),
      async (route) => {
        const response = await route.fetch({
          headers: { ...route.request().headers(), origin: 'http://localhost:5173' },
        });
        await route.fulfill({ response, headers: { ...response.headers(), 'access-control-allow-origin': '*' } });
      },
    );
    await page.goto('http://localhost:5173/src/ui/shot.ts');
    if (values.pass !== 'sound') {
      mkdirSync(frames, { recursive: true });
      await page.exposeFunction('__filmFrame', (nth, url) => {
        writeFileSync(
          `${frames}/${String(nth).padStart(5, '0')}.png`,
          Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'),
        );
        if (nth % (fps * 5) === 0) console.log(`frame ${nth} (${(nth / fps).toFixed(0)} s)`);
      });
      kept.pictures = await page.evaluate(
        async ({ reel, width, height, fps }) =>
          (await import('/src/game/reels/reelFilm.ts')).filmReel(reel, width, height, fps),
        { reel: values.reel, width, height, fps },
      );
      console.log('pictures', kept.pictures);
    }
    if (values.pass !== 'pictures') {
      const { webm, ...when } = await page.evaluate(
        async ({ reel, only }) => (await import('/src/game/reels/reelFilm.ts')).recordReel(reel, only),
        { reel: values.reel, only: values.only ?? null },
      );
      writeFileSync(`${out}.webm`, Buffer.from(webm, 'base64'));
      kept.sound = when;
      console.log('sound', when);
    }
    writeFileSync(times, JSON.stringify(kept, null, 2));
  } finally {
    await browser.close();
    await server.close();
  }
}
// `join` takes neither pass again: only the film is joined anew from what they kept.
if (values.pass !== 'join') await passes();

// Joined where the plates first rose in each pass, cut to the pictures' length.
if (kept.pictures && kept.sound && existsSync(`${out}.webm`)) {
  const shift = kept.pictures.risen - kept.sound.risen;
  const aligned =
    shift >= 0 ? `adelay=${Math.round(shift * 1000)}:all=1` : `atrim=start=${-shift},asetpts=PTS-STARTPTS`;
  // Turned up as a whole so its loudest moment stands at -1 dBFS: the game's own levels are kept, only louder to watch.
  const { stderr: detected } = spawnSync(
    'ffmpeg',
    ['-hide_banner', '-i', `${out}.webm`, '-af', 'volumedetect', '-f', 'null', '-'],
    { encoding: 'utf8' },
  );
  const loudest = Number(/max_volume: (-?[\d.]+) dB/.exec(detected)?.[1] ?? '-1');
  const audio = `${aligned},volume=${(-1 - loudest).toFixed(1)}dB`;
  execFileSync('ffmpeg', [
    ...['-y', '-loglevel', 'error', '-framerate', String(fps), '-i', `${frames}/%05d.png`, '-i', `${out}.webm`],
    ...['-filter:a', audio, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', '-c:a', 'aac', '-b:a', '192k'],
    ...['-t', String(kept.pictures.ended), '-movflags', '+faststart', out],
  ]);
  console.log(`wrote ${out}`);
}
