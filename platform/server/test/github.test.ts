import type { Octokit } from '@octokit/rest';
import { describe, expect, it } from 'vitest';
import {
  ensureStudentRepoWith,
  orgPrivacyWarnings,
  ownerIdFromDescription,
  strayCollaborators,
  studentRepoDescription,
} from '../src/github.js';
import { missingPermissions, permissionsNote, privacyNote } from '../src/setup.js';

type Call = [string, Record<string, unknown>];

/** Just enough of Octokit for ensureStudentRepoWith, recording every call. */
function fakeOctokit(repo: { description: string | null } | null, collaborators: string[] = [], invitations: { id: number; login: string }[] = []) {
  const calls: Call[] = [];
  const rec = (name: string, result: unknown = {}) => async (p: Record<string, unknown>) => {
    calls.push([name, p]);
    return { data: result };
  };
  const gh = {
    paginate: async (fn: (p: Record<string, unknown>) => Promise<{ data: unknown }>, p: Record<string, unknown>) => (await fn(p)).data,
    rest: {
      repos: {
        get: async () => {
          if (!repo) throw Object.assign(new Error('Not Found'), { status: 404 });
          return { data: repo };
        },
        createUsingTemplate: rec('createUsingTemplate'),
        getBranch: rec('getBranch'),
        delete: rec('delete'),
        update: rec('update'),
        listCollaborators: rec('listCollaborators', collaborators.map((login) => ({ login }))),
        removeCollaborator: rec('removeCollaborator'),
        listInvitations: rec('listInvitations', invitations.map((i) => ({ id: i.id, invitee: { login: i.login } }))),
        deleteInvitation: rec('deleteInvitation'),
        addCollaborator: rec('addCollaborator'),
        replaceAllTopics: rec('replaceAllTopics'),
      },
      teams: { addOrUpdateRepoPermissionsInOrg: rec('teamPermission') },
    },
  };
  return { gh: gh as unknown as Octokit, calls, names: () => calls.map((c) => c[0]) };
}

const opts = { org: 'Team-190', mentorTeam: 'mentors', template: 'Team-190/xrp-training-template', repo: 'xrp-alice', user: { id: 42, login: 'Alice' } };

describe('student repo privacy', () => {
  it('reads the owner id stamped in the description', () => {
    expect(ownerIdFromDescription(studentRepoDescription('alice', 42))).toBe(42);
    expect(ownerIdFromDescription("alice's training code (managed by frc190code.com)")).toBeUndefined();
    expect(ownerIdFromDescription(null)).toBeUndefined();
  });

  it('finds collaborators other than the student', () => {
    expect(strayCollaborators(['alice', 'bob', 'Mallory'], 'ALICE')).toEqual(['bob', 'Mallory']);
  });

  it('creates a new repo stamped with the student id, topics and only the student on it', async () => {
    const f = fakeOctokit(null);
    expect(await ensureStudentRepoWith(f.gh, opts)).toBe('Team-190/xrp-alice');
    const create = f.calls.find((c) => c[0] === 'createUsingTemplate')![1];
    expect(create).toMatchObject({ private: true, name: 'xrp-alice', owner: 'Team-190' });
    expect(ownerIdFromDescription(create.description as string)).toBe(42);
    expect(f.names()).not.toContain('update');
    expect(f.calls.find((c) => c[0] === 'addCollaborator')![1]).toMatchObject({ username: 'Alice', permission: 'push' });
    expect(f.calls.find((c) => c[0] === 'replaceAllTopics')![1].names).toEqual(['training', 'training-student']);
  });

  it('refuses a repo that belongs to another account', async () => {
    const f = fakeOctokit({ description: studentRepoDescription('alice', 7) });
    await expect(ensureStudentRepoWith(f.gh, opts)).rejects.toMatchObject({ statusCode: 409 });
    expect(f.names()).not.toContain('addCollaborator');
  });

  it('stamps an old unstamped repo', async () => {
    const f = fakeOctokit({ description: "alice's training code (managed by frc190code.com)" });
    await ensureStudentRepoWith(f.gh, opts);
    expect(ownerIdFromDescription(f.calls.find((c) => c[0] === 'update')![1].description as string)).toBe(42);
  });

  it('removes anyone else added to the repo, and their invitations', async () => {
    const f = fakeOctokit({ description: studentRepoDescription('alice', 42) }, ['alice', 'bob'], [
      { id: 1, login: 'alice' },
      { id: 2, login: 'carol' },
    ]);
    await ensureStudentRepoWith(f.gh, opts);
    expect(f.calls.filter((c) => c[0] === 'removeCollaborator').map((c) => c[1].username)).toEqual(['bob']);
    expect(f.calls.filter((c) => c[0] === 'deleteInvitation').map((c) => c[1].invitation_id)).toEqual([2]);
  });

  it('warns when the org lets members see every repo', () => {
    expect(orgPrivacyWarnings({ default_repository_permission: 'none', members_can_fork_private_repositories: false })).toEqual([]);
    expect(orgPrivacyWarnings({ default_repository_permission: 'read', members_can_fork_private_repositories: true })).toHaveLength(2);
    expect(privacyNote('Team-190', 'frc-190-training', ['x'])).toContain("Students can see each other's work");
    expect(privacyNote('Team-190', 'frc-190-training', [])).toContain('private');
    expect(privacyNote('Team-190', 'frc-190-training', undefined)).toContain("Can't check");
  });
});

describe('App permissions', () => {
  it('lists permissions the installation lacks or has too low', () => {
    const all = { administration: 'write', contents: 'write', members: 'read', metadata: 'read', organization_administration: 'read' };
    expect(missingPermissions({ ...all, pull_requests: 'write' })).toEqual([]);
    expect(missingPermissions(all)).toEqual(['pull_requests: write']);
    expect(missingPermissions({ ...all, pull_requests: 'read', contents: 'admin' })).toEqual(['pull_requests: write']);
    expect(permissionsNote('Team-190', 'app', [])).toBe('');
    expect(permissionsNote('Team-190', 'app', ['pull_requests: write'])).toContain('settings/apps/app/permissions');
  });
});

