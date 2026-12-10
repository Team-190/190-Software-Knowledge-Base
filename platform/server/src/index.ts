import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { githubConfigured, loadConfig } from './config.js';
import { GitHub } from './github.js';
import { DevGitHub } from './github-dev.js';
import { Runner } from './runner.js';
import { buildServer, buildSetupServer, type GitHubLike } from './server.js';
import { SettingsStore } from './settings.js';

type App = Awaited<ReturnType<typeof buildServer>>;

const store = new SettingsStore(path.resolve(process.env.STATE_DIR ?? '/state'));
const instance = crypto.randomBytes(8).toString('hex');
/**
 * The secret the host's update loop (platform/stack/restart-notice.sh) sends to /api/local/*. A
 * new one each start, in the state folder, which only root/admins and this server can read.
 */
const localToken = crypto.randomBytes(24).toString('hex');
try {
  fs.writeFileSync(path.join(store.dir, 'local-token'), localToken, { mode: 0o600 });
} catch (err) {
  console.warn(`could not write ${path.join(store.dir, 'local-token')}: ${(err as Error).message} (update warnings won't reach the IDE)`);
}
let app: App | undefined;
let runner: Runner | undefined;
let reloading: Promise<void> = Promise.resolve();

/**
 * Starts the server with the current settings. The setup page calls reload() after it changes
 * them (GitHub connected, a setup imported): the old server closes and a new one takes the port.
 */
async function start(): Promise<void> {
  const config = loadConfig(process.env, { ...store.read(), sessionSecret: process.env.SESSION_SECRET || store.sessionSecret() });
  const host = config.DEV_MODE ? '127.0.0.1' : '0.0.0.0';

  if (!config.DEV_MODE && !githubConfigured(config)) {
    app = await buildSetupServer({ config, store, reload, instance });
    await app.listen({ host, port: config.PORT });
    app.log.warn('Not set up yet: only the setup page is running. Open the FRC 190 Training Server app → Setup.');
    return;
  }

  runner = new Runner(config);
  await runner.cleanupOrphans();
  const github: GitHubLike = config.DEV_MODE ? (new DevGitHub(config) as unknown as GitHubLike) : new GitHub(config);
  app = await buildServer({
    config,
    github,
    runner,
    localToken,
    setup: config.DEV_MODE ? undefined : { config, store, reload, instance, github: github as GitHub },
  });
  await app.listen({ host, port: config.PORT });
}

function reload(): void {
  reloading = reloading.then(async () => {
    app?.log.info('settings changed: restarting');
    await app?.close();
    app = undefined;
    await start();
  });
  reloading.catch((err) => {
    console.error('restart failed', err);
    process.exit(1); // the container restarts us
  });
}

await start();

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    reloading.then(() => app?.close()).then(() => process.exit(0));
  });
}
