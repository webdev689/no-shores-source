// The picture driver's guards, without a browser: `node --test tools/claude-toolkit/webgpu-shot.test.cjs`.
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } = require('node:fs');
const { createServer } = require('node:http');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { test } = require('node:test');
const { SLOW_CLOCK, servesThisCheckout, startRun } = require('./webgpu-shot.cjs');
const { BOOT, R2_REFUSED, listen5173, refusedR2, takeLock, watchR2 } = require('./shot-guards.cjs');

/** A lock's path in a folder of its own. */
const lockIn = () => join(mkdtempSync(join(tmpdir(), 'shot-lock-')), 'lock');
/** Whether `taking` settles within `millis` milliseconds. */
const settles = (taking, millis) =>
  Promise.race([taking.then(() => true), new Promise((wake) => setTimeout(() => wake(false), millis))]);

test('a lock held by a live run of this boot is waited for, and one left by a dead run is taken over', async () => {
  const lock = lockIn();
  writeFileSync(lock, String(process.ppid));
  writeFileSync(`${lock}.boot`, `${process.ppid} ${BOOT}`);
  const said = [];
  const log = console.log;
  console.log = (line) => said.push(line);
  const taking = takeLock(lock, 10);
  try {
    assert.equal(await settles(taking, 100), false, 'it waits while the holder runs');
  } finally {
    console.log = log;
  }
  assert.ok(said.some((line) => line.includes(`pid ${process.ppid}`)), `the holder named: ${said}`);
  // No process has pid 2^22 + 1 here: Linux's pids stop at 2^22.
  writeFileSync(lock, String(2 ** 22 + 1));
  assert.equal(await settles(taking, 500), true, 'the dead run\'s lock taken over');
  // The pid alone, as a driver on another branch reads it, and the boot beside it.
  assert.equal(readFileSync(lock, 'utf8'), String(process.pid));
  assert.equal(readFileSync(`${lock}.boot`, 'utf8'), `${process.pid} ${BOOT}`);
});

test('a lock written in another boot is stale, though its pid now runs', async () => {
  const lock = lockIn();
  writeFileSync(lock, String(process.ppid));
  writeFileSync(`${lock}.boot`, `${process.ppid} another-boot`);
  assert.equal(await settles(takeLock(lock, 10), 500), true);
  assert.equal(readFileSync(lock, 'utf8'), String(process.pid));
});

test('a boot file left by another run is not the lock\'s: a driver from another branch writing its pid alone is waited for', async () => {
  const lock = lockIn();
  // A run of this branch held the lock in another boot and left its boot file; after the restart a driver from
  // another branch (this test's parent, alive) took the lock, writing its pid alone.
  writeFileSync(`${lock}.boot`, `${2 ** 22 + 1} another-boot`);
  writeFileSync(lock, String(process.ppid));
  const taking = takeLock(lock, 10);
  assert.equal(await settles(taking, 100), false, 'it waits while that driver runs');
  writeFileSync(lock, String(2 ** 22 + 1));
  assert.equal(await settles(taking, 500), true, 'and takes the lock once it is gone');
});

test('waiters are served in the order they came: an older live ticket goes first, a dead one is passed', async () => {
  const lock = lockIn();
  const queue = `${lock}.queue`;
  mkdirSync(queue);
  // A waiter that came first and still runs (this test's parent), and one that came before it and died.
  writeFileSync(join(queue, `${'1'.padStart(15, '0')}-dead`), `${2 ** 22 + 1} ${BOOT}`);
  const older = join(queue, `${'2'.padStart(15, '0')}-${process.ppid}`);
  writeFileSync(older, `${process.ppid} ${BOOT}`);
  const taking = takeLock(lock, 10);
  assert.equal(await settles(taking, 100), false, 'the free lock is left to the older waiter');
  rmSync(older);
  assert.equal(await settles(taking, 500), true, 'its turn once the older one is served');
});

test('a refused R2 read is told apart from an answer: the proxy\'s 403 or a refused tunnel, never a 404', () => {
  assert.equal(refusedR2(403), true);
  assert.equal(refusedR2(0, 'net::ERR_TUNNEL_CONNECTION_FAILED'), true);
  assert.equal(refusedR2(0, 'net::ERR_NAME_NOT_RESOLVED'), true);
  assert.equal(refusedR2(404), false, 'R2 itself says a file is missing');
  assert.equal(refusedR2(0, 'net::ERR_ABORTED'), false, 'a read the page let go');
});

