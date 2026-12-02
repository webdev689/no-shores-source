import assert from 'node:assert/strict';
import { test } from 'node:test';
import manifest from '../../../content/modules/modules.json' with { type: 'json' };
import { inOpenWorld, loadModules, loadModulesFirst, moduleMesh, modulesStood } from './modules.ts';

test("a city's own modules are fetched ahead of the world's, and it waits for theirs alone", async (context) => {
  const world = manifest.modules.flatMap((module, number) => (inOpenWorld(module.name) ? [{ module, number }] : []));
  // Two modules late in the manifest, which a city stands.
  const own = world.slice(-3, -1);
  const ownMeshes = new Set(own.flatMap(({ module }) => module.groups.map((group) => group.mesh)));
  const total = world.reduce((sum, { module }) => sum + module.groups.length, 0);
  const asked: string[] = [];
  context.mock.method(globalThis, 'fetch', async (url: string) => {
    asked.push(url.slice(manifest.base.length));
    await new Promise((done) => setTimeout(done, 1));
    return new Response(new ArrayBuffer(8));
  });
  const everything = loadModules(0);
  await loadModulesFirst(new Set(own.map(({ number }) => number)), 0);
  for (const { module, number } of own)
    module.groups.forEach((_group, index) => assert.ok(moduleMesh(number, index), `${module.name} ${index}: read`));
  assert.ok(asked.length < total / 2, `waited for ${asked.length} of ${total} fetches, not every one`);
  const firstOwn = asked.findIndex((mesh) => ownMeshes.has(mesh));
  assert.ok(firstOwn >= 0 && firstOwn < 16, `its own begun among the first: at ${firstOwn}`);
  await everything;
  assert.equal(asked.length, total, 'the rest still fetched, each group once');
  await loadModulesFirst(new Set(own.map(({ number }) => number)), 1);
  assert.equal(asked.length, total, 'nothing asked again once read');
});

test('the modules a city stands are those its solids are surface groups of', () => {
  const solids = [
    { shape: 'module', module: 4, group: 0 },
    { shape: 'module', module: 4, group: 1 },
    { shape: 'block' },
    { shape: 'module', module: 9, group: 0 },
  ];
  assert.deepEqual([...modulesStood(solids)], [4, 9]);
});
