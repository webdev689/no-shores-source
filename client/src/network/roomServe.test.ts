import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LocalRoom } from './localRoom.ts';
import { type Opening, serveRooms } from './roomServe.ts';

/** A room standing in for one the room module opens: the character it keeps, and each one it is given. */
function standIn(character: string) {
  const given: object[] = [];
  const room = {
    player: 1,
    epoch: 0,
    keptCharacter: () => character,
    restore: (kept: string) => given.push(JSON.parse(kept) as object),
  };
  return { room, given };
}

const module = {} as WebAssembly.Module;
const ask = JSON.stringify({ hub: 'underbough', week: 2900, depth: 3, route: 'public', minute: 1 });
const trek = { hub: 'underbough', week: 2900, depth: 3, from: 2 };
const hubTown: Opening = { how: 'node', nodeText: '{}', foeAsks: false, entrance: undefined, seas: 0 };

test("a forest's block asked alone with a trip is given the character left in the hub town on it", (context) => {
  const town = standIn(JSON.stringify({ name: 'Wren', trek: null }));
  const block = standIn(JSON.stringify({ name: 'a stranger' }));
  context.mock.method(LocalRoom, 'openNode', () => town.room);
  context.mock.method(LocalRoom, 'openForest', () => block.room);
  const serve = serveRooms(() => undefined);
  serve({ kind: 'open', id: 1, module, opening: hubTown });
  serve({ kind: 'close', id: 1 });
  serve({ kind: 'open', id: 2, module, opening: { how: 'forest', ask, trek } });
  assert.deepEqual(town.given, [], 'a node is given nothing played alone');
  assert.deepEqual(block.given, [{ name: 'Wren', trek }]);
});

test("a forest's block asked with a trip before any room kept a character puts its own on that trip", (context) => {
  const block = standIn(JSON.stringify({ name: 'a stranger' }));
  context.mock.method(LocalRoom, 'openForest', () => block.room);
  serveRooms(() => undefined)({ kind: 'open', id: 1, module, opening: { how: 'forest', ask, trek } });
  assert.deepEqual(block.given, [{ name: 'a stranger', trek }]);
});

test("a forest's block asked with no trip is given the character kept as the room before left it", (context) => {
  const moved = { ...trek, depth: 4, from: 3 };
  const before = standIn(JSON.stringify({ name: 'Wren', trek: moved }));
  const next = standIn(JSON.stringify({ name: 'a stranger' }));
  const rooms = [before.room, next.room];
  context.mock.method(LocalRoom, 'openForest', () => rooms.shift());
  const serve = serveRooms(() => undefined);
  serve({ kind: 'open', id: 1, module, opening: { how: 'forest', ask, trek } });
  serve({ kind: 'close', id: 1 });
  serve({ kind: 'open', id: 2, module, opening: { how: 'forest', ask: ask.replace('"depth":3', '"depth":4') } });
  assert.deepEqual(next.given, [{ name: 'Wren', trek: moved }]);
});
