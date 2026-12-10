import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { githubConfigured, loadConfig } from '../src/config.js';
import { buildSetupServer } from '../src/server.js';
import { SettingsStore, exportBundle, importBundle, parseTunnelToken } from '../src/settings.js';
import { APP_PERMISSIONS, appManifest } from '../src/setup.js';

const token = Buffer.from(JSON.stringify({ a: 'acct', t: '5c79cc9b-tunnel', s: 'secret' })).toString('base64');

let tmp: string;
let store: SettingsStore;
let reloads: number;
let app: Awaited<ReturnType<typeof buildSetupServer>>;

beforeEach(async () => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'frc190-setup-'));
  store = new SettingsStore(tmp);
  reloads = 0;
  const config = loadConfig({ SESSION_SECRET: 's'.repeat(32), API_ORIGIN: 'http://127.0.0.1:1' }, {});
  app = await buildSetupServer({ config, store, reload: () => reloads++, instance: 'abc' });
});

afterEach(async () => {
  await app.close();
  fs.rmSync(tmp, { recursive: true, force: true });
});

async function signIn() {
  const res = await app.inject({ url: `/setup?code=${store.setupCode()}`, headers: { host: 'localhost:8787' } });
  expect(res.statusCode).toBe(302);
  const c = res.cookies.find((x) => x.name === 'frc190_setup')!;
  expect(c.httpOnly).toBe(true);
  expect(c.sameSite).toBe('Lax');
  return { frc190_setup: c.value };
}

describe('setup page', () => {
  it('needs the setup code', async () => {
    expect((await app.inject({ url: '/setup' })).statusCode).toBe(403);
    expect((await app.inject({ url: '/setup?code=wrong' })).statusCode).toBe(403);
    const cookies = await signIn();
    const page = await app.inject({ url: '/setup', cookies });
    expect(page.statusCode).toBe(200);
    expect(page.body).toContain('Create the GitHub App');
  });

  it("goes straight on to GitHub from the app's Connect GitHub button", async () => {
    const res = await app.inject({ url: `/setup?code=${store.setupCode()}&next=github`, headers: { host: 'localhost:8787' } });
    expect(res.statusCode).toBe(302);
    expect(res.headers.location).toBe('/setup/github/start');
    expect((await app.inject({ url: `/setup?code=${store.setupCode()}&next=https://evil.example` })).statusCode).not.toBe(302);
  });

  it('is invisible through the Cloudflare tunnel', async () => {
    const cookies = await signIn();
    expect((await app.inject({ url: '/setup', cookies, headers: { 'cf-ray': '1' } })).statusCode).toBe(404);
    expect((await app.inject({ url: `/setup?code=${store.setupCode()}`, headers: { 'cf-ray': '1' } })).statusCode).toBe(404);
  });

  it('answers 503 for everything else until GitHub is set up', async () => {
    expect((await app.inject({ url: '/api/me' })).statusCode).toBe(503);
    expect((await app.inject({ url: '/healthz' })).json()).toMatchObject({ ok: true, setup: 'needed', instance: 'abc', version: 'dev' });
  });

  it('saves a tunnel token, and only from this page', async () => {
    const cookies = await signIn();
    const post = (body: object, origin = 'http://localhost:8787') =>
      app.inject({ method: 'POST', url: '/setup/tunnel', cookies, headers: { host: 'localhost:8787', origin }, payload: body });
    expect((await post({ token }, 'https://evil.example')).statusCode).toBe(403);
    expect((await post({ token: 'not a token' })).statusCode).toBe(400);
    const ok = await post({ token: `cloudflared.exe service install ${token}` });
    expect(ok.json()).toMatchObject({ ok: true, tunnelId: '5c79cc9b-tunnel' });
    expect(store.tunnelToken()).toBe(token);
    expect(fs.statSync(path.join(tmp, 'tunnel/token')).mode & 0o777).toBe(0o600);
  });

  it('sends the GitHub App manifest to the org', async () => {
    const cookies = await signIn();
    const res = await app.inject({ url: '/setup/github/start?name=FRC+190+Training', cookies, headers: { host: 'localhost:8787' } });
    expect(res.body).toContain('https://github.com/organizations/Team-190/settings/apps/new?state=');
    expect(res.cookies.some((c) => c.name === 'frc190_setup_state')).toBe(true);
  });

  it('refuses a GitHub callback without the matching state', async () => {
    const cookies = await signIn();
    const res = await app.inject({ url: '/setup/github/callback?code=abc&state=forged', cookies });
    expect(res.statusCode).toBe(400);
    expect(store.read().github).toBeUndefined();
  });

  it('runs the load test only for this page', async () => {
    expect((await app.inject({ url: '/setup/load-test' })).statusCode).toBe(403);
    const cookies = await signIn();
    expect((await app.inject({ url: '/setup/load-test', cookies })).json()).toEqual({ running: false, output: '' });
    const post = (origin: string, payload: object) =>
      app.inject({ method: 'POST', url: '/setup/load-test', cookies, headers: { host: 'localhost:8787', origin }, payload });
    expect((await post('https://evil.example', { students: 2, minutes: 1, builds: '2' })).statusCode).toBe(403);
    expect((await post('http://localhost:8787', { students: 2, minutes: 1, builds: '2; rm -rf /' })).statusCode).toBe(400);
    expect((await post('http://localhost:8787', { students: 0, minutes: 1, builds: '2' })).statusCode).toBe(400);
  });

  it('imports an exported setup and restarts', async () => {
    const cookies = await signIn();
    const github = { appId: '1', slug: 'frc-190-training', clientId: 'Iv1', clientSecret: 'cs', webhookSecret: 'wh', privateKey: '-----BEGIN' };
    const file = exportBundle({ settings: { github, sessionSecret: 'x'.repeat(64) }, tunnelToken: token }, 'correct horse');
    const post = (passphrase: string) =>
      app.inject({ method: 'POST', url: '/setup/import', cookies, headers: { host: 'localhost:8787', origin: 'http://localhost:8787' }, payload: { file, passphrase } });
    expect((await post('wrong pass')).json()).toEqual({ error: 'Wrong passphrase.' });
    expect((await post('correct horse')).statusCode).toBe(200);
    await new Promise((r) => setImmediate(r));
    expect(reloads).toBe(1);
    expect(store.read().github).toEqual(github);
    expect(store.tunnelToken()).toBe(token);
  });
});

