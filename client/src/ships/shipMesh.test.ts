import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadShip, readShipMesh, shipLanterns, shipSails, shipWaterline, VERTEX_BYTES, warmShip } from './shipMesh.ts';

const WATERLINE = { length_m: 6, beam_m: 2, draught_m: 0.5 };

/** A mesh file as the export writes it: its header, padded, then the vertices and the indices. */
function meshFile(vertices: number, indices: readonly number[], claimed = vertices): ArrayBuffer {
  const header = JSON.stringify({
    name: 'square',
    vertices: claimed,
    indices: indices.length,
    bounds: [
      [-1, -1, 0],
      [1, 1, 0],
    ],
    waterline: WATERLINE,
  });
  const text = new TextEncoder().encode(header + ' '.repeat((4 - ((4 + header.length) % 4)) % 4));
  const bytes = new ArrayBuffer(4 + text.length + vertices * VERTEX_BYTES + indices.length * 4);
  const view = new DataView(bytes);
  view.setUint32(0, text.length, true);
  new Uint8Array(bytes, 4).set(text);
  const start = 4 + text.length;
  for (let vertex = 0; vertex < vertices; vertex++) {
    view.setFloat32(start + vertex * VERTEX_BYTES, vertex % 2, true);
    view.setInt8(start + vertex * VERTEX_BYTES + 14, 127);
    view.setUint8(start + vertex * VERTEX_BYTES + 24, vertex % 5);
  }
  indices.forEach((index, corner) => view.setUint32(start + vertices * VERTEX_BYTES + corner * 4, index, true));
  return bytes;
}

test('a ship mesh reads as its header, its vertices and its triangles', () => {
  const mesh = readShipMesh(meshFile(4, [0, 1, 2, 2, 1, 3]));
  assert.equal(mesh.name, 'square');
  assert.equal(mesh.vertexCount, 4);
  assert.deepEqual([...mesh.indices], [0, 1, 2, 2, 1, 3]);
  assert.equal(mesh.vertices.byteLength, 4 * VERTEX_BYTES);
  assert.deepEqual(mesh.waterline, { lengthM: 6, beamM: 2, draughtM: 0.5 });
});

test('a warmed ship is fetched once for the loading that takes it, the next is fetched again, a failed one afresh', async () => {
  const asked: string[] = [];
  let refuse = false;
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async (url: string) => {
    asked.push(url);
    await new Promise((done) => setTimeout(done, 5));
    return refuse ? new Response('', { status: 404 }) : new Response(meshFile(4, [0, 1, 2]));
  }) as typeof fetch;
  try {
    warmShip('brig');
    warmShip('brig');
    assert.equal((await loadShip('brig')).vertexCount, 4);
    assert.equal(asked.length, 1, 'the warming, asked twice, and the loading share one fetch');
    await new Promise((done) => setTimeout(done, 1));
    warmShip('frigate');
    await new Promise((done) => setTimeout(done, 20));
    await loadShip('frigate');
    assert.equal(asked.length, 2, 'a warming that came is kept for its loading');
    await loadShip('frigate');
    assert.equal(asked.length, 3, 'a loading took it, so the next fetches again');
    refuse = true;
    warmShip('brig');
    await new Promise((done) => setTimeout(done, 20));
    refuse = false;
    assert.equal((await loadShip('brig')).vertexCount, 4, 'a failed warming is fetched afresh');
    assert.equal(asked.length, 5);
    warmShip('no such ship');
    await assert.rejects(loadShip('no such ship'), /no ship is published/);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('a mesh whose header claims more than its bytes hold, or a corner past its vertices, is refused', () => {
  assert.throws(() => readShipMesh(meshFile(4, [0, 1, 2], 5)), /bytes/);
  assert.throws(() => readShipMesh(meshFile(4, [0, 1, 4])), /corner/);
  assert.throws(() => readShipMesh(new ArrayBuffer(2)), /bytes/);
});

test('a mesh without a waterline, or with counts that are not whole, is refused', () => {
  const header = (fields: Record<string, unknown>) => {
    const text = new TextEncoder().encode(JSON.stringify(fields).padEnd(64, ' '));
    const bytes = new ArrayBuffer(4 + text.length);
    new DataView(bytes).setUint32(0, text.length, true);
    new Uint8Array(bytes, 4).set(text);
    return bytes;
  };
  assert.throws(() => readShipMesh(header({ name: 'none', vertices: 0, indices: 0 })), /waterline/);
  const flat = { length_m: 0, beam_m: 2, draught_m: 0.5 };
  assert.throws(() => readShipMesh(header({ name: 'flat', vertices: 0, indices: 0, waterline: flat })), /waterline/);
  const half = { name: 'half', vertices: 0.5, indices: 0, waterline: WATERLINE };
  assert.throws(() => readShipMesh(header(half)), /whole/);
});

test("the Brig's sails are its two staysails, six square sails each on its four corners, and its gaff", () => {
  const sails = shipSails('brig');
  assert.deepEqual(
    sails.map((sail) => sail.kind),
    ['stay', 'stay', 'square', 'square', 'square', 'square', 'square', 'square', 'gaff'],
  );
  for (const sail of sails)
    if (sail.kind === 'square') {
      const corners = [sail.foot_port, sail.foot_starboard, sail.head_port, sail.head_starboard];
      assert.ok(corners.every((corner) => corner.length === 3 && corner.every(Number.isFinite)));
      assert.ok(sail.head_port[2] > sail.foot_port[2] && sail.foot_port[1] < 0 && sail.foot_starboard[1] > 0);
    }
  assert.deepEqual(
    shipSails('sloop').map((sail) => sail.kind),
    ['stay', 'gaff'],
  );
});

test("each built hull's stern lantern is in its manifest, on its centreline over its taffrail; the Sloop has none", () => {
  assert.deepEqual(shipLanterns('sloop'), []);
  for (const name of ['schooner', 'brig', 'frigate']) {
    const [lantern, ...more] = shipLanterns(name);
    assert.equal(more.length, 0, name);
    const [x, y, z] = lantern ?? [0, 0, 0];
    assert.ok(x < -shipWaterline(name).lengthM / 2 + 2 && y === 0 && z > 3, `${name}: ${String(lantern)}`);
  }
});
