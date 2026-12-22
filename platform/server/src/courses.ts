import fs from 'node:fs';
import path from 'node:path';

/** `blocks`: extra `#student` block ids the lesson covers (code shared between robots), so `TODO(<block>)` finds its lesson. */
export type Lesson = { id: string; doc: string; blocks?: string[]; unit?: string };
export type Course = {
  id: string;
  title: string;
  templateRepo: string;
  studentRepoPrefix: string;
  lessons: Lesson[];
};

/** Reads training/<course>/course.json files: the same files the docs and template build use. */
export function loadCourses(trainingDir: string): Map<string, Course> {
  const courses = new Map<string, Course>();
  for (const entry of fs.readdirSync(trainingDir, { withFileTypes: true })) {
    const file = path.join(trainingDir, entry.name, 'course.json');
    if (!entry.isDirectory() || !fs.existsSync(file)) continue;
    const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
    courses.set(entry.name, {
      id: entry.name,
      title: raw.title,
      templateRepo: raw.templateRepo,
      studentRepoPrefix: raw.studentRepoPrefix,
      lessons: raw.lessons,
    });
  }
  return courses;
}

/** Branch in the template repo holding the generated start state of a lesson. */
export function snapshotBranch(lessonId: string): string {
  return `snapshots/${lessonId}-start`;
}

export function studentRepoName(course: Course, login: string): string {
  return `${course.studentRepoPrefix}${login.toLowerCase()}`;
}