describe('settings', () => {
  it('keeps the setup code and session secret once made', () => {
    expect(store.setupCode()).toBe(store.setupCode());
    expect(store.sessionSecret()).toHaveLength(64);
    expect(store.sessionSecret()).toBe(store.sessionSecret());
    expect(fs.statSync(path.join(tmp, 'settings.json')).mode & 0o777).toBe(0o600);
  });

  it('fills the config from settings, with the environment winning', () => {
    const github = { appId: '7', slug: 's', clientId: 'c', clientSecret: 'cs', webhookSecret: 'w', privateKey: 'BEGIN' };
    const fromSettings = loadConfig({ SESSION_SECRET: 's'.repeat(32), GITHUB_APP_ID: '' }, { github });
    expect(fromSettings.GITHUB_APP_ID).toBe('7');
    expect(githubConfigured(fromSettings)).toBe(true);
    expect(loadConfig({ SESSION_SECRET: 's'.repeat(32), GITHUB_APP_ID: '9' }, { github }).GITHUB_APP_ID).toBe('9');
    expect(githubConfigured(loadConfig({ SESSION_SECRET: 's'.repeat(32) }, {}))).toBe(false);
  });

  it('round-trips an export', () => {
    const content = { settings: { sessionSecret: 'y'.repeat(64) }, tunnelToken: token };
    expect(importBundle(exportBundle(content, 'passphrase'), 'passphrase')).toEqual(content);
    expect(() => importBundle('{"nope":1}', 'passphrase')).toThrow(/not an exported/);
  });

  it('recognises tunnel tokens', () => {
    expect(parseTunnelToken(token)?.tunnelId).toBe('5c79cc9b-tunnel');
    expect(parseTunnelToken('eyJ')).toBeUndefined();
  });

  it('asks GitHub for exactly the permissions the server uses', () => {
    const config = loadConfig({ SESSION_SECRET: 's'.repeat(32) }, {});
    const m = appManifest({ name: 'FRC 190 Training', config, setupOrigin: 'http://localhost:8787' });
    expect(m.default_permissions).toEqual(APP_PERMISSIONS);
    expect(m.hook_attributes.url).toBe('https://api.frc190code.com/webhooks/github');
    expect(m.callback_urls).toEqual(['https://api.frc190code.com/auth/callback']);
    expect(m.redirect_url).toBe('http://localhost:8787/setup/github/callback');
    expect(m.default_events).toEqual(['push']);
  });
});

describe('config defaults', () => {
  it('shares the login cookie between the site and the API', () => {
    expect(loadConfig({ SESSION_SECRET: 's'.repeat(32) }, {}).COOKIE_DOMAIN).toBe('.frc190code.com');
    expect(loadConfig({ SESSION_SECRET: 's'.repeat(32), COOKIE_DOMAIN: '.x.org' }, {}).COOKIE_DOMAIN).toBe('.x.org');
  });
});
