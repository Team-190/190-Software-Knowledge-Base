import { describe, expect, it } from 'vitest';
import { LspFramer, frame, serverSettings } from '../src/lsp.js';

describe('LspFramer', () => {
  it('splits messages, including ones cut mid-stream and multi-byte text', () => {
    const a = JSON.stringify({ jsonrpc: '2.0', id: 1, result: 'π → ✓' });
    const b = JSON.stringify({ jsonrpc: '2.0', method: 'x' });
    const all = Buffer.concat([frame(a), frame(b)]);
    const f = new LspFramer();
    const out: string[] = [];
    // Feed one byte at a time: a UTF-8 character split across chunks must still decode.
    for (let i = 0; i < all.length; i++) out.push(...f.push(all.subarray(i, i + 1)));
    expect(out).toEqual([a, b]);
  });

  it('uses byte lengths in the header', () => {
    expect(frame('"é"').toString('ascii', 0, 20)).toMatch(/^Content-Length: 4\r\n/);
  });

  it('skips non-LSP noise and resyncs', () => {
    const f = new LspFramer();
    const msg = '{"id":2}';
    expect(f.push(Buffer.concat([Buffer.from('garbage\r\n\r\n'), frame(msg)]))).toEqual([msg]);
  });
});

describe('serverSettings', () => {
  it('forces an offline Gradle import and passes the JDK for old toolchains', () => {
    const s = serverSettings({ serverRoot: '/workspace', runtimes: [], gradleJavaHome: '/opt/jdk17' });
    expect(s.java.import.gradle.offline.enabled).toBe(true);
    expect(s.java.import.gradle).toMatchObject({ java: { home: '/opt/jdk17' } });
  });
});
