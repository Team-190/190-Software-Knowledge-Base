import fs from 'node:fs';
import { App } from '@octokit/app';
import { Octokit } from '@octokit/rest';
import type { Config } from './config.js';

export type GitHubUser = { id: number; login: string; name: string | null };

/**
 * Talks to GitHub as the "FRC 190 Training" GitHub App installed on the Team-190 org.
 * App permissions needed: Administration (write, to create repos), Contents (write),
 * Members (read). Subscribe the App to the "push" webhook event.
 */
export class GitHub {
  private readonly app: App;
  private cachedToken?: { token: string; expiresAt: number };

  constructor(private readonly config: Config) {
    const key = config.GITHUB_APP_PRIVATE_KEY.includes('BEGIN')
      ? config.GITHUB_APP_PRIVATE_KEY
      : fs.readFileSync(config.GITHUB_APP_PRIVATE_KEY, 'utf8');
    this.app = new App({
      appId: config.GITHUB_APP_ID,
      privateKey: key,
      webhooks: { secret: config.GITHUB_WEBHOOK_SECRET },
      Octokit: Octokit.defaults({ userAgent: 'frc190-training-server' }),
    });
  }

  get webhooks() {
    return this.app.webhooks;
  }

  /** Installation access token (valid ~1 h); cached until 5 minutes before expiry. */
  async installationToken(): Promise<string> {
    if (this.cachedToken && this.cachedToken.expiresAt - Date.now() > 5 * 60_000) {
      return this.cachedToken.token;
    }
    const { data } = await this.app.octokit.request(
      'POST /app/installations/{installation_id}/access_tokens',
      { installation_id: this.config.GITHUB_APP_INSTALLATION_ID },
    );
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

  /** Exchanges an OAuth code for the user's identity. The user token is discarded afterward. */
  async userFromOAuthCode(code: string): Promise<GitHubUser> {
    const res = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_id: this.config.GITHUB_OAUTH_CLIENT_ID,
        client_secret: this.config.GITHUB_OAUTH_CLIENT_SECRET,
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
      for (let i = 0; i < 20; i++) {
        try {
          await gh.rest.repos.getBranch({ owner: org, repo, branch: 'main' });
          break;
        } catch {
          await new Promise((r) => setTimeout(r, 1000));
        }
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
