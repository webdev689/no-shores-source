// The picture tools' guards, shared by the driver (webgpu-shot.cjs), the probes (webgpu-perf.cjs, webgpu-stall.cjs)
// and uiShot: the machine's one picture run at a time, served in turn; a network that refuses R2, said once; and the
// port R2 answers, refused where another server holds it. Each says its cause and stops rather than wait in silence.
const { mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');

/** Where the run that holds the machine's one picture run writes its pid and boot. */
const LOCK = join(tmpdir(), 'webgpu-shot.lock');

/** This boot of the machine: a lock written in another boot names a pid that may since be anyone's. */
const BOOT = (() => {
  try {
    return readFileSync('/proc/sys/kernel/random/boot_id', 'utf8').trim();
  } catch {
    return '';
  }
})();

/** Whether the run a lock or a ticket names (`<pid> <boot id>`) still runs: one from another boot never does, and a
 *  record without a boot (a lock whose boot file is not written yet) is judged by its pid alone. */
function holds(record) {
  const [pid, boot = ''] = record.trim().split(/\s+/);
  const holder = Number(pid);
  if (!(holder > 0) || (boot && BOOT && boot !== BOOT)) return false;
  if (holder === process.pid) return true;
  try {
    process.kill(holder, 0);
    return true;
  } catch (error) {
    return error.code === 'EPERM';
  }
}

const readOr = (path) => {
  try {
    return readFileSync(path, 'utf8');
  } catch {
    return '';
  }
};

// One picture run at a time on the machine: two at once outrun its memory and slow each other's frames. A run waits
// its turn: it takes a ticket (a file named by the time it came, holding its pid and boot, written whole under another
// name first) and takes the lock only once no live ticket is older than its own, so waiters are served in the order
// they came. Only the oldest waiter touches the lock, so two never take it at once; a lock or ticket whose run has
// died, or comes from another boot, is cleared. The lock holds the pid alone, as the driver on another branch reads
// it; its pid and boot sit beside it (`<lock>.boot`), trusted only while they name the lock's own pid: a driver from
// another branch writes no boot file, so one left by an earlier run is judged by the lock's pid alone.
async function takeLock(lock = LOCK, pause = 2000) {
  const queue = `${lock}.queue`;
  mkdirSync(queue, { recursive: true });
  const record = `${process.pid} ${BOOT}`;
  const ticket = `${String(Date.now()).padStart(15, '0')}-${process.pid}`;
  writeFileSync(join(queue, `.${ticket}`), record);
  renameSync(join(queue, `.${ticket}`), join(queue, ticket));
  const leave = () => rmSync(join(queue, ticket), { force: true });
  const held = () => {
    const pid = readOr(lock).trim();
    const [bootPid, boot = ''] = readOr(`${lock}.boot`).trim().split(/\s+/);
    return bootPid === pid ? `${pid} ${boot}` : pid;
  };
  process.on('exit', () => {
    leave();
    if (Number(readOr(lock)) === process.pid) rmSync(lock, { force: true });
  });
  let told = false;
  for (;;) {
    const ahead = readdirSync(queue)
      .filter((other) => !other.startsWith('.') && other < ticket)
      .filter((other) => holds(readOr(join(queue, other))) || (rmSync(join(queue, other), { force: true }), false));
    if (ahead.length === 0) {
      try {
        writeFileSync(lock, String(process.pid), { flag: 'wx' });
        writeFileSync(`${lock}.boot`, record);
        leave();
        return;
      } catch {
        if (!holds(held())) {
          rmSync(lock, { force: true });
          continue;
        }
      }
    }
    if (!told) console.log(`another picture run (pid ${readOr(lock).trim()}) holds ${lock}: waiting in turn, ${ahead.length} ahead`);
    told = true;
    await new Promise((wake) => setTimeout(wake, pause));
  }
}

/** Said once when this session's network refuses R2, and the run stops: nothing it draws would be the game's. */
const R2_REFUSED =
  "this session's network refuses R2: the game's files come from R2's public bucket, which must answer. Move this " +
  "session's network to an environment whose rule allows the R2 host, then run again; retrying here changes nothing.";

/** Whether an R2 read was refused by the network rather than answered: its answer's status (the agent proxy's 403,
 *  as Playwright's own fetch and the page both see it), or the error a failed request names (a refused tunnel, a
 *  host the network does not reach). R2's public bucket answers 200, 206 or 404 itself. */
function refusedR2(status, failure = '') {
  return status === 403 || /TUNNEL|PROXY|NAME_NOT_RESOLVED|CONNECTION_REFUSED|ADDRESS_UNREACHABLE/i.test(failure);
}

/** Stops the run, once, when a read of R2 by the page or its workers is refused: `stop` is told the cause. */
function watchR2(page, stop = (why) => (console.log(why), process.exit(1))) {
  let said = false;
  const refuse = (url, how) => {
    if (said) return;
    said = true;
    stop(`${R2_REFUSED} (${new URL(url).host} ${how})`);
  };
  page.on('response', (response) => {
    if (response.url().includes('.r2.dev/') && refusedR2(response.status()))
      refuse(response.url(), `answered ${response.status()} ${response.statusText()}`);
  });
  page.on('requestfailed', (request) => {
    const failure = request.failure()?.errorText ?? '';
    if (request.url().includes('.r2.dev/') && refusedR2(0, failure)) refuse(request.url(), failure);
  });
}

/** The browser's launch behind a cloud session's proxy (`HTTPS_PROXY`), the page's own server bypassed. */
const PROXY = process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } } : {};

/** Serves `server` on port 5173, the one origin R2 answers; where another server holds it, says so and refuses. */
function listen5173(server) {
  return new Promise((done, failed) => {
    server.once('error', (error) =>
      failed(
        error.code === 'EADDRINUSE'
          ? new Error('port 5173 is held by another server: R2 answers that origin alone, so stop it (by its pid) first')
          : error,
      ),
    );
    server.listen(5173, 'localhost', done);
  });
}

module.exports = { BOOT, LOCK, PROXY, R2_REFUSED, holds, listen5173, refusedR2, takeLock, watchR2 };
