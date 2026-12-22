import fs from 'node:fs';
import { App } from '@octokit/app';
import { Octokit } from '@octokit/rest';
import type { Config } from './config.js';
import {
  STAMP_PATH,
  TOOLCHAIN_BRANCH,
  UPDATE_BRANCH_PREFIX,
  parseStamp,
  type ToolchainFile,
  type ToolchainHost,
  type UpdatePr,
} from './toolchain-updates.js';
import { LESSON_BRANCH_PREFIX, LESSON_STAMP_PATH, parseLessonStamp, type LessonHost, type Tree } from './lesson-updates.js';

/** Toolchain- and lesson-update PRs on student repos, through one GitHub client. */
export type UpdateHost = ToolchainHost & LessonHost;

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

  /** Permissions the org accepted for the App's installation (to spot ones added since). */
  async installationPermissions(): Promise<Record<string, string | undefined>> {
    const installation_id = await this.findInstallation();
    if (!installation_id) return {};
    const { data } = await this.app.octokit.request('GET /app/installations/{installation_id}', { installation_id });
    return data.permissions as Record<string, string | undefined>;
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

  /** Which of these repos (owner/name) the App's installation can't see (setup page check). */
  async unreachableRepos(fullNames: string[]): Promise<string[]> {
    const gh = await this.octokit();
    const out: string[] = [];
    for (const full of fullNames) {
      const [owner, repo] = full.split('/');
      const ok = await gh.rest.repos.get({ owner, repo }).then(() => true).catch(() => false);
      if (!ok) out.push(full);
    }
    return out;
  }

  /**
   * Makes sure `branch` exists in a team robot repo (team-repos.json), starting it from the repo's
   * default branch. Students only ever push to their own branch there, never to main.
   */
  async ensureTeamBranch(fullName: string, branch: string): Promise<string> {
    const gh = await this.octokit();
    const [owner, repo] = fullName.split('/');
    let base: string;
    try {
      const { data } = await gh.rest.repos.get({ owner, repo });
      base = data.default_branch;
    } catch (err) {
      if ((err as { status?: number }).status === 404) {
        throw Object.assign(new Error(`The training GitHub App can't see ${fullName}. Add it to the App's repository access (setup page).`), { statusCode: 409 });
      }
      throw err;
    }
    const exists = await gh.rest.git
      .getRef({ owner, repo, ref: `heads/${branch}` })
      .then(() => true)
      .catch((err: { status?: number }) => {
        if (err.status === 404) return false;
        throw err;
      });
    if (!exists) {
      const { data } = await gh.rest.git.getRef({ owner, repo, ref: `heads/${base}` });
      await gh.rest.git.createRef({ owner, repo, ref: `refs/heads/${branch}`, sha: data.object.sha });
    }
    return fullName;
  }

  /** Reads template toolchains and opens/merges update PRs on student repos (toolchain-updates.ts). */
  async toolchainHost(): Promise<UpdateHost> {
    return octokitToolchainHost(await this.octokit(), this.config.GITHUB_ORG);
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

  /** A text file on a repo's main branch in the org (undefined if it isn't there). The mentors' page reads progress files with it. */
  async readRepoFile(repo: string, filePath: string): Promise<string | undefined> {
    const gh = await this.octokit();
    try {
      const { data } = await gh.rest.repos.getContent({ owner: this.config.GITHUB_ORG, repo, path: filePath, ref: 'main' });
      if (Array.isArray(data) || data.type !== 'file') return undefined;
      return Buffer.from((data as { content: string }).content, 'base64').toString('utf8');
    } catch (err) {
      if ((err as { status?: number }).status === 404) return undefined;
      throw err;
    }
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

/**
 * ToolchainHost and LessonHost on the GitHub API (toolchain-updates.ts, lesson-updates.ts). Uses the Git Data API so nothing is
 * cloned: blobs are copied from the template into the student repo, then one commit on top of main.
 */
export function octokitToolchainHost(gh: Octokit, org: string): UpdateHost {
  const split = (full: string) => {
    const [owner, repo] = full.includes('/') ? full.split('/') : [org, full];
    return { owner, repo };
  };
  const mainTree = async (repo: string) => {
    const { data: ref } = await gh.rest.git.getRef({ owner: org, repo, ref: 'heads/main' });
    const { data: commit } = await gh.rest.git.getCommit({ owner: org, repo, commit_sha: ref.object.sha });
    const { data: tree } = await gh.rest.git.getTree({ owner: org, repo, tree_sha: commit.tree.sha, recursive: 'true' });
    return { commitSha: ref.object.sha, treeSha: commit.tree.sha, entries: tree.tree };
  };
  type Entry = { path?: string; type?: string; sha?: string; mode?: string };
  const toTree = (entries: Entry[]): Tree =>
    new Map(entries.filter((e) => e.type === 'blob' && e.path && e.sha).map((e) => [e.path!, { sha: e.sha!, mode: e.mode ?? '100644' }]));
  const treeAt = async (owner: string, repo: string, treeSha: string) =>
    toTree((await gh.rest.git.getTree({ owner, repo, tree_sha: treeSha, recursive: 'true' })).data.tree);
  const readText = async (owner: string, repo: string, filePath: string, ref?: string) => {
    try {
      const { data } = await gh.rest.repos.getContent({ owner, repo, path: filePath, ...(ref ? { ref } : {}) });
      if (Array.isArray(data) || data.type !== 'file') return undefined;
      return Buffer.from((data as { content: string }).content, 'base64').toString('utf8');
    } catch (err) {
      if ((err as { status?: number }).status === 404) return undefined;
      throw err;
    }
  };
  const toPr = (p: { number: number; head: { ref: string }; html_url: string; title: string }): UpdatePr => ({
    number: p.number,
    branch: p.head.ref,
    url: p.html_url,
    title: p.title,
  });

  return {
    async readToolchainBranch(template) {
      const { owner, repo } = split(template);
      let sha: string;
      try {
        sha = (await gh.rest.git.getRef({ owner, repo, ref: `heads/${TOOLCHAIN_BRANCH}` })).data.object.sha;
      } catch (err) {
        if ((err as { status?: number }).status === 404) return undefined;
        throw err;
      }
      const { data: commit } = await gh.rest.git.getCommit({ owner, repo, commit_sha: sha });
      const { data: tree } = await gh.rest.git.getTree({ owner, repo, tree_sha: commit.tree.sha, recursive: 'true' });
      const files: ToolchainFile[] = [];
      for (const e of tree.tree) {
        if (e.type !== 'blob' || !e.path || !e.sha) continue;
        const { data: blob } = await gh.rest.git.getBlob({ owner, repo, file_sha: e.sha });
        files.push({ path: e.path, mode: e.mode === '100755' ? '100755' : '100644', content: Buffer.from(blob.content, 'base64') });
      }
      const stamp = parseStamp(files.find((f) => f.path === STAMP_PATH)?.content.toString('utf8'));
      if (!stamp) throw new Error(`${template}@${TOOLCHAIN_BRANCH} has no valid ${STAMP_PATH}`);
      return { stamp, files };
    },

    async listStudentRepoNames(prefix) {
      const repos = await gh.paginate(gh.rest.repos.listForOrg, { org, per_page: 100 });
      return repos
        .filter((r) => r.topics?.includes(TRAINING_TOPICS.student) && r.name.toLowerCase().startsWith(prefix.toLowerCase()) && !r.archived)
        .map((r) => r.name)
        .sort();
    },

    async readStamp(repo) {
      return parseStamp(await readText(org, repo, STAMP_PATH, 'main'));
    },

    async listPaths(repo, prefix) {
      const { entries } = await mainTree(repo);
      return entries.filter((e) => e.type === 'blob' && e.path?.startsWith(prefix)).map((e) => e.path!);
    },

    async listUpdatePrs(repo) {
      const prs = await gh.paginate(gh.rest.pulls.list, { owner: org, repo, state: 'open', per_page: 100 });
      const ours = (ref: string) => ref.startsWith(UPDATE_BRANCH_PREFIX) || ref.startsWith(LESSON_BRANCH_PREFIX);
      return prs.filter((p) => ours(p.head.ref) && p.head.repo?.full_name === `${org}/${repo}`).map(toPr);
    },

    async closeUpdatePr(repo, pr) {
      await gh.rest.pulls.update({ owner: org, repo, pull_number: pr.number, state: 'closed' });
      await gh.rest.git.deleteRef({ owner: org, repo, ref: `heads/${pr.branch}` }).catch(() => undefined);
    },

    async openUpdatePr(repo, o) {
      const base = await mainTree(repo);
      const existing = new Map(base.entries.map((e) => [e.path, e.sha]));
      const tree: { path: string; mode: '100644' | '100755'; type: 'blob'; sha: string | null }[] = [];
      for (const f of o.files) {
        const { data: blob } = await gh.rest.git.createBlob({ owner: org, repo, content: f.content.toString('base64'), encoding: 'base64' });
        // Same content and path already there: leave it out so the PR diff stays minimal.
        if (existing.get(f.path) !== blob.sha) tree.push({ path: f.path, mode: f.mode, type: 'blob', sha: blob.sha });
      }
      for (const d of o.deletes) tree.push({ path: d, mode: '100644', type: 'blob', sha: null });
      const { data: newTree } = await gh.rest.git.createTree({ owner: org, repo, base_tree: base.treeSha, tree });
      const { data: commit } = await gh.rest.git.createCommit({
        owner: org,
        repo,
        message: o.title,
        tree: newTree.sha,
        parents: [base.commitSha],
        author: { name: 'FRC 190 Training', email: 'training@frc190code.com' },
      });
      try {
        await gh.rest.git.createRef({ owner: org, repo, ref: `refs/heads/${o.branch}`, sha: commit.sha });
      } catch (err) {
        if ((err as { status?: number }).status !== 422) throw err; // left over from a closed PR
        await gh.rest.git.updateRef({ owner: org, repo, ref: `heads/${o.branch}`, sha: commit.sha, force: true });
      }
      const { data: pr } = await gh.rest.pulls.create({ owner: org, repo, base: 'main', head: o.branch, title: o.title, body: o.body });
      return toPr(pr);
    },

    async readTemplate(template) {
      const { owner, repo } = split(template);
      const tree = async (branch: string) => {
        try {
          const { data: ref } = await gh.rest.git.getRef({ owner, repo, ref: `heads/${branch}` });
          const { data: commit } = await gh.rest.git.getCommit({ owner, repo, commit_sha: ref.object.sha });
          return { commit: ref.object.sha, files: await treeAt(owner, repo, commit.tree.sha) };
        } catch (err) {
          if ((err as { status?: number }).status === 404) return undefined;
          throw err;
        }
      };
      const main = await tree('main');
      if (!main) return undefined;
      const tc = await tree(TOOLCHAIN_BRANCH);
      return { ...main, toolchainPaths: new Set(tc?.files.keys() ?? []) };
    },

    async readMain(repo) {
      const { entries } = await mainTree(repo);
      return toTree(entries);
    },

    async readRootTree(repo) {
      // Commits come newest first: the last page of one-per-page is the first commit.
      const first = await gh.rest.repos.listCommits({ owner: org, repo, sha: 'main', per_page: 1 });
      const last = /[?&]page=(\d+)>; rel="last"/.exec(first.headers.link ?? '');
      const root = last ? (await gh.rest.repos.listCommits({ owner: org, repo, sha: 'main', per_page: 1, page: Number(last[1]) })).data[0] : first.data[0];
      return treeAt(org, repo, root.commit.tree.sha);
    },

    async readLessonStamp(repo) {
      return parseLessonStamp(await readText(org, repo, LESSON_STAMP_PATH, 'main'));
    },

    async readBlob(template, sha) {
      const { owner, repo } = split(template);
      const { data } = await gh.rest.git.getBlob({ owner, repo, file_sha: sha });
      return Buffer.from(data.content, 'base64');
    },

    async mergeUpdatePr(repo, pr) {
      await gh.rest.pulls.merge({ owner: org, repo, pull_number: pr.number, merge_method: 'squash' });
      await gh.rest.git.deleteRef({ owner: org, repo, ref: `heads/${pr.branch}` }).catch(() => undefined);
    },
  };
}
