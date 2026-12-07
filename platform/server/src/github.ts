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
   * Creates <org>/<repo> from the course's template (idempotent) and makes it the student's alone:
   * see ensureStudentRepoWith.
   */
  async ensureStudentRepo(templateFullName: string, repo: string, user: { id: number; login: string }): Promise<string> {
    return ensureStudentRepoWith(await this.octokit(), {
      org: this.config.GITHUB_ORG,
      mentorTeam: this.config.GITHUB_MENTOR_TEAM,
      template: templateFullName,
      repo,
      user,
    });
  }

  /** Lists students' training repos (topic training-student), most recently pushed first. */
  async listStudentRepos(): Promise<{ name: string; pushedAt: string | null; url: string }[]> {
    const gh = await this.octokit();
    const repos = await gh.paginate(gh.rest.repos.listForOrg, { org: this.config.GITHUB_ORG, per_page: 100 });
    return repos
      .filter((r) => r.topics?.includes(TRAINING_TOPICS.student))
      .map((r) => ({ name: r.name, pushedAt: r.pushed_at ?? null, url: r.html_url }))
      .sort((a, b) => (b.pushedAt ?? '').localeCompare(a.pushedAt ?? ''));
  }

  /**
   * What's loose in the org's settings for student privacy (empty when fine). Needs the App's
   * organization_administration: read; throws without it.
   */
  async orgPrivacyWarnings(): Promise<string[]> {
    const gh = await this.octokit();
    const { data } = await gh.rest.orgs.get({ org: this.config.GITHUB_ORG });
    return orgPrivacyWarnings(data);
  }
}

/**
 * Topics on the training repos: GitHub has no folders for repos, so these group them in the org's
 * repo list (github.com/orgs/<org>/repositories?q=topic:training-student). The server sets the
 * student ones; the template and solutions repos are tagged once by hand (platform/README.md).
 */
export const TRAINING_TOPICS = {
  all: 'training',
  student: 'training-student',
  template: 'training-template',
  solution: 'training-solution',
} as const;

export function studentRepoDescription(login: string, id: number): string {
  return `${login}'s training code (managed by frc190code.com, GitHub user #${id})`;
}

/** The GitHub user id a student repo belongs to, from its description; undefined if not stamped. */
export function ownerIdFromDescription(description: string | null | undefined): number | undefined {
  const m = /GitHub user #(\d+)\)?\s*$/.exec(description ?? '');
  return m ? Number(m[1]) : undefined;
}

/** Everyone but the student: they shouldn't be on the student's repo directly. */
export function strayCollaborators(logins: string[], student: string): string[] {
  return logins.filter((l) => l.toLowerCase() !== student.toLowerCase());
}

export function orgPrivacyWarnings(org: {
  default_repository_permission?: string | null;
  members_can_fork_private_repositories?: boolean | null;
}): string[] {
  const warnings: string[] = [];
  const base = org.default_repository_permission;
  if (base && base !== 'none') {
    warnings.push(
      `Members' base permission is "${base}": every member, students included, can see every student's repo and the lesson solutions. Set it to "No permission".`,
    );
  }
  if (org.members_can_fork_private_repositories) {
    warnings.push('Members can fork private repositories: a fork escapes the repo\'s access. Turn that off.');
  }
  return warnings;
}

type StudentRepoOpts = {
  org: string;
  mentorTeam?: string;
  template: string;
  repo: string;
  user: { id: number; login: string };
};

/**
 * Gets or creates a student's private repo and keeps it theirs alone:
 *  - It belongs to one GitHub account, by id (stamped in the description): logins can be renamed
 *    and taken by someone else, who must not get the old owner's repo. A repo stamped with another
 *    id is refused; an unstamped one (from before stamping) is stamped now.
 *  - Nobody but the student is on it directly: other collaborators and invitations are removed
 *    (mentors see it through their team, owners always do).
 *  - It has the training topics, so it's easy to find in the org.
 * Who else in the org can read it is the org's base permission, which must be "No permission"
 * (the setup page warns otherwise).
 */
export async function ensureStudentRepoWith(gh: Octokit, o: StudentRepoOpts): Promise<string> {
  const { org, repo, user } = o;
  let description: string | null | undefined;
  try {
    description = (await gh.rest.repos.get({ owner: org, repo })).data.description;
  } catch (err) {
    if ((err as { status?: number }).status !== 404) throw err;
    const [templateOwner, templateRepo] = o.template.split('/');
    description = studentRepoDescription(user.login, user.id);
    await gh.rest.repos.createUsingTemplate({
      template_owner: templateOwner,
      template_repo: templateRepo,
      owner: org,
      name: repo,
      private: true,
      description,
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
      throw new Error(`${o.template} has no main branch yet (has CI published the lesson templates?)`);
    }
  }

  const owner = ownerIdFromDescription(description);
  if (owner !== undefined && owner !== user.id) {
    throw Object.assign(
      new Error(`${org}/${repo} belongs to a different GitHub account (a renamed login?). Ask a mentor.`),
      { statusCode: 409 },
    );
  }
  if (owner === undefined) {
    await gh.rest.repos.update({ owner: org, repo, description: studentRepoDescription(user.login, user.id) });
  }

  const collaborators = await gh.paginate(gh.rest.repos.listCollaborators, { owner: org, repo, affiliation: 'direct', per_page: 100 });
  for (const login of strayCollaborators(collaborators.map((c) => c.login), user.login)) {
    await gh.rest.repos.removeCollaborator({ owner: org, repo, username: login });
  }
  const invitations = await gh.paginate(gh.rest.repos.listInvitations, { owner: org, repo, per_page: 100 });
  for (const inv of invitations) {
    if (!inv.invitee || strayCollaborators([inv.invitee.login], user.login).length) {
      await gh.rest.repos.deleteInvitation({ owner: org, repo, invitation_id: inv.id });
    }
  }

  await gh.rest.repos.addCollaborator({ owner: org, repo, username: user.login, permission: 'push' });
  if (o.mentorTeam) {
    await gh.rest.teams
      .addOrUpdateRepoPermissionsInOrg({ org, team_slug: o.mentorTeam, owner: org, repo, permission: 'maintain' })
      .catch(() => undefined);
  }
  await gh.rest.repos.replaceAllTopics({ owner: org, repo, names: [TRAINING_TOPICS.all, TRAINING_TOPICS.student] });
  return `${org}/${repo}`;
}

/** GitHub's no-reply address, so commits link to the student without exposing their email. */
export function noreplyEmail(user: GitHubUser): string {
  return `${user.id}+${user.login}@users.noreply.github.com`;
}
