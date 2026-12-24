import fs from 'node:fs/promises';
import net from 'node:net';

/**
 * The server's side of the IDE's VS Code extension (platform/vscode-extension): a unix socket in the
 * student's own run directory, mounted into their sandbox only, so no token is needed and no other
 * sandbox can reach it. One JSON message per line.
 *
 * Extension → server: requests `{ id, type, ...args }`, answered `{ id, ok, result | error }`.
 * Server → extension: events without an id (`hello` on connect, build/sim `output` and `status`,
 * `diagnostics`, `openFile`, `toolchainUpdate`, `conflict`, `git`, `tour`).
 */
export type ControlRequest = { id: number; type: string; [k: string]: unknown };
export type ControlHandler = (req: ControlRequest) => Promise<unknown>;

export class ControlServer {
  private server?: net.Server;
  private readonly clients = new Set<net.Socket>();
  /** An `openFile` that should also reach the next editor window to connect (a lesson link, before VS Code loaded). */
  private pending?: { msg: object; until: number };

  constructor(
    readonly socketPath: string,
    private readonly handle: ControlHandler,
    /** Sent to every client as it connects. */
    private readonly hello: () => Promise<object>,
  ) {}

  async listen(): Promise<void> {
    if (this.server) return;
    await fs.rm(this.socketPath, { force: true });
    const server = net.createServer((sock) => this.accept(sock));
    await new Promise<void>((resolve, reject) => {
      server.once('error', reject);
      server.listen(this.socketPath, () => resolve());
    });
    // The sandbox runs as the same uid as this server (platform/README.md): owner-only is enough.
    await fs.chmod(this.socketPath, 0o600).catch(() => undefined);
    this.server = server;
  }

  get connected(): number {
    return this.clients.size;
  }

  private accept(sock: net.Socket): void {
    this.clients.add(sock);
    sock.setEncoding('utf8');
    let buf = '';
    sock.on('data', (chunk: string) => {
      buf += chunk;
      if (buf.length > 1024 * 1024) return sock.destroy(); // nothing legitimate is this big
      let nl: number;
      while ((nl = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, nl);
        buf = buf.slice(nl + 1);
        if (line.trim()) void this.onLine(sock, line);
      }
    });
    sock.on('error', () => sock.destroy());
    sock.on('close', () => this.clients.delete(sock));
    void this.hello()
      .then((h) => {
        this.write(sock, { type: 'hello', ...h });
        if (this.pending && Date.now() < this.pending.until) this.write(sock, this.pending.msg);
      })
      .catch(() => undefined);
  }

  private async onLine(sock: net.Socket, line: string): Promise<void> {
    let req: ControlRequest;
    try {
      req = JSON.parse(line) as ControlRequest;
    } catch {
      return;
    }
    if (typeof req?.id !== 'number' || typeof req.type !== 'string') return;
    try {
      const result = await this.handle(req);
      this.write(sock, { id: req.id, ok: true, result: result ?? null });
    } catch (err) {
      this.write(sock, { id: req.id, ok: false, error: String((err as Error)?.message ?? err).slice(0, 500) });
    }
  }

  private write(sock: net.Socket, msg: object): void {
    if (!sock.destroyed) sock.write(JSON.stringify(msg) + '\n');
  }

  /** Sends an event to every connected editor window. */
  send(msg: object): void {
    for (const s of this.clients) this.write(s, msg);
  }

  /**
   * Opens a file in VS Code now, and in the next window to connect within a minute. `find`: jump to
   * the first line containing this text (a lesson's `TODO(<id>)`), if it's still there.
   */
  openFile(path: string, line?: number, find?: string): void {
    const msg = { type: 'openFile', path, line, find };
    this.pending = { msg, until: Date.now() + 60_000 };
    this.send(msg);
  }

  async close(): Promise<void> {
    for (const s of this.clients) s.destroy();
    this.clients.clear();
    const server = this.server;
    this.server = undefined;
    if (server) await new Promise<void>((resolve) => server.close(() => resolve()));
    await fs.rm(this.socketPath, { force: true }).catch(() => undefined);
  }
}
