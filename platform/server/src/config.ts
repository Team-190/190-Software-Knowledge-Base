import path from 'node:path';
import { z } from 'zod';

const Env = z.object({
  PORT: z.coerce.number().default(8787),
  /** Public origin of the docs site, for CORS and post-login redirects. */
  SITE_ORIGIN: z.string().url().default('https://frc190code.com'),
  /** Public origin of the AdvantageScope Lite sidecar; it may open the NT4 proxy websocket. */
  ASCOPE_ORIGIN: z.string().url().default('https://ascope.frc190code.com'),
  /** Public origin of this server, used to build the OAuth callback URL. */
  API_ORIGIN: z.string().url().default('https://api.frc190code.com'),
  /** Cookie domain shared by the site and API, e.g. ".frc190code.com". Unset for localhost. */
  COOKIE_DOMAIN: z.string().optional(),
  SESSION_SECRET: z.string().min(32),

  GITHUB_ORG: z.string().default('Team-190'),
  /** Members of this team in GITHUB_ORG get the mentor view. */
  GITHUB_MENTOR_TEAM: z.string().default('mentors'),
  GITHUB_OAUTH_CLIENT_ID: z.string(),
  GITHUB_OAUTH_CLIENT_SECRET: z.string(),
  GITHUB_APP_ID: z.string(),
  /** PEM contents, or a path to the PEM file. */
  GITHUB_APP_PRIVATE_KEY: z.string(),
  GITHUB_APP_INSTALLATION_ID: z.coerce.number(),
  GITHUB_WEBHOOK_SECRET: z.string(),

  /** Where student working copies live on disk. */
  WORKSPACES_DIR: z.string().default('/srv/frc190/workspaces'),
  /** Path to this repo's training/ directory (course.json files). */
  TRAINING_DIR: z.string().default(path.resolve(import.meta.dirname, '../../../training')),

  RUNNER_IMAGE: z.string().default('ghcr.io/team-190/frc190-training-runner:latest'),
  /** Docker network the runner containers join; the server must be on it too. */
  RUNNER_NETWORK: z.string().default('frc190-runner'),
  RUNNER_MEMORY: z.string().default('1536m'),
  RUNNER_CPUS: z.string().default('1.5'),
  MAX_CONCURRENT_BUILDS: z.coerce.number().default(4),
  /** Stop a student's sim container after this long without a connected browser. */
  SIM_IDLE_MINUTES: z.coerce.number().default(15),
  /** Commit + push after this long without edits. */
  AUTOSAVE_COMMIT_SECONDS: z.coerce.number().default(60),

  /**
   * Local development only. DEV_MODE=1 replaces GitHub with local bare repos and adds
   * /auth/dev-login?login=<name>; RUNNER_MODE=local runs Gradle directly on this machine with NO
   * sandbox. Both refuse to start when API_ORIGIN is https (i.e. looks like production).
   */
  DEV_MODE: z.stringbool().default(false),
  RUNNER_MODE: z.enum(['docker', 'local']).default('docker'),
});

export type Config = z.infer<typeof Env>;

const DEV_DEFAULTS = {
  SESSION_SECRET: 'dev-only-session-secret-not-for-production',
  GITHUB_OAUTH_CLIENT_ID: 'dev',
  GITHUB_OAUTH_CLIENT_SECRET: 'dev',
  GITHUB_APP_ID: 'dev',
  GITHUB_APP_PRIVATE_KEY: 'dev',
  GITHUB_APP_INSTALLATION_ID: '0',
  GITHUB_WEBHOOK_SECRET: 'dev',
  SITE_ORIGIN: 'http://localhost:3000',
  ASCOPE_ORIGIN: 'http://localhost:5808',
  API_ORIGIN: 'http://localhost:8787',
};

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const dev = ['1', 'true'].includes(String(env.DEV_MODE ?? '').toLowerCase());
  const config = Env.parse(dev ? { ...DEV_DEFAULTS, ...env } : env);
  config.WORKSPACES_DIR = path.resolve(config.WORKSPACES_DIR);
  config.TRAINING_DIR = path.resolve(config.TRAINING_DIR);
  if ((config.DEV_MODE || config.RUNNER_MODE === 'local') && config.API_ORIGIN.startsWith('https://')) {
    throw new Error('DEV_MODE / RUNNER_MODE=local are for localhost only');
  }
  return config;
}
