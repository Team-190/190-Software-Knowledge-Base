import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import type { Config } from './config.js';
import { loadRepos, templatesDir } from './courses.js';
import type { GitHubUser } from './github.js';
import type { UpdateHost } from './updates.js';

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
    if (!fs.existsSync(dir) && fullName.toLowerCase() === loadRepos(this.config.TRAINING_DIR).template.toLowerCase()) this.seedTemplate(dir);
    if (!fs.existsSync(dir) && this.isTeamRepo(fullName)) {
      // Team robot repos are public: mirror the real one once, then it's all local.
      this.git(this.root, 'clone', '--quiet', '--bare', `https://github.com/${fullName}.git`, dir);
    }
    return dir;
  }

  /** Builds the template (every course, with snapshot branches) the way CI's `npm run training -- publish` does. */
  private seedTemplate(dir: string): void {
    this.git(this.root, 'init', '--quiet', '--bare', '--initial-branch=main', dir);
    const solutions = path.join(this.root, 'training-solutions.git');
    if (!fs.existsSync(solutions)) this.git(this.root, 'init', '--quiet', '--bare', '--initial-branch=main', solutions);
    execFileSync(
      'node',
      [path.join(templatesDir(this.config.TRAINING_DIR), 'scripts', 'training.mjs'), 'publish', '--remote', dir, '--solutions-remote', solutions, '--allow-dirty'],
      { stdio: 'inherit' },
    );
  }

  private isTeamRepo(fullName: string): boolean {
    const f = path.join(this.config.TRAINING_DIR, 'team-repos.json');
    if (!fs.existsSync(f)) return false;
    const { repos } = JSON.parse(fs.readFileSync(f, 'utf8')) as { repos: { repo: string }[] };
    return repos.some((r) => r.repo.toLowerCase() === fullName.toLowerCase());
  }

  async ensureTeamBranch(fullName: string, branch: string): Promise<string> {
    const dir = await this.authedUrl(fullName);
    try {
      this.git(dir, 'rev-parse', '--verify', '--quiet', `refs/heads/${branch}`);
    } catch {
      this.git(dir, 'branch', branch, 'HEAD');
    }
    return fullName;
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

  /** Local bare repos have no topics: every repo named like a student's is one. */
  async listStudentRepos() {
    const prefix = loadRepos(this.config.TRAINING_DIR).studentPrefix;
    return fs
      .readdirSync(this.root)
      .filter((d) => d.endsWith('.git') && d.startsWith(prefix))
      .map((d) => ({ name: d.replace(/\.git$/, ''), pushedAt: null, url: path.join(this.root, d) }));
  }

  async readRepoFile(repo: string, filePath: string): Promise<string | undefined> {
    const dir = path.join(this.root, `${repo}.git`);
    if (!fs.existsSync(dir)) return undefined;
    try {
      return this.git(dir, 'show', `main:${filePath}`);
    } catch {
      return undefined;
    }
  }

  /** No pull requests locally: update PRs find nothing to do in DEV_MODE. */
  async updateHost(): Promise<UpdateHost> {
    const none = async () => {
      throw new Error('update PRs need real GitHub (not DEV_MODE)');
    };
    return {
      listStudentRepoNames: async () => [],
      listUpdatePrs: async () => [],
      closeUpdatePr: none,
      openUpdatePr: none,
      mergeUpdatePr: none,
      readMain: async () => new Map(),
      readBlob: none,
    };
  }
}
