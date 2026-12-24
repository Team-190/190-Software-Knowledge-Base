import fs from 'node:fs';
import path from 'node:path';
import { templatesDir, type Course } from './courses.js';
import type { PathPolicy } from './paths.js';

/** One of the team's real robot repos, from training/team-repos.json. */
export type TeamRepo = {
  id: string;
  /** owner/name on GitHub. */
  repo: string;
  title: string;
  description?: string;
  mainClass: string;
  /** JDK major version its Gradle and javac run on (the runner image has 17 and the toolchain's). */
  java: number;
  simTask: string;
};

/**
 * Something the IDE can open. A course is a training track (a folder in the student's own private
 * repo made from the template); a team project is a Team-190 robot repo, worked on in a branch of its own.
 */
export type Project =
  | { kind: 'course'; id: string; title: string; course: Course; mainClass: string; simTask: string; runtime: Runtime; java?: undefined; policy: PathPolicy }
  | { kind: 'team'; id: string; title: string; team: TeamRepo; mainClass: string; simTask: string; runtime: 'robot'; java: number; policy: PathPolicy };

/** A robot project (built, then simulated) or a plain Java program (course.json "runtime": "java", run in a terminal). */
export type Runtime = 'robot' | 'java';

export type TeamRepos = { branchPrefix: string; repos: Map<string, TeamRepo> };

export function loadTeamRepos(trainingDir: string): TeamRepos {
  const file = path.join(trainingDir, 'team-repos.json');
  if (!fs.existsSync(file)) return { branchPrefix: 'students/', repos: new Map() };
  const raw = JSON.parse(fs.readFileSync(file, 'utf8')) as { branchPrefix?: string; repos: TeamRepo[] };
  const repos = new Map<string, TeamRepo>();
  for (const r of raw.repos) {
    if (!/^team-[a-z0-9-]+$/.test(r.id)) throw new Error(`team-repos.json: id ${r.id} must look like team-<name>`);
    repos.set(r.id, r);
  }
  return { branchPrefix: raw.branchPrefix ?? 'students/', repos };
}

/** The branch a student works on in a team repo. */
export function teamBranch(teamRepos: TeamRepos, login: string): string {
  return `${teamRepos.branchPrefix}${login.toLowerCase()}`;
}

/** Reads a course.json's runtime fields (Main class, sim task, robot or plain Java) that courses.ts doesn't keep. */
export function courseRuntime(trainingDir: string, id: string): { mainClass: string; simTask: string; runtime: Runtime } {
  try {
    const raw = JSON.parse(fs.readFileSync(path.join(templatesDir(trainingDir), 'courses', id, 'course.json'), 'utf8')) as { mainClass?: string; runtime?: string };
    return { mainClass: raw.mainClass ?? 'first.Main', simTask: 'run', runtime: raw.runtime === 'java' ? 'java' : 'robot' };
  } catch {
    return { mainClass: 'first.Main', simTask: 'run', runtime: 'robot' };
  }
}

export function loadProjects(trainingDir: string, courses: Map<string, Course>, teamRepos: TeamRepos): Map<string, Project> {
  const projects = new Map<string, Project>();
  for (const c of courses.values()) {
    projects.set(c.id, { kind: 'course', id: c.id, title: c.title, course: c, policy: 'course', ...courseRuntime(trainingDir, c.id) });
  }
  for (const t of teamRepos.repos.values()) {
    projects.set(t.id, { kind: 'team', id: t.id, title: t.title, team: t, mainClass: t.mainClass, simTask: t.simTask, runtime: 'robot', java: t.java, policy: 'team' });
  }
  return projects;
}
