import fs from 'node:fs';
import path from 'node:path';

/** `blocks`: extra `#student` block ids the lesson covers (code shared between robots), so `TODO(<block>)` finds its lesson. */
export type Lesson = { id: string; doc: string; blocks?: string[]; unit?: string };
/**
 * A training course: one folder (`folder`, the course id) in every student's one repo
 * (repos.json `studentPrefix` + login) and in the template (repos.json `template`).
 */
export type Course = {
  id: string;
  title: string;
  folder: string;
  lessons: Lesson[];
};

/**
 * The generated repos (training-templates repos.json): `template` every student repo is made
 * from, `solutions` (mentors only), `studentPrefix` + login = a student's repo, and `source` the
 * training-templates repo every snapshot is computed from.
 */
export type Repos = { template: string; solutions: string; studentPrefix: string; source: string };

/** The training-templates checkout: <TRAINING_DIR>/templates (the site's submodule, or the image's copy). */
export function templatesDir(trainingDir: string): string {
  return path.join(trainingDir, 'templates');
}

export function loadRepos(trainingDir: string): Repos {
  const file = path.join(templatesDir(trainingDir), 'repos.json');
  const raw = fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, 'utf8')) as Partial<Repos>) : {};
  return {
    template: raw.template ?? 'Team-190/training-student',
    solutions: raw.solutions ?? 'Team-190/training-solutions',
    studentPrefix: raw.studentPrefix ?? 'student-',
    source: raw.source ?? 'Team-190/training-templates',
  };
}

/** Reads every courses/<course>/course.json in training-templates: the same files the docs and template build use. */
export function loadCourses(trainingDir: string): Map<string, Course> {
  const courses = new Map<string, Course>();
  const dir = path.join(templatesDir(trainingDir), 'courses');
  if (!fs.existsSync(dir)) return courses;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name, 'course.json');
    if (!entry.isDirectory() || !fs.existsSync(file)) continue;
    const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
    courses.set(entry.name, { id: entry.name, title: raw.title, folder: entry.name, lessons: raw.lessons });
  }
  return courses;
}

/** Branch in the template repo holding one course folder at the start of a lesson. */
export function snapshotBranch(course: Pick<Course, 'id'>, lessonId: string): string {
  return `snapshots/${course.id}/${lessonId}-start`;
}

/** A student's one repo (every course is a folder in it), without the org. */
export function studentRepoName(repos: Pick<Repos, 'studentPrefix'>, login: string): string {
  return `${repos.studentPrefix}${login.toLowerCase()}`;
}

/** The login a student repo belongs to, or undefined if the name isn't a student repo. */
export function loginOfRepo(repos: Pick<Repos, 'studentPrefix'>, repoName: string): string | undefined {
  const name = repoName.toLowerCase();
  const prefix = repos.studentPrefix.toLowerCase();
  return name.startsWith(prefix) && name.length > prefix.length ? name.slice(prefix.length) : undefined;
}
