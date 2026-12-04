import crypto from 'node:crypto';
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
    app.log.warn('Not set up yet: only the setup page is running. Get its link with `frc190-training setup` (Windows: Start menu → FRC 190 Training Server → Set up).');
    return;
  }

  runner = new Runner(config);
  await runner.cleanupOrphans();
  const github: GitHubLike = config.DEV_MODE ? (new DevGitHub(config) as unknown as GitHubLike) : new GitHub(config);
  app = await buildServer({
    config,
    github,
    runner,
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
