import { loadConfig } from './config.js';
import { GitHub } from './github.js';
import { DevGitHub } from './github-dev.js';
import { Runner } from './runner.js';
import { buildServer, type GitHubLike } from './server.js';

const config = loadConfig();
const runner = new Runner(config);
await runner.cleanupOrphans();
const github: GitHubLike = config.DEV_MODE ? (new DevGitHub(config) as unknown as GitHubLike) : new GitHub(config);
const app = await buildServer({ config, github, runner });
await app.listen({ host: config.DEV_MODE ? '127.0.0.1' : '0.0.0.0', port: config.PORT });

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    app.close().then(() => process.exit(0));
  });
}
