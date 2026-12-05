import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';

/**
 * What the setup page saves, in STATE_DIR (Linux: /var/lib/frc190-training, Windows:
 * C:\ProgramData\FRC190Training\state). Only the server (and admins) can read that folder.
 *
 *   settings.json   GitHub App credentials and the session secret
 *   tunnel/token    the Cloudflare Tunnel token (the tunnel container mounts only tunnel/)
 *   setup-code      the code that unlocks /setup (the FRC 190 Training Server app opens the link)
 */
const GitHubAppSettings = z.object({
  appId: z.string(),
  slug: z.string(),
  clientId: z.string(),
  clientSecret: z.string(),
  webhookSecret: z.string(),
  privateKey: z.string(),
});
export type GitHubAppSettings = z.infer<typeof GitHubAppSettings>;

const Settings = z.object({
  sessionSecret: z.string().min(32).optional(),
  github: GitHubAppSettings.optional(),
});
export type Settings = z.infer<typeof Settings>;

export class SettingsStore {
  constructor(readonly dir: string) {}

  private file(name: string) {
    return path.join(this.dir, name);
  }

  private writePrivate(rel: string, content: string): void {
    const f = this.file(rel);
    fs.mkdirSync(path.dirname(f), { recursive: true, mode: 0o700 });
    // Write then rename, so a crash never leaves half a file behind.
    const tmp = `${f}.tmp-${process.pid}`;
    fs.writeFileSync(tmp, content, { mode: 0o600 });
    fs.renameSync(tmp, f);
  }

  read(): Settings {
    try {
      return Settings.parse(JSON.parse(fs.readFileSync(this.file('settings.json'), 'utf8')));
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === 'ENOENT') return {};
      throw err;
    }
  }

  update(change: Partial<Settings>): Settings {
    const next = { ...this.read(), ...change };
    this.writePrivate('settings.json', JSON.stringify(next, null, 2) + '\n');
    return next;
  }

  /** The session secret: from settings, made up (and saved) the first time. */
  sessionSecret(): string {
    const s = this.read().sessionSecret;
    if (s) return s;
    return this.update({ sessionSecret: crypto.randomBytes(32).toString('hex') }).sessionSecret!;
  }

  /** The code that unlocks the setup page: made up the first time, then kept. */
  setupCode(): string {
    try {
      const c = fs.readFileSync(this.file('setup-code'), 'utf8').trim();
      if (c) return c;
    } catch {
      // made below
    }
    const code = crypto.randomBytes(12).toString('base64url');
    this.writePrivate('setup-code', code + '\n');
    return code;
  }

  tunnelToken(): string | undefined {
    try {
      return fs.readFileSync(this.file('tunnel/token'), 'utf8').trim() || undefined;
    } catch {
      return undefined;
    }
  }

  saveTunnelToken(token: string): void {
    // cloudflared (the tunnel container) runs as the same uid as the server, so 0600 is enough.
    this.writePrivate('tunnel/token', token + '\n');
  }
}

/**
 * Cloudflare tunnel tokens are base64 JSON: {"a": account tag, "t": tunnel id, "s": secret}.
 * Returns the tunnel id, or undefined when the text isn't a token (e.g. the whole install command
 * was pasted: the caller strips that first).
 */
export function parseTunnelToken(raw: string): { token: string; tunnelId: string } | undefined {
  // Accept a pasted `cloudflared service install <token>` command too.
  const token = raw.trim().split(/\s+/).pop() ?? '';
  try {
    const j = JSON.parse(Buffer.from(token, 'base64').toString('utf8')) as Record<string, unknown>;
    if (typeof j.a === 'string' && typeof j.t === 'string' && typeof j.s === 'string') return { token, tunnelId: j.t };
  } catch {
    // not a token
  }
  return undefined;
}

// ---- export / import: move a finished setup to another machine (e.g. the pit computer) ------

const Bundle = z.object({
  format: z.literal('frc190-training-config'),
  version: z.literal(1),
  salt: z.string(),
  iv: z.string(),
  tag: z.string(),
  data: z.string(),
});

const BundleContent = z.object({ settings: Settings, tunnelToken: z.string().optional() });
export type BundleContent = z.infer<typeof BundleContent>;

function key(passphrase: string, salt: Buffer): Buffer {
  return crypto.scryptSync(passphrase, salt, 32, { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
}

/** Encrypts the setup with a passphrase (scrypt + AES-256-GCM). */
export function exportBundle(content: BundleContent, passphrase: string): string {
  const salt = crypto.randomBytes(16);
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', key(passphrase, salt), iv);
  const data = Buffer.concat([c.update(JSON.stringify(content), 'utf8'), c.final()]);
  return JSON.stringify({
    format: 'frc190-training-config',
    version: 1,
    salt: salt.toString('base64'),
    iv: iv.toString('base64'),
    tag: c.getAuthTag().toString('base64'),
    data: data.toString('base64'),
  });
}

export class BundleError extends Error {}

export function importBundle(text: string, passphrase: string): BundleContent {
  let b: z.infer<typeof Bundle>;
  try {
    b = Bundle.parse(JSON.parse(text));
  } catch {
    throw new BundleError('That file is not an exported training server config.');
  }
  const d = crypto.createDecipheriv('aes-256-gcm', key(passphrase, Buffer.from(b.salt, 'base64')), Buffer.from(b.iv, 'base64'));
  d.setAuthTag(Buffer.from(b.tag, 'base64'));
  let plain: string;
  try {
    plain = Buffer.concat([d.update(Buffer.from(b.data, 'base64')), d.final()]).toString('utf8');
  } catch {
    throw new BundleError('Wrong passphrase.');
  }
  return BundleContent.parse(JSON.parse(plain));
}
