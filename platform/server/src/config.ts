import path from 'node:path';
import { z } from 'zod';
import type { Settings } from './settings.js';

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

  /**
   * Where the setup page saves what it sets up (settings.ts). The GitHub values below normally
   * come from there; setting them in the environment overrides it (tests, local development).
   */
  STATE_DIR: z.string().default('/state'),

  GITHUB_ORG: z.string().default('Team-190'),
  /** Members of this team in GITHUB_ORG get the mentor view. */
  GITHUB_MENTOR_TEAM: z.string().default('mentors'),
  /**
   * The "FRC 190 Training" GitHub App, made by the setup page. It also signs students in (a GitHub
   * App's client id/secret work for GitHub login), so there is no separate OAuth App.
   */
  GITHUB_APP_ID: z.string().optional(),
  GITHUB_APP_SLUG: z.string().optional(),
  GITHUB_CLIENT_ID: z.string().optional(),
  GITHUB_CLIENT_SECRET: z.string().optional(),
  /** PEM contents, or a path to the PEM file. */
  GITHUB_APP_PRIVATE_KEY: z.string().optional(),
  /** Looked up from the App's installations on GITHUB_ORG when unset. */
  GITHUB_APP_INSTALLATION_ID: z.coerce.number().optional(),
  GITHUB_WEBHOOK_SECRET: z.string().optional(),

  /** Where student working copies live on disk. */
  WORKSPACES_DIR: z.string().default('/srv/frc190/workspaces'),
  /** Path to this repo's training/ directory: team-repos.json, and the training-templates submodule in templates/ (course.json files, repos.json). */
  TRAINING_DIR: z.string().default(path.resolve(import.meta.dirname, '../../../training')),

  RUNNER_IMAGE: z.string().default('ghcr.io/team-190/frc190-training-runner:latest'),
  /** Docker network the runner containers join; the server must be on it too. */
  RUNNER_NETWORK: z.string().default('frc190-runner'),
  /** Per student container: VS Code (code-server + the Java language server), Gradle daemon, robot program. */
  RUNNER_MEMORY: z.string().default('2560m'),
  /** The runner image's default JDK major version (training/toolchain.json wpilib.java). */
  RUNNER_JAVA: z.coerce.number().default(25),
  /** Max heap of the Java language server (JDT LS) the IDE's Java extension runs in each sandbox. */
  LSP_MEMORY: z.string().regex(/^\d+[mg]$/).default('700m'),
  /**
   * RUNNER_MODE=local only: the code-server binary (bin/code-server of an unpacked release) for the
   * IDE, the extensions dir it uses (with redhat.java and platform/vscode-extension's VSIX
   * installed), and a JDK 17 for WPILib 2025/2026 team repos. Without LOCAL_CODE_SERVER the IDE
   * has no editor (builds and sims still work).
   */
  LOCAL_CODE_SERVER: z.string().optional(),
  LOCAL_CODE_SERVER_EXTENSIONS: z.string().optional(),
  LOCAL_JDK17_HOME: z.string().optional(),
  RUNNER_CPUS: z.string().default('1.5'),
  MAX_CONCURRENT_BUILDS: z.coerce.number().default(4),
  /** Stop a student's sim container after this long without a connected browser. */
  SIM_IDLE_MINUTES: z.coerce.number().default(15),
  /** Commit + push after this long without edits. */
  AUTOSAVE_COMMIT_SECONDS: z.coerce.number().default(60),
  /** The mentors' activity view (activity.ts) drops events and file snapshots older than this. */
  ACTIVITY_RETENTION_DAYS: z.coerce.number().int().min(1).default(180),
  /**
   * The update check (server.ts updateCheck): 30 s after start and then every UPDATE_CHECK_MINUTES,
   * pull student repos that moved on GitHub into their open workspaces and open update PRs on the
   * ones behind the published template (also done whenever CI republishes it). Off for tests.
   */
  TOOLCHAIN_UPDATES_ON_START: z.stringbool().default(true),
  UPDATE_CHECK_MINUTES: z.coerce.number().min(1).max(24 * 60).default(10),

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
  GITHUB_CLIENT_ID: 'dev',
  GITHUB_CLIENT_SECRET: 'dev',
  GITHUB_APP_ID: 'dev',
  GITHUB_APP_PRIVATE_KEY: 'dev',
  GITHUB_APP_INSTALLATION_ID: '0',
  GITHUB_WEBHOOK_SECRET: 'dev',
  SITE_ORIGIN: 'http://localhost:3000',
  ASCOPE_ORIGIN: 'http://localhost:5808',
  API_ORIGIN: 'http://localhost:8787',
};

/** Values from the setup page, used where the environment doesn't set them. */
function fromSettings(settings: Settings): Record<string, string | undefined> {
  const g = settings.github;
  return {
    SESSION_SECRET: settings.sessionSecret,
    GITHUB_APP_ID: g?.appId,
    GITHUB_APP_SLUG: g?.slug,
    GITHUB_CLIENT_ID: g?.clientId,
    GITHUB_CLIENT_SECRET: g?.clientSecret,
    GITHUB_APP_PRIVATE_KEY: g?.privateKey,
    GITHUB_WEBHOOK_SECRET: g?.webhookSecret,
  };
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env, settings: Settings = {}): Config {
  const dev = ['1', 'true'].includes(String(env.DEV_MODE ?? '').toLowerCase());
  const set = Object.fromEntries(Object.entries(fromSettings(settings)).filter(([, v]) => v));
  // Empty values in .env (e.g. `GITHUB_APP_ID=`) mean "not set".
  const given = Object.fromEntries(Object.entries(env).filter(([, v]) => v !== ''));
  const config = Env.parse(dev ? { ...DEV_DEFAULTS, ...set, ...given } : { ...set, ...given });
  config.WORKSPACES_DIR = path.resolve(config.WORKSPACES_DIR);
  // api.frc190code.com and frc190code.com share the login cookie unless told otherwise.
  if (config.COOKIE_DOMAIN === undefined && !dev) {
    const site = new URL(config.SITE_ORIGIN).hostname;
    if (site !== 'localhost' && new URL(config.API_ORIGIN).hostname.endsWith(`.${site}`)) config.COOKIE_DOMAIN = `.${site}`;
  }
  config.TRAINING_DIR = path.resolve(config.TRAINING_DIR);
  if ((config.DEV_MODE || config.RUNNER_MODE === 'local') && config.API_ORIGIN.startsWith('https://')) {
    throw new Error('DEV_MODE / RUNNER_MODE=local are for localhost only');
  }
  return config;
}

/** True once the GitHub App exists: until then the server only serves the setup page. */
export function githubConfigured(config: Config): boolean {
  return Boolean(
    config.GITHUB_APP_ID && config.GITHUB_CLIENT_ID && config.GITHUB_CLIENT_SECRET && config.GITHUB_APP_PRIVATE_KEY && config.GITHUB_WEBHOOK_SECRET,
  );
}
