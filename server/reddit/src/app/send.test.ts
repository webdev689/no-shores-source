import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { test } from 'node:test';

import { sendJson } from './send.ts';

test('an answer states its length in bytes, as Reddit requires, and arrives whole', async () => {
  const answer = { showToast: 'Marked Fixed: the captain’s sails' };
  const server = createServer((_request, response) => sendJson(response, 200, answer));
  await new Promise<void>((resolve) => server.listen(0, resolve));
  try {
    const { port } = server.address() as AddressInfo;
    const reply = await fetch(`http://localhost:${port}/internal/triggers/install`, { method: 'POST' });
    const body = JSON.stringify(answer);
    assert.equal(reply.headers.get('content-length'), String(Buffer.byteLength(body)));
    assert.equal(reply.headers.get('transfer-encoding'), null);
    assert.deepEqual(await reply.json(), answer);
  } finally {
    server.close();
  }
});
