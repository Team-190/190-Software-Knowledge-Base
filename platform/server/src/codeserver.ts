import http from 'node:http';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import WebSocket from 'ws';
import { z } from 'zod';
import type { Session as RunnerSession } from './runner.js';
import type { Session as UserSession } from './session.js';

/**
 * The student's VS Code in the browser: /vscode/<project>/ proxies HTTP and websockets to the
 * code-server in their own sandbox, through its unix socket (runner.ts). The /ide page shows it in
 * an iframe. Signing in is the site's session cookie; nobody reaches another student's editor,
 * since the proxy only ever connects to the signed-in student's own sandbox.
 */
export type CodeServerDeps = {
  /** The signed-in student's running sandbox for a project, if the project is open. */
  sessionFor: (user: UserSession, project: string) => RunnerSession | undefined;
  /** Origins that may frame the editor (the site) and open its websockets (the editor's own page, served from here). */
  siteOrigin: string;
  apiOrigin: string;
  /** Counts the editor's websocket as the student being on (People page). */
  attach: (user: UserSession, sock: WebSocket, project: string) => void;
};

const Params = z.object({ course: z.string().regex(/^[a-z0-9-]+$/) });

/** Request headers not passed on to code-server. */
const DROP_REQUEST = new Set(['host', 'cookie', 'origin', 'referer', 'connection', 'upgrade', 'x-forwarded-for', 'x-forwarded-host', 'x-forwarded-proto', 'cf-connecting-ip', 'cf-ray']);

