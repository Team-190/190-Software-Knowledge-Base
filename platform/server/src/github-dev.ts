import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import type { Config } from './config.js';
import type { GitHubUser } from './github.js';
import type { ToolchainHost } from './toolchain-updates.js';

/**
 * Stand-in for GitHub in local development (DEV_MODE=1): student "repos" are bare git repos under
 * WORKSPACES_DIR/../dev-github, seeded from the generated lesson snapshots
 * (`npm run training -- build`). Everyone is an org member; logins starting with "mentor" are mentors.
 */
export class DevGitHub {
  private readonly root: string;
  readonly webhooks = { on() {}, verifyAndReceive: async () => {} };

  constructor(private readonly config: Config) {
    this.root = path.resolve(config.WORKSPACES_DIR, '..', 'dev-github');
    fs.mkdirSync(this.root, { recursive: true });
  }

  private git(cwd: string, ...args: string[]): string {
    return execFileSync('git', args, {
      cwd,
      encoding: 'utf8',
      env: { ...process.env, GIT_AUTHOR_NAME: 'dev', GIT_AUTHOR_EMAIL: 'dev@localhost', GIT_COMMITTER_NAME: 'dev', GIT_COMMITTER_EMAIL: 'dev@localhost' },
    }).trim();
  }

  async installationToken(): Promise<string> {
    return 'dev';
  }

  async authedUrl(fullName: string): Promise<string> {
    const repo = fullName.split('/')[1];
    const dir = path.join(this.root, `${repo}.git`);
    if (!fs.existsSync(dir) && repo.endsWith('-template')) this.seedTemplate(repo, dir);
    return dir;
  }

  /** Builds a template repo with snapshot branches, mirroring `npm run training -- publish`. */
  private seedTemplate(repo: string, dir: string): void {
    const course = fs
      .readdirSync(this.config.TRAINING_DIR)
      .find((c) => {
        const f = path.join(this.config.TRAINING_DIR, c, 'course.json');
        return fs.existsSync(f) && JSON.parse(fs.readFileSync(f, 'utf8')).templateRepo.endsWith(`/${repo}`);
      });
    if (!course) throw new Error(`no course uses template ${repo}`);
    this.git(this.root, 'init', '--quiet', '--bare', '--initial-branch=main', dir);
    execFileSync('node', [path.join(this.config.TRAINING_DIR, 'scripts', 'training.mjs'), 'publish', course, '--remote', dir], {
      stdio: 'inherit',
    });
  }

  async userFromOAuthCode(): Promise<GitHubUser> {
    throw new Error('OAuth is disabled in DEV_MODE; use /auth/dev-login?login=<name>');
  }

  async isOrgMember(): Promise<boolean> {
    return true;
  }

  async isMentor(login: string): Promise<boolean> {
    return login.startsWith('mentor');
  }

  async ensureStudentRepo(templateFullName: string, repo: string): Promise<string> {
    const dir = path.join(this.root, `${repo}.git`);
    if (!fs.existsSync(dir)) {
      const template = await this.authedUrl(templateFullName);
      // Like GitHub's "generate from template": only the default branch, fresh history.
      const tmp = fs.mkdtempSync(path.join(this.root, '.gen-'));
      this.git(this.root, 'clone', '--quiet', '--branch', 'main', '--single-branch', template, tmp);
      fs.rmSync(path.join(tmp, '.git'), { recursive: true, force: true });
      this.git(tmp, 'init', '--quiet', '--initial-branch=main');
      this.git(tmp, 'add', '-A');
      this.git(tmp, 'commit', '--quiet', '-m', 'Initial commit');
      this.git(this.root, 'init', '--quiet', '--bare', '--initial-branch=main', dir);
      this.git(tmp, 'push', '--quiet', dir, 'main');
      fs.rmSync(tmp, { recursive: true, force: true });
    }
    return `${this.config.GITHUB_ORG}/${repo}`;
  }

  /** Local bare repos have no topics: every repo that isn't a template is a student's. */
  async listStudentRepos() {
    return fs
      .readdirSync(this.root)
      .filter((d) => d.endsWith('.git') && !d.includes('-template'))
      .map((d) => ({ name: d.replace(/\.git$/, ''), pushedAt: null, url: path.join(this.root, d) }));
  }

  /** No pull requests locally: toolchain updates find nothing to do in DEV_MODE. */
  async toolchainHost(): Promise<ToolchainHost> {
    const none = async () => {
      throw new Error('toolchain-update PRs need real GitHub (not DEV_MODE)');
    };
    return {
      readToolchainBranch: async () => undefined,
      listStudentRepoNames: async () => [],
      readStamp: async () => undefined,
      listPaths: async () => [],
      listUpdatePrs: async () => [],
      closeUpdatePr: none,
      openUpdatePr: none,
      mergeUpdatePr: none,
    };
  }
}
