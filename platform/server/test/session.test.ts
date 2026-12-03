import { describe, expect, it } from 'vitest';
import { decodeSession, encodeSession } from '../src/session.js';

const secret = 'x'.repeat(32);
const user = { id: 1, login: 'alice', name: 'Alice', mentor: false };

describe('session cookie', () => {
  it('round-trips', () => {
    expect(decodeSession(encodeSession(user, secret), secret)).toMatchObject(user);
  });
  it('rejects tampering', () => {
    const [payload, mac] = encodeSession(user, secret).split('.');
    const forged = Buffer.from(JSON.stringify({ ...user, mentor: true, exp: Date.now() + 1e9 })).toString('base64url');
    expect(decodeSession(`${forged}.${mac}`, secret)).toBeNull();
    expect(decodeSession(`${payload}.${mac}x`, secret)).toBeNull();
    expect(decodeSession(encodeSession(user, 'y'.repeat(32)), secret)).toBeNull();
  });
  it('expires', () => {
    const v = encodeSession(user, secret, 0);
    expect(decodeSession(v, secret, Date.now())).toBeNull();
  });
});