test('a page whose R2 reads are refused stops the run once, saying the network refuses R2', () => {
  const page = new EventEmitter();
  const said = [];
  watchR2(page, (why) => said.push(why));
  const failed = (url, errorText) => ({ url: () => url, failure: () => ({ errorText }) });
  page.emit('requestfailed', failed('http://localhost:5173/a.js', 'net::ERR_TUNNEL_CONNECTION_FAILED'));
  page.emit('response', { url: () => 'https://pub-x.r2.dev/a.mesh', status: () => 404, statusText: () => 'Not Found' });
  assert.deepEqual(said, [], 'the page\'s own server, and R2\'s own answer, are not refusals');
  page.emit('requestfailed', failed('https://pub-x.r2.dev/a.mesh', 'net::ERR_TUNNEL_CONNECTION_FAILED'));
  page.emit('response', { url: () => 'https://pub-x.r2.dev/b.mesh', status: () => 403, statusText: () => 'Forbidden' });
  assert.equal(said.length, 1, 'said once');
  assert.ok(said[0].startsWith("this session's network refuses R2") && said[0].includes(R2_REFUSED));
  assert.match(said[0], /pub-x\.r2\.dev net::ERR_TUNNEL_CONNECTION_FAILED/);
});

test('a probe refuses port 5173 held by another server, naming it', async (t) => {
  const holder = createServer();
  const held = await new Promise((up) => holder.once('error', () => up(false)).listen(5173, 'localhost', () => up(true)));
  if (!held) return t.skip('5173 is held here already: nothing to stand in for');
  try {
    await assert.rejects(listen5173(createServer()), /port 5173 is held by another server/);
  } finally {
    holder.close();
  }
});

/** A server answering each path from `pages`, 403 for any other. */
async function serving(pages) {
  const server = createServer((request, response) => {
    const page = pages[request.url];
    response.writeHead(page === undefined ? 403 : 200).end(page ?? '');
  });
  await new Promise((up) => server.listen(0, '127.0.0.1', up));
  return { server, url: `http://127.0.0.1:${server.address().port}/?at=x` };
}

test('a dev server is this checkout\'s when it serves this checkout\'s files under /@fs/, and only then', async () => {
  const top = mkdtempSync(join(tmpdir(), 'shot-top-'));
  const { server, url } = await serving({ '/?at=x': '<script src="/@vite/client">', [`/@fs${top}/package.json`]: '{}' });
  try {
    assert.equal(await servesThisCheckout(url, top), true);
    assert.match(await servesThisCheckout(url, `${top}-other`), /serves another checkout than .*-other/);
  } finally {
    server.close();
  }
});

test('a built page is this checkout\'s when its hashed script is in this checkout\'s dist/; else the path and the fix', async () => {
  const top = mkdtempSync(join(tmpdir(), 'shot-top-'));
  mkdirSync(join(top, 'dist', 'assets'), { recursive: true });
  writeFileSync(join(top, 'dist', 'assets', 'index-abc.js'), '');
  const page = '<script type="module" crossorigin src="/no-shores/assets/index-abc.js"></script>';
  const { server, url } = await serving({ '/?at=x': page });
  try {
    assert.equal(await servesThisCheckout(url, top), true);
    const other = mkdtempSync(join(tmpdir(), 'shot-other-'));
    const refused = await servesThisCheckout(url, other);
    assert.ok(refused.includes(join(other, 'dist', 'assets', 'index-abc.js')), refused);
    assert.ok(refused.includes(`--outDir "${other}/dist"`), refused);
  } finally {
    server.close();
  }
  assert.equal(await servesThisCheckout('http://127.0.0.1:9/', top), true, 'a server not up is left to the load');
});

test("the page's clock slowed runs on from where it was at the rate asked, then catches up to its own", () => {
  const own = performance.now;
  let real = 1000;
  performance.now = () => real;
  globalThis.self = globalThis;
  try {
    SLOW_CLOCK();
    assert.equal(performance.now(), 1000);
    self.__shotRate(1 / 20);
    real += 2000;
    assert.equal(performance.now(), 1100, 'two seconds count as a tenth of one');
    self.__shotRate(1);
    real += 50;
    assert.equal(performance.now(), 3050, 'its own clock again, caught up');
  } finally {
    performance.now = own;
    delete globalThis.self;
    delete globalThis.__shotRate;
  }
});

test('a plan aimed at another checkout is refused at once, never after waiting its turn behind a run', async () => {
  const lock = lockIn();
  writeFileSync(lock, String(process.ppid));
  const top = mkdtempSync(join(tmpdir(), 'shot-top-'));
  const { server, url } = await serving({ '/?at=x': '<script src="/@vite/client">' });
  try {
    const starting = startRun(url, top, lock).then(() => 'started', (error) => error.message);
    const said = await Promise.race([starting, new Promise((wake) => setTimeout(() => wake('waited'), 300))]);
    assert.match(said, /serves another checkout than/);
  } finally {
    server.close();
  }
});
