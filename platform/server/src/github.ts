import fs from 'node:fs';
import { App } from '@octokit/app';
import { Octokit } from '@octokit/rest';
import type { Config } from './config.js';

export type GitHubUser = { id: number; login: string; name: string | null };

/**
 * Talks to GitHub as the "FRC 190 Training" GitHub App installed on the Team-190 org. The setup
 * page creates the App (setup.ts has its permissions and webhook). The same App signs students in.
 */
export class GitHub {
  private readonly app: App;
  private cachedToken?: { token: string; expiresAt: number };
  private installationId?: number;

  constructor(private readonly config: Config) {
    const raw = config.GITHUB_APP_PRIVATE_KEY ?? '';
    const key = raw.includes('BEGIN') ? raw : fs.readFileSync(raw, 'utf8');
    this.app = new App({
      appId: config.GITHUB_APP_ID ?? '',
      privateKey: key,
      webhooks: { secret: config.GITHUB_WEBHOOK_SECRET ?? '' },
      Octokit: Octokit.defaults({ userAgent: 'frc190-training-server' }),
    });
    this.installationId = config.GITHUB_APP_INSTALLATION_ID;
  }

  /**
   * The App's installation on GITHUB_ORG, or undefined if it hasn't been installed there yet.
   * Looked up (and remembered) so nobody has to copy the id from GitHub.
   */
  async findInstallation(): Promise<number | undefined> {
    if (this.installationId) return this.installationId;
    // An org-only App has a handful of installations at most: one page is plenty.
    const { data } = await this.app.octokit.request('GET /app/installations', { per_page: 100 });
    const org = this.config.GITHUB_ORG.toLowerCase();
    const mine = data.find((i) => (i.account as { login?: string } | null)?.login?.toLowerCase() === org);
    this.installationId = mine?.id;
    return this.installationId;
  }

  get webhooks() {
    return this.app.webhooks;
  }

  /** Installation access token (valid ~1 h); cached until 5 minutes before expiry. */
  async installationToken(): Promise<string> {
    if (this.cachedToken && this.cachedToken.expiresAt - Date.now() > 5 * 60_000) {
      return this.cachedToken.token;
    }
    const installation_id = await this.findInstallation();
    if (!installation_id) {
      throw new Error(`The GitHub App isn't installed on ${this.config.GITHUB_ORG} yet: finish the setup page.`);
    }
    const { data } = await this.app.octokit.request('POST /app/installations/{installation_id}/access_tokens', {
      installation_id,
    });
    this.cachedToken = { token: data.token, expiresAt: Date.parse(data.expires_at) };
    return data.token;
  }

  private async octokit(): Promise<Octokit> {
    return new Octokit({ auth: await this.installationToken(), userAgent: 'frc190-training-server' });
  }

  /** HTTPS URL git can clone/push with, authenticated as the App. Never sent to browsers. */
  async authedUrl(fullName: string): Promise<string> {
    return `https://x-access-token:${await this.installationToken()}@github.com/${fullName}.git`;
  }

  /**
   * Exchanges a login code for the user's identity. The login goes through the GitHub App (its
   * client id/secret); the user token is discarded afterward.
   */
  async userFromOAuthCode(code: string): Promise<GitHubUser> {
    const res = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_id: this.config.GITHUB_CLIENT_ID,
        client_secret: this.config.GITHUB_CLIENT_SECRET,
        code,
      }),
    });
    const body = (await res.json()) as { access_token?: string; error_description?: string };
    if (!body.access_token) throw new Error(body.error_description ?? 'GitHub login failed');
    const user = new Octokit({ auth: body.access_token });
    const { data } = await user.rest.users.getAuthenticated();
    return { id: data.id, login: data.login, name: data.name };
  }

  async isOrgMember(login: string): Promise<boolean> {
    const gh = await this.octokit();
    try {
      await gh.rest.orgs.checkMembershipForUser({ org: this.config.GITHUB_ORG, username: login });
      return true;
    } catch (err) {
      if ((err as { status?: number }).status === 404 || (err as { status?: number }).status === 302) return false;
      throw err;
    }
  }

  async isMentor(login: string): Promise<boolean> {
    const gh = await this.octokit();
    try {
      const { data } = await gh.rest.teams.getMembershipForUserInOrg({
        org: this.config.GITHUB_ORG,
        team_slug: this.config.GITHUB_MENTOR_TEAM,
        username: login,
      });
      return data.state === 'active';
    } catch {
      return false;
    }
  }

  /**
   * Creates Team-190/<repo> from the course's template (idempotent) and gives the student write
   * access. Mentors see it through the org's base permissions / mentor team.
   */
  async ensureStudentRepo(templateFullName: string, repo: string, login: string): Promise<string> {
    const gh = await this.octokit();
    const org = this.config.GITHUB_ORG;
    try {
      await gh.rest.repos.get({ owner: org, repo });
    } catch (err) {
      if ((err as { status?: number }).status !== 404) throw err;
      const [templateOwner, templateRepo] = templateFullName.split('/');
      await gh.rest.repos.createUsingTemplate({
        template_owner: templateOwner,
        template_repo: templateRepo,
        owner: org,
        name: repo,
        private: true,
        description: `${login}'s training code (managed by frc190code.com)`,
      });
      // Template generation is async on GitHub's side; wait for the default branch to exist.
      let ready = false;
      for (let i = 0; i < 20 && !ready; i++) {
        ready = await gh.rest.repos
          .getBranch({ owner: org, repo, branch: 'main' })
          .then(() => true)
          .catch(() => new Promise<boolean>((r) => setTimeout(() => r(false), 1000)));
      }
      if (!ready) {
        // Usually an empty template: CI's publish-templates job hasn't filled it yet.
        await gh.rest.repos.delete({ owner: org, repo }).catch(() => undefined);
        throw new Error(`${templateFullName} has no main branch yet (has CI published the lesson templates?)`);
      }
    }
    await gh.rest.repos.addCollaborator({ owner: org, repo, username: login, permission: 'push' });
    if (this.config.GITHUB_MENTOR_TEAM) {
      await gh.rest.teams
        .addOrUpdateRepoPermissionsInOrg({
          org,
          team_slug: this.config.GITHUB_MENTOR_TEAM,
          owner: org,
          repo,
          permission: 'maintain',
        })
        .catch(() => undefined);
    }
    return `${org}/${repo}`;
  }

  /** Lists training repos (for the mentor dashboard). */
  async listStudentRepos(prefixes: string[]): Promise<{ name: string; pushedAt: string | null; url: string }[]> {
    const gh = await this.octokit();
    const repos = await gh.paginate(gh.rest.repos.listForOrg, { org: this.config.GITHUB_ORG, per_page: 100 });
    return repos
      .filter((r) => prefixes.some((p) => r.name.startsWith(p)) && !r.is_template)
      .map((r) => ({ name: r.name, pushedAt: r.pushed_at ?? null, url: r.html_url }))
      .sort((a, b) => (b.pushedAt ?? '').localeCompare(a.pushedAt ?? ''));
  }
}

/** GitHub's no-reply address, so commits link to the student without exposing their email. */
export function noreplyEmail(user: GitHubUser): string {
  return `${user.id}+${user.login}@users.noreply.github.com`;
}
