import fs from 'node:fs/promises';
import path from 'node:path';

/**
 * "Check my lesson": each lesson's JUnit tests carry the lesson id as a tag, and the course's
 * build.gradle runs only those with `./gradlew test -Plesson=<id>` (shared/test-support in Team-190/training-templates,
 * scripts/training.mjs `tests`). Here: reading the results, and the student's progress file.
 */

export type LessonTestResult = { name: string; ok: boolean; message?: string };
export type LessonCheck = {
  /** The tests compiled and ran (false: a compile error, see the diagnostics). */
  ran: boolean;
  /** Every test passed (and there was at least one). */
  ok: boolean;
  tests: LessonTestResult[];
};

const unescape = (s: string) =>
  s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCharCode(Number(n)))
    .replace(/&amp;/g, '&');

/** Parses one JUnit XML report (Gradle's build/test-results/test/TEST-*.xml). */
export function parseJUnitXml(xml: string): LessonTestResult[] {
  const out: LessonTestResult[] = [];
  for (const m of xml.matchAll(/<testcase\b[^>]*?\bname="([^"]*)"[^>]*?(?:\/>|>([\s\S]*?)<\/testcase>)/g)) {
    const failure = /<(?:failure|error)\b[^>]*?message="([^"]*)"/.exec(m[2] ?? '');
    const failed = failure !== null || /<(?:failure|error)\b/.test(m[2] ?? '');
    const skipped = /<skipped\b/.test(m[2] ?? '');
    if (skipped) continue;
    // The assertion message, without JUnit's " ==> expected: <..> but was: <..>" tail.
    const message = failure ? unescape(failure[1]).replace(/^[\w.]+(?:Error|Exception): /, '').replace(/ ==> expected:[\s\S]*$/, '') : undefined;
    out.push({ name: unescape(m[1]), ok: !failed, ...(failed ? { message: message || 'failed' } : {}) });
  }
  return out;
}

/** Reads every report in `<workspace>/build/test-results/test`. */
export async function readLessonResults(workspace: string): Promise<LessonTestResult[] | undefined> {
  const dir = path.join(workspace, 'build', 'test-results', 'test');
  let files: string[];
  try {
    files = (await fs.readdir(dir)).filter((f) => f.endsWith('.xml')).sort();
  } catch {
    return undefined;
  }
  const out: LessonTestResult[] = [];
  for (const f of files) out.push(...parseJUnitXml(await fs.readFile(path.join(dir, f), 'utf8')));
  return out;
}

/** `.frc190/progress.json` in the student's repo: the lessons whose check passed, and when. */
export type Progress = { $comment?: string; passed: Record<string, string> };
export const PROGRESS_PATH = '.frc190/progress.json';

/** The progress file with `lesson` marked passed at `when` (ISO time). */
export function markPassed(current: string | undefined, lesson: string, when: string): string {
  let progress: Progress = { passed: {} };
  try {
    const parsed = JSON.parse(current ?? '');
    if (parsed && typeof parsed.passed === 'object' && parsed.passed) progress = { passed: { ...parsed.passed } };
  } catch {
    // missing or unreadable: start over
  }
  progress.passed[lesson] = when;
  const sorted = Object.fromEntries(Object.entries(progress.passed).sort(([a], [b]) => a.localeCompare(b)));
  return (
    JSON.stringify(
      { $comment: 'Written by the training server when Check my lesson passes. The lesson list shows these with a check mark.', passed: sorted },
      null,
      2,
    ) + '\n'
  );
}
