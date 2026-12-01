// How every route answers Reddit: JSON that states its length, which Reddit's runtime requires of a reply, and which
// Node's own reply leaves out when it sends the body in chunks.

import type { ServerResponse } from 'node:http';

export function sendJson(response: ServerResponse, status: number, answer: unknown): void {
  const body = JSON.stringify(answer);
  response.writeHead(status, { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) });
  response.end(body);
}
