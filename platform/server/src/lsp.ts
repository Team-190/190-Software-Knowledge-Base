import type { ChildProcess } from 'node:child_process';
import WebSocket from 'ws';

/**
 * Splits LSP's stdio stream ("Content-Length: N\r\n\r\n" + N bytes of JSON) into messages.
 * Lengths are in bytes, so this works on Buffers, never strings.
 */
export class LspFramer {
  private buf = Buffer.alloc(0);

  push(chunk: Buffer): string[] {
    this.buf = Buffer.concat([this.buf, chunk]);
    const out: string[] = [];
    for (;;) {
      const headerEnd = this.buf.indexOf('\r\n\r\n');
      if (headerEnd < 0) break;
      const header = this.buf.subarray(0, headerEnd).toString('ascii');
      const m = /Content-Length:\s*(\d+)/i.exec(header);
      if (!m) {
        // Not LSP (e.g. a stray log line): drop up to the separator and resync.
        this.buf = this.buf.subarray(headerEnd + 4);
        continue;
      }
      const len = Number(m[1]);
      const start = headerEnd + 4;
      if (this.buf.length < start + len) break;
      out.push(this.buf.subarray(start, start + len).toString('utf8'));
      this.buf = this.buf.subarray(start + len);
    }
    return out;
  }
}

export function frame(json: string): Buffer {
  const body = Buffer.from(json, 'utf8');
  return Buffer.concat([Buffer.from(`Content-Length: ${body.length}\r\n\r\n`, 'ascii'), body]);
}

/** The root the browser always uses: the container mount, whatever the server's own layout. */
export const CLIENT_ROOT = 'file:///workspace';

export type LspBridgeOptions = {
  /** Root directory JDT LS sees (the container's /workspace, or the host dir in local mode). */
  serverRoot: string;
  runtimes: { name: string; path: string; default?: boolean }[];
  /** JAVA_HOME for the Gradle import (team repos on WPILib 2025/2026 need JDK 17). */
  gradleJavaHome?: string;
  /** Extra Gradle arguments for the import (local dev: the local-maven init script). */
  gradleArguments?: string;
  onActivity?: () => void;
};

/**
 * Settings the server decides, whatever the browser asks for: the sandbox is offline, so Gradle
 * must never try the network, and paths are the server's to know.
 */
export function serverSettings(o: LspBridgeOptions) {
  return {
    java: {
      import: {
        gradle: {
          enabled: true,
          offline: { enabled: true },
          wrapper: { enabled: true },
          ...(o.gradleJavaHome ? { java: { home: o.gradleJavaHome } } : {}),
          ...(o.gradleArguments ? { arguments: o.gradleArguments } : {}),
        },
        maven: { enabled: false },
        exclusions: ['**/node_modules/**', '**/.metadata/**', '**/archetype-resources/**', '**/META-INF/maven/**', '**/build/**'],
      },
      configuration: { runtimes: o.runtimes, updateBuildConfiguration: 'automatic' },
      autobuild: { enabled: true },
      maven: { downloadSources: false },
      eclipse: { downloadSources: false },
      signatureHelp: { enabled: true, description: { enabled: true } },
      completion: { importOrder: ['java', 'javax', 'org', 'com', ''], guessMethodArguments: 'insertBestGuessedArguments' },
      format: { enabled: true },
      // VS Code's default: an edit re-checks only its own file, not every open one.
      edit: { validateAllOpenBuffersOnChanges: false },
      saveActions: { organizeImports: false },
      inlayHints: { parameterNames: { enabled: 'none' } },
      telemetry: { enabled: false },
      errors: { incompleteClasspath: { severity: 'ignore' } },
      // No m2e/Buildship update sites to reach from the sandbox.
      jdt: { ls: { androidSupport: { enabled: false }, lombokSupport: { enabled: true } } },
    },
  };
}

/** Rewrites file URIs between the browser's root and the server's. */
function rewriter(from: string, to: string): (s: string) => string {
  if (from === to) return (s) => s;
  return (s) => s.split(from).join(to);
}

/**
 * Connects one browser websocket (one JSON-RPC message per text frame) to one JDT LS process
 * (Content-Length framed stdio). The browser's `initialize` is adjusted: the root is always the
 * student's workspace, and the server's settings win.
 */
export function bridgeLsp(client: WebSocket, proc: ChildProcess, o: LspBridgeOptions): void {
  const serverRootUri = `file://${o.serverRoot}`;
  const toServer = rewriter(CLIENT_ROOT, serverRootUri);
  const toClient = rewriter(serverRootUri, CLIENT_ROOT);
  const settings = serverSettings(o);
  const framer = new LspFramer();

  proc.stdout!.on('data', (chunk: Buffer) => {
    o.onActivity?.();
    for (const msg of framer.push(chunk)) {
      if (client.readyState === WebSocket.OPEN) client.send(toClient(msg));
    }
  });
  // JDT LS logs to stderr; nothing there is for students.
  proc.stderr?.on('data', () => undefined);

  client.on('message', (data, isBinary) => {
    if (isBinary) return;
    o.onActivity?.();
    let text = toServer(data.toString());
    try {
      const msg = JSON.parse(text) as { method?: string; params?: Record<string, unknown> };
      if (msg.method === 'initialize' && msg.params) {
        msg.params.rootUri = serverRootUri;
        msg.params.rootPath = o.serverRoot;
        msg.params.workspaceFolders = [{ uri: serverRootUri, name: 'workspace' }];
        msg.params.processId = null;
        const init = (msg.params.initializationOptions ?? {}) as Record<string, unknown>;
        msg.params.initializationOptions = { ...init, settings, extendedClientCapabilities: { classFileContentsSupport: true, ...((init.extendedClientCapabilities as object) ?? {}) } };
        text = JSON.stringify(msg);
      } else if (msg.method === 'workspace/didChangeConfiguration') {
        text = JSON.stringify({ ...msg, params: { settings } });
      }
    } catch {
      return; // not JSON: drop
    }
    if (proc.stdin?.writable) proc.stdin.write(frame(text));
  });

  const end = () => {
    if (client.readyState === WebSocket.OPEN) client.close(1011, 'language server stopped');
  };
  proc.on('close', end);
  proc.on('error', end);
}
