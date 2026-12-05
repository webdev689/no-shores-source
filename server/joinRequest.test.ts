import assert from 'node:assert/strict';
import { test } from 'node:test';
import { entranceOf, goneRoom, joinedRoom, roomName, sessionHash } from './joinRequest.ts';

const asked = (path: string) => new Request(`https://rooms.example/${path}`);

test('a join names its room by its one spelling, and only a room’s name', () => {
  assert.equal(roomName(asked('room/node-saltgrass-downs')), 'node-saltgrass-downs');
  assert.equal(
    roomName(asked('room/node-underbough--breach-hard--run-k3j4h5g6')),
    'node-underbough--breach-hard--run-k3j4h5g6',
  );
  for (const path of ['room/', 'room/Node-X', 'room/a/b', 'rooms/node-x', `room/${'a'.repeat(65)}`])
    assert.equal(roomName(asked(path)), null, path);
});

test('only a name the rooms open is a room: any other is refused before an object is made for it', () => {
  const rooms = [
    'sea',
    'node-tidewall--elite',
    'isle-7-0123456789abcdef--elite',
    'sea-dungeon-continent-1-crypt-0123abcd',
    'fleet-editor',
    'test-room-launch-1',
    'home-west-1-0123456789abcdef',
    'home-villa-31-0123456789abcdef',
    'cabin-0f8e0c3a1d2b4c5d8e9fa0b1c2d3e4f5',
  ];
  for (const name of rooms) assert.equal(roomName(asked(`room/${name}`)), name, name);
  for (const name of [
    'a1',
    'a99999',
    'sea--normal',
    'sea--abyss',
    'isle-zz',
    'sea-dungeon-x',
    'passage-x',
    'passage-continent-1-w3-z2',
    'node-',
    'fleet',
    'test',
    'home-west-1',
    'home-west-10-0123456789abcdef',
    'cabin-0f8e',
  ])
    assert.equal(roomName(asked(`room/${name}`)), null, name);
});

test('the Worker answers a room asked for without a WebSocket 426, and a name no room has 404', async () => {
  const upgraded = (path: string) =>
    new Request(`https://rooms.example/${path}`, { headers: { Upgrade: 'websocket' } });
  assert.equal(joinedRoom(upgraded('room/sea')), 'sea');
  const plain = joinedRoom(asked('room/sea'));
  assert.ok(plain instanceof Response && plain.status === 426);
  const unknown = joinedRoom(upgraded('room/a1'));
  assert.ok(unknown instanceof Response && unknown.status === 404);
  const health = joinedRoom(asked('health'));
  assert.ok(health instanceof Response && health.status === 200, await (health as Response).text());
});

test('a socket asking for a place an earlier build stood in is told it is gone, and no other is', () => {
  const socket = (name: string) =>
    new Request(`https://rooms.example/room/${name}`, { headers: { Upgrade: 'websocket' } });
  for (const name of [
    'node-saltgrass-downs',
    'node-whitewind-tundra--elite',
    'node-highwater-fells--dungeon-3',
    'node-elder-thicket--abyss--dungeon-2--run-k3j4h5g6',
    'node-saltgrass-downs--breach-hard--run-k3j4h5g6',
    'node-saltgrass-downs--mission-1--run-k3j4h5g6',
    'passage-saltgrass-downs-tidewall',
    'home-west-3',
    'home-east-9',
  ])
    assert.equal(goneRoom(socket(name)), true, name);
  for (const name of [
    'sea',
    'node-underbough',
    'node-underbough--breach-hard--run-k3j4h5g6',
    'node-tidewall--elite',
    'node-saltgrass-downsx',
    `home-west-${'0'.repeat(16)}`,
    'home-west-10',
  ])
    assert.equal(goneRoom(socket(name)), false, name);
  assert.equal(goneRoom(asked('room/node-saltgrass-downs')), false, 'not a socket');
});

test('a join stands at the entrance it asks for, one or two digits, or at none', () => {
  for (const entrance of [2, 10, 12]) assert.equal(entranceOf(asked(`room/x?entrance=${entrance}`)), entrance);
  for (const query of ['', '?entrance=', '?entrance=100', '?entrance=a', '?entrance=-1'])
    assert.equal(entranceOf(asked(`room/x${query}`)), null, query);
});

test('a session is known at sea by its token’s SHA-256 in hex, never the token', async () => {
  assert.equal(await sessionHash('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
});