export async function codeServerRoutes(app: FastifyInstance, deps: CodeServerDeps): Promise<void> {
  const prefixOf = (course: string) => `/vscode/${course}`;

  const page = (reply: FastifyReply, status: number, text: string) =>
    reply
      .code(status)
      .type('text/html; charset=utf-8')
      .header('content-security-policy', frameAncestors(deps))
      .send(
        `<!doctype html><meta charset="utf-8"><body style="font:14px system-ui,sans-serif;background:#1f1f1f;color:#ccc;display:grid;place-items:center;height:100vh;margin:0"><p style="max-width:32em;text-align:center">${text}</p>`,
      );

  /** The student's sandbox for this request, or an explanation page. */
  const target = (req: FastifyRequest, reply: FastifyReply): { s: RunnerSession; upstreamPath: string } | undefined => {
    const { course } = Params.parse(req.params);
    if (!req.user) {
      page(reply, 401, 'You are signed out. Reload the page to sign in again.');
      return undefined;
    }
    const s = deps.sessionFor(req.user, course);
    if (!s) {
      page(reply, 409, 'This project isn\'t open on the training server right now (it was closed after a while without use, or the server restarted). Reload the page to open it again.');
      return undefined;
    }
    if (!s.editorAvailable) {
      page(reply, 503, 'VS Code isn\'t set up on this development server (set LOCAL_CODE_SERVER).');
      return undefined;
    }
    s.touch();
    const upstreamPath = req.url.slice(prefixOf(course).length) || '/';
    return { s, upstreamPath };
  };

  await app.register(async (instance) => {
    // Pass request bodies through as streams, whatever their type.
    instance.removeAllContentTypeParsers();
    instance.addContentTypeParser('*', (_req, _payload, done) => done(null, undefined));

    instance.get('/vscode/:course', { logLevel: 'warn' }, async (req, reply) => {
      const { course } = Params.parse(req.params);
      const q = req.url.indexOf('?');
      return reply.redirect(`${prefixOf(course)}/${q >= 0 ? req.url.slice(q) : ''}`);
    });

    const httpHandler = async (req: FastifyRequest, reply: FastifyReply) => {
      const t = target(req, reply);
      if (!t) return reply;
      const { course } = Params.parse(req.params);
      const headers: http.OutgoingHttpHeaders = { host: 'localhost' };
      for (const [k, v] of Object.entries(req.headers)) if (!DROP_REQUEST.has(k)) headers[k] = v;
      reply.hijack();
      const upstream = http.request({ socketPath: t.s.editorSocket, path: t.upstreamPath, method: req.method, headers }, (res) => {
        const out: http.OutgoingHttpHeaders = {};
        for (const [k, v] of Object.entries(res.headers)) {
          if (v === undefined || k === 'x-frame-options' || k === 'connection' || k === 'keep-alive') continue;
          out[k] = v;
        }
        out['content-security-policy'] = [res.headers['content-security-policy'], frameAncestors(deps)].filter(Boolean).join('; ');
        if (typeof out.location === 'string' && out.location.startsWith('/')) out.location = prefixOf(course) + out.location;
        if (out['set-cookie']) out['set-cookie'] = ([] as string[]).concat(out['set-cookie']).map((c) => c.replace(/;\s*Path=\/(?=;|$)/i, `; Path=${prefixOf(course)}/`));
        reply.raw.writeHead(res.statusCode ?? 502, out);
        res.pipe(reply.raw);
      });
      upstream.on('error', () => {
        if (!reply.raw.headersSent) reply.raw.writeHead(502, { 'content-type': 'text/plain' });
        reply.raw.end('VS Code in your sandbox is not answering. Reload the page.');
      });
      req.raw.pipe(upstream);
      return reply;
    };

    /** The editor's websockets (its connection to the server, the terminal, ...): one upstream socket each. */
    const wsHandler = (client: WebSocket, req: FastifyRequest) => {
      const origin = req.headers.origin;
      if (origin !== undefined && origin !== deps.apiOrigin) return client.close(4403, 'origin not allowed');
      const { course } = Params.parse(req.params);
      if (!req.user) return client.close(4401, 'not signed in');
      const s = deps.sessionFor(req.user, course);
      if (!s || !s.editorAvailable) return client.close(4409, 'project not open');
      s.touch();
      s.attach(client);
      deps.attach(req.user, client, course);
      const upstreamPath = req.url.slice(prefixOf(course).length) || '/';
      // code-server checks that Origin matches Host on websockets: give it a matching pair.
      const upstream = new WebSocket(`ws+unix:${s.editorSocket}:${upstreamPath}`, client.protocol ? [client.protocol] : [], {
        headers: { host: 'localhost', origin: 'http://localhost' },
        perMessageDeflate: false,
      });
      const pending: { data: WebSocket.RawData; binary: boolean }[] = [];
      client.on('message', (data, isBinary) => {
        s.touch();
        if (upstream.readyState === WebSocket.OPEN) upstream.send(data, { binary: isBinary });
        else pending.push({ data, binary: isBinary });
      });
      upstream.on('open', () => pending.splice(0).forEach((m) => upstream.send(m.data, { binary: m.binary })));
      upstream.on('message', (data, isBinary) => client.readyState === WebSocket.OPEN && client.send(data, { binary: isBinary }));
      upstream.on('close', (code, reason) => client.close(closable(code), reason));
      upstream.on('error', () => client.close(1011, 'upstream error'));
      client.on('close', () => upstream.close());
      client.on('error', () => upstream.close());
    };

    instance.route({ method: 'GET', url: '/vscode/:course/*', logLevel: 'warn', handler: httpHandler, wsHandler });
    instance.route({ method: ['POST', 'PUT', 'DELETE', 'PATCH'], url: '/vscode/:course/*', logLevel: 'warn', handler: httpHandler });
  });
}

/** Only the site (and the editor's own nested frames: webviews) may frame the editor. */
function frameAncestors(deps: CodeServerDeps): string {
  return `frame-ancestors 'self' ${deps.siteOrigin}`;
}

/** Close codes a server may send on (1005/1006/1015 are reserved for "no code"). */
function closable(code: number): number {
  return code === 1000 || (code >= 3000 && code <= 4999) || (code >= 1001 && code <= 1014 && code !== 1004 && code !== 1005 && code !== 1006) ? code : 1000;
}
