import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LATEST_NAMES } from '../../site/worker.ts';
import { HALVES, LATEST_FILES, latestOf, mergeFeeds, releaseFiles, releasePlan } from './publish.ts';

const version = '2026.1125.1230';

test('the names that never move are the ones the site answers', () => {
  assert.deepEqual(Object.keys(LATEST_FILES), [...LATEST_NAMES]);
});

test('the two halves of a release name every name that never moves, each once', () => {
  const names = Object.values(HALVES).flatMap((half) => [...half.names]);
  assert.deepEqual(names.toSorted(), Object.keys(LATEST_FILES).toSorted());
});

test('every installer goes up before any feed, and the feeds go last', () => {
  for (const half of ['windows-linux', 'mac'] as const) {
    const order = releaseFiles(version, half);
    const firstFeed = order.findIndex((name) => name.endsWith('.yml') || name === 'latest.json');
    assert.ok(firstFeed > 0);
    assert.ok(order.slice(firstFeed).every((name) => name.endsWith('.yml') || name === 'latest.json'));
    assert.equal(order.at(-1)?.endsWith('.yml'), true);
  }
});

test('a release missing any file says which, and is not published', () => {
  const all = releaseFiles(version, 'windows-linux').filter((name) => name !== 'latest.json');
  assert.deepEqual(releasePlan(all, version, 'windows-linux').missing, []);
  assert.deepEqual(
    releasePlan(
      all.filter((name) => !name.endsWith('.deb')),
      version,
      'windows-linux',
    ).missing,
    [`No-Shores-${version}-linux-amd64.deb`],
  );
});

test('Windows and Linux release without the Mac, and the Mac alone', () => {
  const windowsLinux = releaseFiles(version, 'windows-linux');
  assert.ok(
    windowsLinux.every((name) => !name.includes('mac')),
    windowsLinux.join(', '),
  );
  const mac = releaseFiles(version, 'mac');
  assert.ok(
    mac.every((name) => name.includes('mac') || name === 'latest.json'),
    mac.join(', '),
  );
});

test('latest.json names each newest installer, the other half at its own version', () => {
  const macAt = '2026.1201.406';
  const latest = JSON.parse(latestOf(version, 'windows-linux', macAt)) as {
    version: string;
    files: Record<string, string>;
  };
  assert.equal(latest.version, version);
  assert.equal(latest.files['windows'], `No-Shores-${version}-windows-x64-setup.exe`);
  assert.equal(latest.files['linux-appimage'], `No-Shores-${version}-linux-x86_64.AppImage`);
  assert.equal(latest.files['mac-arm64'], `No-Shores-${macAt}-mac-arm64.dmg`);
  const firstMac = JSON.parse(latestOf(version, 'mac', null)) as { files: Record<string, string> };
  assert.deepEqual(Object.keys(firstMac.files), ['mac-arm64', 'mac-x64'], 'a half never released is named by none');
});

const appImageFeed = `version: ${version}
files:
  - url: No-Shores-${version}-linux-x86_64.AppImage
    sha512: oXuIXELIbO0TJNddZCc+Zyd9oes/rGhofA8wORjQhS7XtFsFL1iE5i6SzWEl4Als8HSrPyGCuOwO9R2NxuIcfw==
    size: 126055374
    blockMapSize: 132066
path: No-Shores-${version}-linux-x86_64.AppImage
sha512: oXuIXELIbO0TJNddZCc+Zyd9oes/rGhofA8wORjQhS7XtFsFL1iE5i6SzWEl4Als8HSrPyGCuOwO9R2NxuIcfw==
releaseDate: '2026-11-25T13:25:22.994Z'
`;
const debFeed = `version: ${version}
files:
  - url: No-Shores-${version}-linux-amd64.deb
    sha512: +dMQLr77HqNQ2dAqvBmF6bHE+VFsy5LHprQVcQrA53fdTkXKOkH76k6KxcVx8bmE3j6FP2nfY42vTYcFZL8J/A==
    size: 101303076
path: No-Shores-${version}-linux-amd64.deb
sha512: +dMQLr77HqNQ2dAqvBmF6bHE+VFsy5LHprQVcQrA53fdTkXKOkH76k6KxcVx8bmE3j6FP2nfY42vTYcFZL8J/A==
releaseDate: '2026-11-25T13:26:02.110Z'
`;

test("Linux's two feeds become one, the AppImage's first, so each updater finds its own file there", () => {
  const merged = mergeFeeds(appImageFeed, debFeed);
  assert.equal(
    merged,
    `version: ${version}
files:
  - url: No-Shores-${version}-linux-x86_64.AppImage
    sha512: oXuIXELIbO0TJNddZCc+Zyd9oes/rGhofA8wORjQhS7XtFsFL1iE5i6SzWEl4Als8HSrPyGCuOwO9R2NxuIcfw==
    size: 126055374
    blockMapSize: 132066
  - url: No-Shores-${version}-linux-amd64.deb
    sha512: +dMQLr77HqNQ2dAqvBmF6bHE+VFsy5LHprQVcQrA53fdTkXKOkH76k6KxcVx8bmE3j6FP2nfY42vTYcFZL8J/A==
    size: 101303076
path: No-Shores-${version}-linux-x86_64.AppImage
sha512: oXuIXELIbO0TJNddZCc+Zyd9oes/rGhofA8wORjQhS7XtFsFL1iE5i6SzWEl4Als8HSrPyGCuOwO9R2NxuIcfw==
releaseDate: '2026-11-25T13:25:22.994Z'
`,
  );
});

test('feeds of two versions are never merged', () => {
  assert.throws(() => mergeFeeds(appImageFeed, debFeed.replace(`version: ${version}`, 'version: 2026.1125.1231')));
});
