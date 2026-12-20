import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import websocket from '@fastify/websocket';
import Fastify, { type FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import WebSocket, { WebSocketServer } from 'ws';
import { codeServerRoutes } from '../src/codeserver.js';
import { ControlServer } from '../src/control.js';
import type { Session as RunnerSession } from '../src/runner.js';
import type { Session } from '../src/session.js';

declare module 'fastify' {
  interface FastifyRequest {
    user: Session | null;
  }
}

let tmp: string;
beforeEach(() => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cs-test-'));
});
afterEach(() => fs.rmSync(tmp, { recursive: true, force: true }));

/** A stand-in for code-server: echoes what it was asked, and echoes websocket messages. */
async function fakeCodeServer(socket: string): Promise<http.Server> {
  const server = http.createServer((req, res) => {
    if (req.url === '/redir') {
      res.writeHead(302, { location: '/?folder=/workspace', 'set-cookie': 'key=1; Path=/; HttpOnly' });
      return res.end();
    }
    let body = '';
    req.on('data', (d) => (body += d));
    req.on('end', () => {
      res.writeHead(200, { 'content-type': 'application/json', 'x-frame-options': 'DENY' });
      res.end(JSON.stringify({ url: req.url, method: req.method, host: req.headers.host, cookie: req.headers.cookie ?? null, body }));
    });
  });
  const wss = new WebSocketServer({ server });
  wss.on('connection', (ws, req) => {
    ws.send(`hello ${req.url} origin=${req.headers.origin}`);
    ws.on('message', (data, isBinary) => ws.send(data, { binary: isBinary }));
  });
  await new Promise<void>((r) => server.listen(socket, r));
  return server;
}

const API = 'http://localhost:8787';

async function app(socket: string): Promise<FastifyInstance> {
  const a = Fastify();
  a.decorateRequest('user', null);
  a.addHook('onRequest', async (req) => {
    const login = req.headers['x-test-user'] ?? new URL(req.url, API).searchParams.get('user');
    req.user = typeof login === 'string' ? { id: 1, login, name: login, mentor: false, exp: Number.MAX_SAFE_INTEGER } : null;
  });
  await a.register(websocket);
  const session = { editorSocket: socket, editorAvailable: true, touch() {}, attach() {} } as unknown as RunnerSession;
  await codeServerRoutes(a, {
    sessionFor: (user, project) => (user.login === 'alice' && project === 'xrp' ? session : undefined),
    siteOrigin: 'http://localhost:3000',
    apiOrigin: API,
    attach: () => undefined,
  });
  return a;
}

