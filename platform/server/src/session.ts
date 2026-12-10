import crypto from 'node:crypto';

export type Session = {
  id: number;
  login: string;
  name: string;
  mentor: boolean;
  /** Unix ms. */
  exp: number;
};

const COOKIE = 'frc190_session';
const MAX_AGE_MS = 14 * 24 * 3600 * 1000;

export const SESSION_COOKIE = COOKIE;

function sign(payload: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(payload).digest('base64url');
}

export function encodeSession(s: Omit<Session, 'exp'>, secret: string, now = Date.now()): string {
  const payload = Buffer.from(JSON.stringify({ ...s, exp: now + MAX_AGE_MS })).toString('base64url');
  return `${payload}.${sign(payload, secret)}`;
}

export function decodeSession(value: string | undefined, secret: string, now = Date.now()): Session | null {
  if (!value) return null;
  const [payload, mac] = value.split('.');
  if (!payload || !mac) return null;
  const expected = sign(payload, secret);
  if (mac.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(mac), Buffer.from(expected))) {
    return null;
  }
  try {
    const s = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as Session;
    return s.exp > now ? s : null;
  } catch {
    return null;
  }
}

export const SESSION_MAX_AGE_SECONDS = MAX_AGE_MS / 1000;

/** When the session's cookie was made (Unix ms). */
export function sessionIssuedAt(s: Session): number {
  return s.exp - MAX_AGE_MS;
}
