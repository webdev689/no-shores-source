import assert from 'node:assert/strict';
import { register } from 'node:module';
import { test } from 'node:test';

// The Worker's runtime module, which Node has not: its two base classes are all the Worker's modules take from it.
const runtime = encodeURIComponent('export class WorkerEntrypoint {} export class DurableObject {}');
const resolve = `export async function resolve(name, context, next) {
  return name === 'cloudflare:workers' ? { url: 'data:text/javascript,${runtime}', shortCircuit: true } : next(name, context);
}`;
register(`data:text/javascript,${encodeURIComponent(resolve)}`);

test('the Worker names the commit its deploy stamped on /v1/health, which the deploy checks', async () => {
  // By its address, so Node's types never take in the Worker's own, which are Cloudflare's.
  const { default: worker } = (await import(new URL('./worker.ts', import.meta.url).href)) as {
    default: { fetch(request: Request, env: object, context: object): Promise<Response> };
  };
  const answer = await worker.fetch(
    new Request('https://accounts.example/v1/health'),
    { PAGES: '', ACCOUNTS_COMMIT: 'abc123' },
    {},
  );
  assert.deepEqual(await answer.json(), { ok: true, discord: false, commit: 'abc123' });
});