describe('VS Code proxy', () => {
  it('proxies only the signed-in student\'s own open project', async () => {
    const sock = path.join(tmp, 'code.sock');
    const upstream = await fakeCodeServer(sock);
    const a = await app(sock);
    expect((await a.inject({ url: '/vscode/xrp/' })).statusCode).toBe(401);
    expect((await a.inject({ url: '/vscode/xrp/', headers: { 'x-test-user': 'bob' } })).statusCode).toBe(409);
    expect((await a.inject({ url: '/vscode/horse/', headers: { 'x-test-user': 'alice' } })).statusCode).toBe(409);

    const res = await a.inject({ url: '/vscode/xrp/static/a.js?x=1', headers: { 'x-test-user': 'alice', cookie: 'frc190_session=secret' } });
    expect(res.statusCode).toBe(200);
    // The prefix is stripped, the site's cookie isn't passed on, and only the site may frame it.
    expect(res.json()).toMatchObject({ url: '/static/a.js?x=1', host: 'localhost', cookie: null });
    expect(res.headers['content-security-policy']).toBe("frame-ancestors 'self' http://localhost:3000");
    expect(res.headers['x-frame-options']).toBeUndefined();

    const post = await a.inject({ method: 'POST', url: '/vscode/xrp/mint', headers: { 'x-test-user': 'alice', 'content-type': 'application/json' }, payload: '{"a":1}' });
    expect(post.json()).toMatchObject({ method: 'POST', body: '{"a":1}' });

    const redir = await a.inject({ url: '/vscode/xrp/redir', headers: { 'x-test-user': 'alice' } });
    expect(redir.headers.location).toBe('/vscode/xrp/?folder=/workspace');
    expect(redir.headers['set-cookie']).toEqual(['key=1; Path=/vscode/xrp/; HttpOnly']);

    expect((await a.inject({ url: '/vscode/xrp?folder=/workspace', headers: { 'x-test-user': 'alice' } })).headers.location).toBe('/vscode/xrp/?folder=/workspace');
    await a.close();
    upstream.close();
  });

  it('bridges websockets, and refuses other origins', async () => {
    const sock = path.join(tmp, 'code.sock');
    const upstream = await fakeCodeServer(sock);
    const a = await app(sock);
    await a.listen({ port: 0, host: '127.0.0.1' });
    const port = (a.server.address() as net.AddressInfo).port;
    const url = `ws://127.0.0.1:${port}/vscode/xrp/?reconnectionToken=abc&user=alice`;

    const ws = new WebSocket(url, { origin: API });
    const got: string[] = [];
    await new Promise<void>((resolve, reject) => {
      ws.on('message', (d) => {
        got.push(String(d));
        if (got.length === 1) ws.send('ping');
        else resolve();
      });
      ws.on('error', reject);
    });
    // code-server sees a matching Origin/Host pair and the query string, minus the prefix.
    expect(got[0]).toBe('hello /?reconnectionToken=abc&user=alice origin=http://localhost');
    expect(got[1]).toBe('ping');
    ws.close();

    const evil = new WebSocket(url, { origin: 'https://evil.example' });
    const code = await new Promise<number>((resolve) => evil.on('close', (c) => resolve(c)));
    expect(code).toBe(4403);
    await a.close();
    upstream.close();
  });
});

describe('control socket (the IDE extension)', () => {
  function client(socket: string) {
    const c = net.connect(socket);
    c.setEncoding('utf8');
    const lines: object[] = [];
    let buf = '';
    const waiters: (() => void)[] = [];
    c.on('data', (d: string) => {
      buf += d;
      let nl: number;
      while ((nl = buf.indexOf('\n')) >= 0) {
        lines.push(JSON.parse(buf.slice(0, nl)));
        buf = buf.slice(nl + 1);
        waiters.splice(0).forEach((w) => w());
      }
    });
    const next = async (n: number) => {
      while (lines.length < n) await new Promise<void>((r) => waiters.push(r));
      return lines;
    };
    return { c, lines, next, send: (o: object) => c.write(JSON.stringify(o) + '\n') };
  }

  it('says hello, answers requests, and delivers a lesson link\'s file to a late window', async () => {
    const socket = path.join(tmp, 'control.sock');
    const server = new ControlServer(
      socket,
      async (req) => {
        if (req.type === 'boom') throw new Error('nope');
        return { echoed: req.type };
      },
      async () => ({ project: { id: 'xrp' } }),
    );
    await server.listen();
    expect(fs.statSync(socket).mode & 0o777).toBe(0o600);

    const a = client(socket);
    expect((await a.next(1))[0]).toEqual({ type: 'hello', project: { id: 'xrp' } });
    a.send({ id: 1, type: 'build' });
    a.send({ id: 2, type: 'boom' });
    const [, r1, r2] = await a.next(3);
    expect(r1).toEqual({ id: 1, ok: true, result: { echoed: 'build' } });
    expect(r2).toEqual({ id: 2, ok: false, error: 'nope' });

    server.openFile('src/Robot.java', 12);
    expect((await a.next(4))[3]).toEqual({ type: 'openFile', path: 'src/Robot.java', line: 12 });
    // VS Code reloaded: the new window still gets the file.
    const b = client(socket);
    const got = await b.next(2);
    expect(got[1]).toEqual({ type: 'openFile', path: 'src/Robot.java', line: 12 });

    a.c.destroy();
    b.c.destroy();
    await server.close();
    expect(fs.existsSync(socket)).toBe(false);
  });
});
