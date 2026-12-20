#!/usr/bin/env node
// Training project tooling. Run from the repo root via `npm run training -- <command>`.
//
// Each course in training/<course>/ is a sequence of lesson snapshots:
//   base/                      the code students start the first coding lesson with
//                              (course.json "baseLayers" lists shared dirs under training/ that
//                              are laid down first, e.g. "shared/frc-base" for every season track)
//   lessons/<id>/files/**      files that lesson adds or replaces (whole files)
//   lessons/<id>/delete.txt    optional: paths that lesson removes, one per line
// Snapshot N = base + every lesson overlay up to and including N. The *start* of lesson N is
// snapshot N-1. Toolchain files (build.gradle, settings.gradle, gradle wrapper, vendordeps) are
// never stored per lesson; they are stamped from training/toolchain.json into every snapshot so
// a WPILib upgrade is a one-file change.
//
// Commands:
//   build [course...]          generate snapshots into training/.generated/<course>/<NN-start|NN-end>/
//   check [course...]          build, then compile every snapshot with Gradle
//   tests [course...]          for courses with "tests": true, run the per-lesson JUnit tests (tagged
//                              with the lesson id) on every snapshot: at <lesson>-start, every
//                              earlier lesson's tests pass and that lesson's own tests fail; at
//                              final, all pass; and every other correct answer in
//                              <course>/alternates/<lesson>/*.patch (a diff against the finished
//                              code) passes its lesson's tests. Lists the lessons with no tests yet.
//   libraries [course...]      download every library the courses need (CI fills its Gradle cache with it)
//   sim-check [course...] [--all]
//                              build, then run tools/sim-smoke.mjs on the snapshots students
//                              simulate: the first lesson's start, the start of every lesson right
//                              after one that says to simulate, and the finished code (overlay
//                              courses: every snapshot after the first lesson; --all: every
//                              snapshot). Fails if the robot program throws or quits.
//   sync-vendordeps            download vendordep JSONs listed in toolchain.json
//   bump <wpilibVersion> [--year <wpilibYear>]
//                              update toolchain.json, re-sync vendordeps, then check
//   publish <course> [--remote <git-url>] [--dry-run]
//                              force-push every snapshot to the course's template repo:
//                              main = first lesson's start, snapshots/<lesson>-start = each lesson.
//                              The full solution goes only to course.json "solutionsRepo"
//                              (mentors-only), never to the template repo students can read.
//                              Branch `toolchain` = only the toolchain files + .frc190/toolchain.json,
//                              which the server uses to open update PRs on existing student repos.
//   list                       print courses and lessons
//   gompeilib                  build the pinned GompeiLib (toolchain.json "gompeilib") into
//                              training/.generated/maven and write shared/vendordeps/GompeiLib.json
//   bump-gompeilib <commit>    re-pin GompeiLib to <commit>, rebuild it, then check every course
//   pages [course...] [--check]
//                              write one docs page per lesson from training/<course>/lessons.yml;
//                              --check writes nothing and fails on invalid lessons,
//                              unresolved API references, or out-of-date pages
//   snippets [path] [--verbose]
//                              compile and run every runnable snippet (```java run) in docs/ the way
//                              the site does; fails on one that doesn't do what it should
//   apidocs                    javadoc every library students use (pinned versions) into
//                              training/.generated/apidocs, plus one search index (index.json)

import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const TRAINING_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SHARED_DIR = path.join(TRAINING_DIR, 'shared');
const OUT_DIR = path.join(TRAINING_DIR, '.generated');
const TOOLCHAIN_PATH = path.join(TRAINING_DIR, 'toolchain.json');

const MAVEN_DIR = path.join(OUT_DIR, 'maven');
const GOMPEILIB_INIT = path.join(SHARED_DIR, 'gradle', 'local-maven.init.gradle');

const REGION_LINE = /^\s*\/\/\s*#(end)?region\b.*$/;

export function readToolchain() {
  return JSON.parse(fs.readFileSync(TOOLCHAIN_PATH, 'utf8'));
}

export function listCourses() {
  return fs
    .readdirSync(TRAINING_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory() && fs.existsSync(path.join(TRAINING_DIR, d.name, 'course.json')))
    .map((d) => d.name)
    .sort();
}

export function readCourse(courseId) {
  const course = JSON.parse(fs.readFileSync(path.join(TRAINING_DIR, courseId, 'course.json'), 'utf8'));
  course.id = courseId;
  course.dir = path.join(TRAINING_DIR, courseId);
  return course;
}

function walk(dir, rel = '') {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const relPath = path.posix.join(rel, entry.name);
    if (entry.isDirectory()) out.push(...walk(path.join(dir, entry.name), relPath));
    else out.push(relPath);
  }
  return out;
}

/** Strip `// #region` / `// #endregion` marker lines used by the docs snippet extractor. */
const STUDENT_START = /^(\s*)\/\/\s*#student\s+(\S+)\s*(.*)$/;
const STUDENT_ELSE = /^\s*\/\/\s*#else\s*$/;
const STUDENT_END = /^\s*\/\/\s*#endstudent\b/;

/**
 * Student blocks: code a student writes in one lesson.
 *
 *   // #student <lesson-id> <hint shown in the TODO>
 *   ...the real code...
 *   // #else
 *   // ...optional placeholder, written commented out, used while the block is a TODO...
 *   // #endstudent
 *
 * `stub(lessonId)` decides per block: true -> replace with a TODO comment plus the placeholder (or
 * a `throw new UnsupportedOperationException` if there is none); false -> keep the real code. Marker
 * lines are always removed. Returns { text, ids } where ids lists every block's lesson id.
 */
export function applyStudentBlocks(text, stub) {
  const lines = text.split('\n');
  const out = [];
  const ids = [];
  for (let i = 0; i < lines.length; i++) {
    const m = STUDENT_START.exec(lines[i]);
    if (!m) {
      out.push(lines[i]);
      continue;
    }
    const [, indent, id, hint] = m;
    ids.push(id);
    const real = [];
    const placeholder = [];
    let inElse = false;
    let hasElse = false;
    let j = i + 1;
    for (; j < lines.length && !STUDENT_END.test(lines[j]); j++) {
      if (STUDENT_START.test(lines[j])) throw new Error(`nested #student block at line ${j + 1}`);
      if (STUDENT_ELSE.test(lines[j])) inElse = hasElse = true;
      else (inElse ? placeholder : real).push(lines[j]);
    }
    if (j >= lines.length) throw new Error(`#student ${id} (line ${i + 1}) is never closed`);
    if (stub(id)) {
      out.push(`${indent}// TODO(${id}): ${hint || 'write this part (see the lesson)'}`);
      if (hasElse) out.push(...placeholder.map((l) => l.replace(/^(\s*)\/\/ ?/, '$1')));
      else out.push(`${indent}throw new UnsupportedOperationException("TODO(${id})");`);
    } else {
      out.push(...real);
    }
    i = j;
  }
  return { text: out.join('\n'), ids };
}

export function stripRegionMarkers(text) {
  return text
    .split('\n')
    .filter((line) => !REGION_LINE.test(line))
    .join('\n');
}

function stamp(text, toolchain, course) {
  const libraries = (course.libraries ?? [])
    .flatMap((name) => {
      const lib = toolchain.libraries?.[name];
      if (!lib) throw new Error(`${course.id}: library ${name} isn't in toolchain.json "libraries"`);
      return lib.artifacts.map((a) => `    implementation '${a}:${lib.version}'`);
    })
    .join('\n');
  return text
    .replaceAll('{{LIBRARIES}}', libraries)
    .replaceAll('{{WPILIB_VERSION}}', toolchain.wpilib.version)
    .replaceAll('{{WPILIB_YEAR}}', toolchain.wpilib.year)
    .replaceAll('{{JAVA_VERSION}}', String(toolchain.wpilib.java))
    .replaceAll('{{MAIN_CLASS}}', course.mainClass);
}

/** Files every snapshot gets from the toolchain, as { relPath: Buffer|string }. */
function toolchainFiles(toolchain, course) {
  const files = {};
  const projectDir = path.join(SHARED_DIR, 'project');
  for (const rel of walk(projectDir)) {
    const buf = fs.readFileSync(path.join(projectDir, rel));
    files[rel] = rel.endsWith('.jar') ? buf : stamp(buf.toString('utf8'), toolchain, course);
  }
  files['gradle/wrapper/gradle-wrapper.properties'] = String(files['gradle/wrapper/gradle-wrapper.properties']).replace(
    /gradle-[\d.]+-bin\.zip/,
    `gradle-${toolchain.wpilib.gradle}-bin.zip`,
  );
  files['build.gradle'] = stamp(
    fs.readFileSync(path.join(SHARED_DIR, 'templates', course.gradleTemplate), 'utf8'),
    toolchain,
    course,
  );
  files['.wpilib/wpilib_preferences.json'] =
    JSON.stringify(
      { enableCppIntellisense: false, currentLanguage: 'java', projectYear: toolchain.wpilib.year, teamNumber: 190 },
      null,
      2,
    ) + '\n';
  // Courses with per-lesson tests ("tests": true) get the shared test helpers (LessonTest, SimRobot, ...).
  if (course.tests) {
    const supportDir = path.join(TRAINING_DIR, 'shared', 'test-support');
    for (const rel of walk(supportDir)) files[rel] = fs.readFileSync(path.join(supportDir, rel), 'utf8');
  }
  for (const dep of course.vendordeps ?? []) {
    const src = path.join(SHARED_DIR, 'vendordeps', `${dep}.json`);
    if (!fs.existsSync(src)) throw new Error(`Vendordep ${dep} missing; run \`npm run training -- sync-vendordeps\``);
    files[`vendordeps/${dep}.json`] = fs.readFileSync(src, 'utf8');
  }
  files[STAMP_PATH] = JSON.stringify(toolchainStamp(files, toolchain), null, 2) + '\n';
  return files;
}

/** Where every snapshot (and so every student repo) records which toolchain it's on. */
export const STAMP_PATH = '.frc190/toolchain.json';

/**
 * Which toolchain a set of toolchain files is: the training server compares a student repo's stamp
 * with the template's `toolchain` branch and opens a PR when the fingerprints differ.
 */
export function toolchainStamp(files, toolchain) {
  const hash = crypto.createHash('sha256');
  for (const rel of Object.keys(files).filter((r) => r !== STAMP_PATH).sort()) {
    hash.update(rel).update('\0').update(files[rel]).update('\0');
  }
  const vendordeps = {};
  for (const [rel, content] of Object.entries(files)) {
    const m = /^vendordeps\/(.+)\.json$/.exec(rel);
    if (m) vendordeps[m[1]] = JSON.parse(String(content)).version ?? null;
  }
  return {
    $comment: 'Written by the training tooling. The training server opens a PR on your repo when the course toolchain changes.',
    fingerprint: hash.digest('hex'),
    wpilib: toolchain.wpilib.version,
    java: toolchain.wpilib.java,
    gradle: toolchain.wpilib.gradle,
    gompeilib: toolchain.gompeilib?.commit?.slice(0, 12) ?? null,
    vendordeps: Object.fromEntries(Object.entries(vendordeps).sort()),
  };
}

/**
 * Returns the ordered list of snapshots for a course:
 * [{ name: '04-making-it-move-start', lesson, files: Map<relPath, content> }, ...end]
 */
export function computeSnapshots(course, toolchain = readToolchain()) {
  if (course.source) return computeStubbedSnapshots(course, toolchain);
  const current = new Map();
  const layers = [...(course.baseLayers ?? []).map((l) => path.join(TRAINING_DIR, l)), path.join(course.dir, 'base')];
  for (const layer of layers) {
    for (const rel of walk(layer)) current.set(rel, fs.readFileSync(path.join(layer, rel), 'utf8'));
  }
  const snapshots = [];
  const tc = toolchainFiles(toolchain, course);
  // Overlay files may mark the code their lesson teaches with `// #student <lesson>` blocks. A
  // lesson's start applies its own overlay with those blocks stubbed (TODO + hint), so students get
  // the scaffolding but never the answer; every later snapshot uses the real code.
  const render = (rel, content, stub) =>
    stripRegionMarkers(rel.endsWith('.java') ? applyStudentBlocks(content, stub).text : content);
  const freeze = (state, stub = () => false) => {
    const files = new Map();
    for (const [rel, content] of state) files.set(rel, render(rel, content, stub));
    for (const [rel, content] of Object.entries(tc)) files.set(rel, content);
    return files;
  };
  for (const lesson of course.lessons) {
    const lessonDir = path.join(course.dir, 'lessons', lesson.id);
    const overlay = walk(path.join(lessonDir, 'files')).map((rel) => [rel, fs.readFileSync(path.join(lessonDir, 'files', rel), 'utf8')]);
    const blockIds = overlay.flatMap(([rel, c]) => (rel.endsWith('.java') ? applyStudentBlocks(c, () => false).ids : []));
    const foreign = blockIds.filter((id) => id !== lesson.id);
    if (foreign.length) throw new Error(`${course.id}/${lesson.id}: overlay has #student blocks for other lessons: ${foreign.join(', ')}`);
    const deleteList = path.join(lessonDir, 'delete.txt');
    const deletes = fs.existsSync(deleteList)
      ? fs.readFileSync(deleteList, 'utf8').split('\n').map((s) => s.trim()).filter(Boolean)
      : [];
    const next = new Map(current);
    for (const rel of deletes) next.delete(rel);
    for (const [rel, content] of overlay) next.set(rel, content);
    snapshots.push({
      name: `${lesson.id}-start`,
      lesson: lesson.id,
      files: blockIds.length ? freeze(next, (id) => id === lesson.id) : freeze(current),
    });
    current.clear();
    for (const [rel, content] of next) current.set(rel, content);
  }
  snapshots.push({ name: 'final', lesson: null, files: freeze(current) });
  return snapshots;
}

/**
 * Courses with "source": "<dir>" start every lesson from the complete project in <dir>. The start of
 * lesson k is that project with every student block for lesson k or later turned into a TODO, so
 * the project always compiles and students only ever write the part the lesson teaches.
 */
function computeStubbedSnapshots(course, toolchain) {
  // A lesson un-stubs its own blocks plus any shared blocks it lists ("blocks": [...]), so shared code
  // (subsystems/shared, commands/shared) can use course-neutral ids like "shared-turret-aim".
  const order = new Map(course.lessons.flatMap((l, i) => [[l.id, i], ...(l.blocks ?? []).map((b) => [b, i])]));
  const sourceDir = path.join(course.dir, course.source);
  const sources = new Map(walk(sourceDir).map((rel) => [rel, fs.readFileSync(path.join(sourceDir, rel))]));
  const seen = new Set();
  const tc = toolchainFiles(toolchain, course);
  const freeze = (k) => {
    const files = new Map();
    for (const [rel, buf] of sources) {
      if (!/\.(java|json|md|txt|path|auto|chor|traj)$/.test(rel)) {
        files.set(rel, buf);
        continue;
      }
      const { text, ids } = applyStudentBlocks(buf.toString('utf8'), (id) => {
        if (!order.has(id)) throw new Error(`${rel}: #student ${id} isn't a lesson in ${course.id}/course.json`);
        return order.get(id) >= k;
      });
      ids.forEach((id) => seen.add(id));
      files.set(rel, stripRegionMarkers(text));
    }
    for (const [rel, content] of Object.entries(tc)) files.set(rel, content);
    return files;
  };
  const snapshots = course.lessons.map((l, k) => ({ name: `${l.id}-start`, lesson: l.id, files: freeze(k) }));
  snapshots.push({ name: 'final', lesson: null, files: freeze(course.lessons.length) });
  const empty = course.lessons
    .filter((l) => ![l.id, ...(l.blocks ?? [])].some((b) => seen.has(b)) && !l.conceptOnly)
    .map((l) => l.id);
  if (empty.length) throw new Error(`${course.id}: lessons with no #student block (mark "conceptOnly": true if intended): ${empty.join(', ')}`);
  return snapshots;
}

function writeSnapshot(dir, files) {
  fs.rmSync(dir, { recursive: true, force: true });
  for (const [rel, content] of files) {
    const dest = path.join(dir, rel);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, content);
  }
  for (const exe of ['gradlew']) {
    const p = path.join(dir, exe);
    if (fs.existsSync(p)) fs.chmodSync(p, 0o755);
  }
}

function build(courseIds) {
  const toolchain = readToolchain();
  const built = [];
  for (const id of courseIds) {
    const course = readCourse(id);
    fs.rmSync(path.join(OUT_DIR, id), { recursive: true, force: true }); // no stale lessons
    for (const snap of computeSnapshots(course, toolchain)) {
      const dir = path.join(OUT_DIR, id, snap.name);
      writeSnapshot(dir, snap.files);
      built.push({ course: id, name: snap.name, dir });
    }
    console.log(`built ${id}: ${course.lessons.length} lessons -> ${path.relative(process.cwd(), path.join(OUT_DIR, id))}`);
  }
  return built;
}

function check(courseIds) {
  const failures = [];
  // Snapshots of one course differ only in a few source files, so compile them all in one Gradle
  // workspace per course, swapping in each snapshot's src/: Gradle hashes inputs, so only changed
  // classes (and their dependents) recompile. Much faster than a clean build per snapshot.
  const workspaces = new Map();
  for (const snap of build(courseIds)) {
    let work = workspaces.get(snap.course);
    if (!work) {
      work = path.join(OUT_DIR, '.check', snap.course);
      fs.rmSync(work, { recursive: true, force: true });
      fs.mkdirSync(path.dirname(work), { recursive: true });
      fs.cpSync(snap.dir, work, { recursive: true });
      workspaces.set(snap.course, work);
    } else {
      // build.gradle, vendordeps etc. are identical across a course's snapshots; only src changes.
      fs.rmSync(path.join(work, 'src'), { recursive: true, force: true });
      fs.cpSync(path.join(snap.dir, 'src'), path.join(work, 'src'), { recursive: true });
    }
    process.stdout.write(`compile ${snap.course}/${snap.name} ... `);
    try {
      // The init script adds training/.generated/maven, so courses resolve the locally built,
      // pinned GompeiLib before it's published to frc190code.com/maven.
      execFileSync('./gradlew', ['-I', GOMPEILIB_INIT, 'compileJava', '--quiet', '--console=plain'], {
        cwd: work,
        stdio: 'pipe',
        env: { ...process.env, FRC190_LOCAL_MAVEN: MAVEN_DIR },
      });
      console.log('ok');
    } catch (err) {
      console.log('FAILED');
      console.log(String(err.stdout ?? '') + String(err.stderr ?? ''));
      failures.push(`${snap.course}/${snap.name}`);
    }
  }
  if (failures.length) {
    console.error(`\n${failures.length} snapshot(s) failed to compile:\n  ${failures.join('\n  ')}`);
    process.exit(1);
  }
  console.log('\nall snapshots compile');
}

/** The lessons that have tests: every `@Tag("<lesson id>")` under the course's src/test. */
function testedLessons(course) {
  const dir = path.join(course.dir, course.source ?? 'final-src', 'src/test/java');
  const ids = new Set(course.lessons.map((l) => l.id));
  const tagged = new Set();
  for (const rel of walk(dir).filter((r) => r.endsWith('.java'))) {
    for (const m of fs.readFileSync(path.join(dir, rel), 'utf8').matchAll(/@Tag\("([^"]+)"\)/g)) {
      if (!ids.has(m[1])) throw new Error(`${course.id}: ${rel} is tagged ${m[1]}, which isn't a lesson in course.json`);
      tagged.add(m[1]);
    }
  }
  return tagged;
}

const testedCache = new Map();
/** {@link testedLessons}, read once per course. */
function testedLessonsCached(course) {
  if (!testedCache.has(course.id)) testedCache.set(course.id, testedLessons(course));
  return testedCache.get(course.id);
}

/** Runs `./gradlew test` for a JUnit tag expression; returns { compiled, passed, failed, failures }. */
function runTagged(work, tagExpr) {
  const results = path.join(work, 'build/test-results/test');
  fs.rmSync(results, { recursive: true, force: true });
  let output = '';
  try {
    execFileSync('./gradlew', ['-I', GOMPEILIB_INIT, 'test', `-Plesson=${tagExpr}`, '--console=plain', '--quiet'], {
      cwd: work,
      stdio: 'pipe',
      env: { ...process.env, FRC190_LOCAL_MAVEN: MAVEN_DIR },
    });
  } catch (err) {
    output = String(err.stdout ?? '') + String(err.stderr ?? '');
  }
  const out = { compiled: fs.existsSync(results), passed: 0, failed: 0, failures: [], output };
  for (const f of out.compiled ? fs.readdirSync(results).filter((f) => f.endsWith('.xml')) : []) {
    const xml = fs.readFileSync(path.join(results, f), 'utf8');
    for (const m of xml.matchAll(/<testcase name="([^"]*)"[^>]*?(?:\/>|>([\s\S]*?)<\/testcase>)/g)) {
      if (/<(failure|error)\b/.test(m[2] ?? '')) {
        out.failed++;
        out.failures.push(m[1].replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&'));
      } else out.passed++;
    }
  }
  return out;
}

/**
 * Per-lesson tests: at each <lesson>-start snapshot, the tests of every earlier lesson must pass (so
 * a lesson never needs later code) and the lesson's own tests must fail (so they test what the
 * student writes); at final, every test passes.
 */
function lessonTests(courseIds) {
  const problems = [];
  for (const id of courseIds) {
    const course = readCourse(id);
    if (!course.tests) continue;
    const tested = testedLessons(course);
    const untested = course.lessons.filter((l) => !l.conceptOnly && !tested.has(l.id)).map((l) => l.id);
    const work = path.join(OUT_DIR, '.tests', id);
    fs.rmSync(work, { recursive: true, force: true });
    const snaps = build([id]).filter((s) => s.course === id);
    const lastTested = Math.max(-1, ...course.lessons.map((l, i) => (tested.has(l.id) ? i : -1)));
    snaps.forEach((snap, k) => {
      const isFinal = snap.name === 'final';
      if (!isFinal && k > lastTested + 1) return; // nothing tested before or at this lesson
      if (!fs.existsSync(work)) fs.cpSync(snap.dir, work, { recursive: true });
      else {
        fs.rmSync(path.join(work, 'src'), { recursive: true, force: true });
        fs.cpSync(path.join(snap.dir, 'src'), path.join(work, 'src'), { recursive: true });
      }
      const earlier = course.lessons.slice(0, isFinal ? course.lessons.length : k).map((l) => l.id).filter((l) => tested.has(l));
      const label = `${id}/${snap.name}`;
      if (earlier.length) {
        const r = runTagged(work, earlier.join(' | '));
        if (!r.compiled || r.failed) {
          console.log(`tests ${label}: earlier lessons ... FAILED`);
          console.log(r.compiled ? r.failures.map((f) => `    ${f}`).join('\n') : r.output);
          problems.push(`${label}: earlier lessons' tests should pass`);
        } else console.log(`tests ${label}: earlier lessons ... ${r.passed} pass`);
      }
      const lesson = course.lessons[k];
      if (!isFinal && tested.has(lesson.id)) {
        const r = runTagged(work, lesson.id);
        if (!r.compiled) {
          console.log(`tests ${label}: ${lesson.id} ... DIDN'T COMPILE\n${r.output}`);
          problems.push(`${label}: tests didn't compile`);
        } else if (!r.failed) {
          console.log(`tests ${label}: ${lesson.id} ... all ${r.passed} pass before the lesson is done`);
          problems.push(`${label}: ${lesson.id}'s tests should fail at its start (they don't test the student's code)`);
        } else console.log(`tests ${label}: ${lesson.id} ... ${r.failed} of ${r.passed + r.failed} fail, as they should`);
      }
    });
    // Other correct answers (training/<course>/alternates/<lesson>/*.patch, each a diff against the
    // finished code): a lesson's tests check what the code does, so they must pass these too.
    const finalSnap = snaps.find((s) => s.name === 'final');
    const altDir = path.join(course.dir, 'alternates');
    for (const lessonId of fs.existsSync(altDir) ? fs.readdirSync(altDir).sort() : []) {
      if (!course.lessons.some((l) => l.id === lessonId)) {
        problems.push(`${id}/alternates/${lessonId}: no such lesson`);
        continue;
      }
      for (const patch of fs.readdirSync(path.join(altDir, lessonId)).filter((f) => f.endsWith('.patch')).sort()) {
        const label = `${id}/alternates/${lessonId}/${patch}`;
        fs.rmSync(path.join(work, 'src'), { recursive: true, force: true });
        fs.cpSync(path.join(finalSnap.dir, 'src'), path.join(work, 'src'), { recursive: true });
        try {
          execFileSync('git', ['apply', '-p0', path.join(altDir, lessonId, patch)], { cwd: work, stdio: 'pipe' });
        } catch (err) {
          console.log(`tests ${label} ... DOESN'T APPLY\n${String(err.stderr ?? err)}`);
          problems.push(`${label}: doesn't apply to the finished code any more`);
          continue;
        }
        const r = runTagged(work, lessonId);
        if (!r.compiled) {
          console.log(`tests ${label} ... DIDN'T COMPILE\n${r.output}`);
          problems.push(`${label}: didn't compile`);
        } else if (r.failed || !r.passed) {
          console.log(`tests ${label} ... FAILED\n${r.failures.map((f) => `    ${f}`).join('\n')}`);
          problems.push(`${label}: a correct answer written another way should pass ${lessonId}'s tests`);
        } else console.log(`tests ${label} ... ${r.passed} pass`);
      }
    }
    if (untested.length) console.log(`${id}: ${untested.length} lesson(s) have no tests yet: ${untested.join(', ')}`);
  }
  if (problems.length) {
    console.error(`\n${problems.length} problem(s):\n  ${problems.join('\n  ')}`);
    process.exit(1);
  }
  console.log('\nlesson tests ok');
}

/**
 * Download every library the courses need into the Gradle cache, for CI to save once and share.
 * Maven Central answers 429 (Too Many Requests) to GitHub's shared machines now and then. Gradle keeps
 * what it already has, so waiting and asking again gets the rest.
 */
function fetchLibraries(courseIds) {
  const init = path.join(TRAINING_DIR, 'tools', 'fetch-libraries.init.gradle');
  const finals = build(courseIds).filter((snap) => snap.name === 'final');
  for (const { course, dir } of finals) {
    const waits = [60, 120, 240, 480];
    for (;;) {
      try {
        execFileSync('./gradlew', ['-I', GOMPEILIB_INIT, '-I', init, 'compileJava', 'frc190FetchLibraries', '--console=plain'], {
          cwd: dir,
          stdio: 'pipe',
          maxBuffer: 1 << 28,
          env: { ...process.env, FRC190_LOCAL_MAVEN: MAVEN_DIR },
        });
        console.log(`libraries ${course} ... ok`);
        break;
      } catch (err) {
        const output = String(err.stdout ?? '') + String(err.stderr ?? '');
        const busy = /status code (429|5\d\d)|timed out|Connection reset/i.test(output);
        const wait = busy ? waits.shift() : undefined;
        if (!wait) {
          console.error(`libraries ${course} ... FAILED\n${output}`);
          process.exit(1);
        }
        console.warn(`libraries ${course}: the Maven server is busy; trying again in ${wait} s`);
        execFileSync('sleep', [String(wait)]);
      }
    }
  }
}

/** Lesson text that tells students to run the simulator. */
const SIMULATE_WORDS = /\bsimulat(e|ion|or)\b/i;

/**
 * Which snapshots students run in the simulator: the first lesson's start, the start of each lesson
 * that follows one telling them to simulate (that's the code they had when they did), and final.
 */
async function simSnapshots(course) {
  const names = course.lessons.map((l) => `${l.id}-start`);
  // Overlay courses (xrp, frc-foundations) are small and may start with no robot at all (XRP's first
  // lesson writes Main.startRobot), so check the code after every lesson instead.
  if (!course.source || !fs.existsSync(path.join(course.dir, 'lessons.yml'))) return [...names.slice(1), 'final'];
  const spec = await loadLessonSpec(course);
  const wanted = new Set([names[0], 'final']);
  course.lessons.forEach((l, k) => {
    const entry = spec.lessons[l.id] ?? spec.lessons[(l.blocks ?? [])[0]];
    if (entry && SIMULATE_WORDS.test(JSON.stringify(entry))) wanted.add(names[k + 1] ?? 'final');
  });
  return [...names, 'final'].filter((n) => wanted.has(n));
}

async function simCheck(courseIds, { all = false } = {}) {
  build(courseIds);
  const failures = [];
  for (const id of courseIds) {
    const course = readCourse(id);
    const snaps = all ? [...course.lessons.map((l) => `${l.id}-start`), 'final'] : await simSnapshots(course);
    // Like check(): one Gradle workspace per course, swapping in each snapshot's src/.
    const work = path.join(OUT_DIR, '.sim-check', id);
    fs.rmSync(work, { recursive: true, force: true });
    fs.mkdirSync(path.dirname(work), { recursive: true });
    fs.cpSync(path.join(OUT_DIR, id, snaps[0]), work, { recursive: true });
    for (const name of snaps) {
      fs.rmSync(path.join(work, 'src'), { recursive: true, force: true });
      fs.cpSync(path.join(OUT_DIR, id, name, 'src'), path.join(work, 'src'), { recursive: true });
      process.stdout.write(`sim ${id}/${name} ... `);
      try {
        execFileSync('node', [path.join(TRAINING_DIR, 'tools', 'sim-smoke.mjs'), work, '--auto-seconds', '5', '--teleop-seconds', '8'], {
          stdio: 'pipe',
          timeout: 15 * 60 * 1000,
        });
        console.log('ok');
      } catch (err) {
        console.log('FAILED');
        console.log(String(err.stdout ?? '') + String(err.stderr ?? ''));
        failures.push(`${id}/${name}`);
      }
    }
  }
  if (failures.length) {
    console.error(`\n${failures.length} snapshot(s) crashed in simulation:\n  ${failures.join('\n  ')}`);
    process.exit(1);
  }
  console.log('\nall simulated snapshots run');
}

async function syncVendordeps() {
  const toolchain = readToolchain();
  const dir = path.join(SHARED_DIR, 'vendordeps');
  fs.mkdirSync(dir, { recursive: true });
  for (const [name, spec] of Object.entries(toolchain.vendordeps)) {
    const url =
      spec.source === 'allwpilib'
        ? `https://raw.githubusercontent.com/wpilibsuite/allwpilib/v${toolchain.wpilib.version}/${spec.path}`
        : spec.source === 'github'
          ? `https://raw.githubusercontent.com/${spec.repo}/${spec.ref}/${spec.path}`
          : spec.url;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${name}: HTTP ${res.status} from ${url}`);
    const json = await res.json();
    if (spec.version && json.version !== spec.version) {
      console.warn(`warning: ${name} resolved to ${json.version}, toolchain.json says ${spec.version}`);
    }
    fs.writeFileSync(path.join(dir, `${name}.json`), JSON.stringify(json, null, 2) + '\n');
    console.log(`${name} ${json.version}`);
  }
}

/** GompeiLib's version string: the pinned commit, so every build of a given pin is identical. */
export function gompeilibVersion(toolchain = readToolchain()) {
  return `git-${toolchain.gompeilib.commit.slice(0, 12)}`;
}

function buildGompeilib() {
  const toolchain = readToolchain();
  const g = toolchain.gompeilib;
  const version = gompeilibVersion(toolchain);
  const src = path.join(OUT_DIR, 'gompeilib-src');
  const run = (cmd, args, cwd) => execFileSync(cmd, args, { cwd, stdio: 'inherit' });
  if (!fs.existsSync(path.join(src, '.git'))) {
    fs.mkdirSync(src, { recursive: true });
    run('git', ['init', '--quiet'], src);
    run('git', ['remote', 'add', 'origin', `https://github.com/${g.repo}.git`], src);
  }
  run('git', ['fetch', '--quiet', '--depth', '1', 'origin', g.commit], src);
  run('git', ['checkout', '--quiet', '--force', 'FETCH_HEAD'], src);
  const libDir = path.join(src, g.path);
  fs.chmodSync(path.join(libDir, 'gradlew'), 0o755);
  // publishToMavenLocal honors maven.repo.local, so this writes a plain static Maven layout. The init
  // script adds a -sources.jar, so IDEs (and the web IDE's language server) show GompeiLib's code.
  const sourcesInit = path.join(SHARED_DIR, 'gradle', 'sources-jar.init.gradle');
  const publish = ['-I', sourcesInit, 'publishToMavenLocal', '-x', 'test', '--quiet', `-PreleaseVersion=${version}`, `-Dmaven.repo.local=${MAVEN_DIR}`];
  // A failure is usually Maven Central's 429 (Too Many Requests) when many CI jobs start with a cold
  // Gradle cache at once. Gradle keeps what it already downloaded, so later retries fetch the rest;
  // the rate limit can outlast one minute, so back off.
  const waits = [60, 180, 300];
  for (let attempt = 0; ; attempt++) {
    try {
      run('./gradlew', publish, libDir);
      break;
    } catch (err) {
      if (attempt >= waits.length) throw err;
      console.warn(`GompeiLib build failed; retrying in ${waits[attempt]} s`);
      execFileSync('sleep', [String(waits[attempt])]);
    }
  }

  const vendordep = {
    fileName: 'GompeiLib.json',
    name: 'GompeiLib',
    version,
    uuid: '6f6b3b9e-190a-4c1b-9f1e-60b1e0000190',
    wpilibYear: toolchain.wpilib.year,
    mavenUrls: [g.mavenUrl],
    jsonUrl: `${g.mavenUrl}/GompeiLib.json`,
    javaDependencies: [{ groupId: 'edu.wpi.team190', artifactId: 'gompeilib', version }],
    jniDependencies: [],
    cppDependencies: [],
  };
  const json = JSON.stringify(vendordep, null, 2) + '\n';
  fs.mkdirSync(path.join(SHARED_DIR, 'vendordeps'), { recursive: true });
  fs.writeFileSync(path.join(SHARED_DIR, 'vendordeps', 'GompeiLib.json'), json);
  fs.writeFileSync(path.join(MAVEN_DIR, 'GompeiLib.json'), json);
  console.log(`GompeiLib ${version} (${g.repo}@${g.commit.slice(0, 7)}:${g.path}) -> ${path.relative(process.cwd(), MAVEN_DIR)}`);
}

async function bumpGompeilib(commit) {
  const toolchain = readToolchain();
  toolchain.gompeilib.commit = commit;
  fs.writeFileSync(TOOLCHAIN_PATH, JSON.stringify(toolchain, null, 2) + '\n');
  buildGompeilib();
  check(listCourses());
}

const DOCS_DIR = path.join(TRAINING_DIR, '..', 'docs');
const APIREFS_DIR = path.join(TRAINING_DIR, '..', 'static', 'apirefs');
/** Each lesson's AdvantageScope layout for the IDE, published from training/<course>/ascope/ by `pages`. */
const ASCOPE_LAYOUTS_DIR = path.join(TRAINING_DIR, '..', 'static', 'training-ascope');
/** Regions a /api/how-to demo step can point at (training/shared/apidocs/bridge.js). */
const TOUR_REGIONS = ['title', 'declaration', 'inheritance', 'description', 'nested', 'fields', 'constructors', 'methods', 'inherited', 'details', 'search'];
const API_TAG = /<Api\s+name="([^"]+)"/g;

/** The API docs index, through the site's own resolver so checks match what students click. */
async function loadApiIndexForChecks() {
  const file = path.join(APIDOCS_DIR, 'index.json');
  if (!fs.existsSync(file)) return null;
  // Node 22 runs the .ts file directly (type stripping); silence its "experimental" notices.
  const emit = process.emitWarning;
  process.emitWarning = () => {};
  try {
    const { pathToFileURL } = await import('node:url');
    const mod = await import(pathToFileURL(path.join(TRAINING_DIR, '..', 'src', 'components', 'apidocs', 'index.ts')).href);
    return new mod.ApiIndex(JSON.parse(fs.readFileSync(file, 'utf8')));
  } finally {
    process.emitWarning = emit;
  }
}

/** lessons.yml for a course, with its shared-lesson files merged in (course entries win). */
async function loadLessonSpec(course) {
  const { default: yaml } = await import('js-yaml');
  const spec = yaml.load(fs.readFileSync(path.join(course.dir, 'lessons.yml'), 'utf8'));
  for (const shared of course.sharedLessons ?? []) {
    // Page text for shared blocks, written once for every robot that uses the shared code.
    const more = yaml.load(fs.readFileSync(path.join(TRAINING_DIR, shared), 'utf8'));
    spec.lessons = { ...more.lessons, ...spec.lessons };
  }
  // {{Robot}} and the like in shared text: each robot's lessons.yml says what they stand for, in `names`.
  const fill = (v) => {
    if (typeof v === 'string')
      return v.replace(/\{\{(\w+)\}\}/g, (_, name) => {
        if (spec.names?.[name] === undefined) throw new Error(`${course.id}/lessons.yml: "names" has no ${name}`);
        return spec.names[name];
      });
    if (Array.isArray(v)) return v.map(fill);
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, fill(x)]));
    return v;
  };
  return { ...spec, lessons: fill(spec.lessons) };
}

/**
 * The lessons in order, with their page text. `visuals: true` in lessons.yml marks a track whose
 * lessons each have their own visual, and a list of units marks the units that do so far. A track
 * without it keeps the plain page.
 */
function planTrack(course, spec) {
  const plan = course.lessons.map((lesson, k) => ({ lesson, k, d: spec.lessons[lesson.id] ?? spec.lessons[(lesson.blocks ?? [])[0]] }));
  const units = Array.isArray(spec.visuals) ? spec.visuals : undefined;
  for (const u of units ?? []) if (!plan.some((p) => p.lesson.unit === u)) throw new Error(`${course.id}/lessons.yml: "visuals" lists "${u}", but no lesson is in that unit`);
  return { visuals: !!spec.visuals, plan, illustrated: plan.filter((p) => (units ? units.includes(p.lesson.unit) : spec.visuals)) };
}

/** A lesson's steps, with plain strings as shorthand for `{ do }`. */
function stepsOf(d) {
  return (d?.steps ?? []).map((s) => (typeof s === 'string' ? { do: s } : s));
}

/** Every API reference a lesson uses: its own `look`, its steps', and <Api> tags in its text. */
function lessonApiRefs(p) {
  const d = p.d ?? {};
  const steps = stepsOf(d);
  const texts = [d.idea, d.check, ...(d.hints ?? []), ...steps.flatMap((s) => [s.do, s.why, s.checkpoint])];
  return [
    ...new Set([
      ...(d.look ?? []),
      ...steps.map((s) => s.look).filter(Boolean),
      ...texts.flatMap((t) => [...String(t ?? '').matchAll(API_TAG)].map((m) => m[1])),
    ]),
  ];
}

/**
 * A lesson's own visuals: the components its file exports, and the ones its text uses. The file is
 * src/components/training/lessons/<course>/<lesson id>.tsx, or the same in the folder named like the
 * course's shared lessons. `export { X } from '../horse/...'` uses another track's visual again.
 */
function lessonVisuals(course, p) {
  const dirs = [course.id, ...(course.sharedLessons ?? []).map((f) => path.dirname(f))];
  const file = dirs.map((d) => `src/components/training/lessons/${d}/${p.lesson.id}.tsx`).find((f) => fs.existsSync(path.join(TRAINING_DIR, '..', f)));
  if (!file) return { names: [], used: [] };
  const code = fs.readFileSync(path.join(TRAINING_DIR, '..', file), 'utf8');
  const names = [
    ...[...code.matchAll(/^export function ([A-Z]\w*)/gm)].map((m) => m[1]),
    ...[...code.matchAll(/^export \{([^}]*)\} from/gm)].flatMap((m) => m[1].split(',').map((n) => n.trim().split(' as ').pop())),
  ];
  const text = JSON.stringify(p.d);
  // One made from another lesson's visual is described there.
  return { file, names, used: names.filter((n) => new RegExp(`<${n}\\b`).test(text)), described: /aria-label=|from '\.\.\/\w+\/|from '\.\//.test(code) };
}

/** In the last third of a track, a lesson should be a few broad steps: guidance fades because authors write less. */
const LAST_THIRD_MAX_STEPS = 4;
function fadingWarnings(course, track) {
  return track.illustrated
    .filter((p) => p.k >= Math.floor((track.plan.length * 2) / 3) && stepsOf(p.d).length > LAST_THIRD_MAX_STEPS)
    .map((p) => `${course.id}/lessons.yml ${p.lesson.id}: in the last third of the track, but ${stepsOf(p.d).length} steps (aim for ${LAST_THIRD_MAX_STEPS} or fewer)`);
}

/** The most words an idea should have in a track with visuals; longer detail goes in `more`. Tables don't count. */
const IDEA_WORDS = 80;
function wordyWarnings(course, track) {
  return track.illustrated.flatMap((p) => {
    const prose = String(p.d?.idea ?? '').split('\n###')[0].split('\n').filter((l) => !l.trim().startsWith('|')).join(' ');
    const words = prose.split(/\s+/).filter((w) => /\w/.test(w)).length;
    return words > IDEA_WORDS ? [`${course.id}/lessons.yml ${p.lesson.id}: the idea is ${words} words (aim for ${IDEA_WORDS}; put detail in "more")`] : [];
  });
}

function validateTrack(course, track, index) {
  const errors = [];
  const where = (p) => `${course.id}/lessons.yml ${p.lesson.id}`;
  // A lesson with a file of its own visuals uses each of them, and describes them in words too.
  for (const p of track.plan) {
    const v = p.d && lessonVisuals(course, p);
    if (!v?.file) continue;
    if (!v.names.length) errors.push(`${where(p)}: ${v.file} exports no component`);
    for (const n of v.names) if (!v.used.includes(n)) errors.push(`${where(p)}: <${n} /> isn't in the lesson's text`);
    if (!v.described) errors.push(`${where(p)}: ${v.file} has no aria-label (say in words what it shows)`);
  }
  if (track.visuals) {
    for (const p of track.illustrated) {
      if (!p.d) continue; // reported by renderLesson
      if (!lessonVisuals(course, p).file) errors.push(`${where(p)}: needs its own visual (src/components/training/lessons/${course.id}/${p.lesson.id}.tsx, or in its shared lessons' folder)`);
      const steps = stepsOf(p.d);
      if (!steps.length) errors.push(`${where(p)}: no steps`);
      for (const [i, s] of steps.entries()) if (!String(s.do ?? '').trim()) errors.push(`${where(p)}: step ${i + 1} has no "do"`);
      for (const old of ['guide', 'brief', 'mode']) if (p.d[old] !== undefined) errors.push(`${where(p)}: "${old}" is no longer used; put everything in "steps"`);
    }
  }
  if (index) {
    for (const p of track.plan) {
      for (const ref of lessonApiRefs(p)) if (!index.resolve(ref)) errors.push(`${where(p)}: API reference "${ref}" isn't in the docs index`);
    }
  }
  return errors;
}

/** The /api/how-to demo scripts (src/components/apidocs/demos.json): every ref, member and region must exist. */
function validateDemos(index) {
  const file = path.join(TRAINING_DIR, '..', 'src', 'components', 'apidocs', 'demos.json');
  const { demos } = JSON.parse(fs.readFileSync(file, 'utf8'));
  const errors = [];
  const types = ['think', 'search', 'pick', 'follow', 'point', 'read'];
  for (const demo of demos) {
    let page = null; // the javadoc file the viewer shows
    for (const [i, s] of demo.steps.entries()) {
      const where = `demos.json ${demo.id} step ${i + 1}`;
      if (!types.includes(s.type)) errors.push(`${where}: unknown type "${s.type}"`);
      if (!String(s.say ?? '').trim()) errors.push(`${where}: no "say"`);
      if (s.type === 'pick' || s.type === 'follow') {
        const e = index.resolve(s.ref);
        if (!e) errors.push(`${where}: "${s.ref}" isn't in the docs index`);
        else {
          const t = e.kind === 'type' ? e : e.type;
          page = path.join(APIDOCS_DIR, t.lib.id, ...t.pkg.split('.'), `${t.name}.html`);
        }
      }
      if (s.type === 'point') {
        if (s.region && !TOUR_REGIONS.includes(s.region)) errors.push(`${where}: unknown region "${s.region}"`);
        if (!s.region && !s.member) errors.push(`${where}: needs a "region" or a "member"`);
        if (s.member) {
          if (!page) errors.push(`${where}: points at a member before any page is open`);
          else if (fs.existsSync(page)) {
            const id = s.member.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
            if (!fs.readFileSync(page, 'utf8').includes(`id="${id}"`)) errors.push(`${where}: no id="${s.member}" on ${path.relative(OUT_DIR, page)}`);
          }
        }
      }
    }
  }
  return errors;
}

/** Relative link from a generated page to a docs/ path, for Markdown links Docusaurus can check. */
function docLink(fromDoc, target) {
  const rel = path.relative(path.dirname(path.join(DOCS_DIR, fromDoc)), path.join(DOCS_DIR, target)).split(path.sep).join('/');
  return rel.startsWith('.') ? rel : `./${rel}`;
}

/** Indents every line after the first, so multi-paragraph text stays inside a list item. */
const indent = (t, by = '   ') => String(t).replace(/\n/g, `\n${by}`).replace(/\n\s+\n/g, '\n\n');

/**
 * One page per lesson, the same layout for every lesson: the idea, the task as numbered steps,
 * hints, and how to check. Early lessons have more, smaller steps; later ones fewer and broader.
 * The YAML decides, not the page.
 */
function renderLesson(course, spec, track, p, filesFor) {
  const { lesson, k, d } = p;
  if (!d) throw new Error(`lessons.yml has no entry for ${lesson.id}`);
  const courseId = course.id;
  const total = course.lessons.length;
  const blockIds = [lesson.id, ...(lesson.blocks ?? [])];
  const prev = course.lessons[k - 1];
  const titleOf = (l) => (spec.lessons[l.id] ?? spec.lessons[(l.blocks ?? [])[0]])?.title ?? l.id;
  const esc = (t) => String(t).replace(/'/g, "\\'");
  const lf = [...new Set(blockIds.flatMap((b) => filesFor(b).map((f) => `${f}|${b}`)))];
  const short = (f) => f.replace(/^src\/main\/java\/first\/robot\//, '');
  const text = (t) => String(t ?? '').trim();
  const steps = stepsOf(d);
  const usesApi = /<Api\s/.test(JSON.stringify(d)) || (d.steps ?? []).some((x) => x.look);
  const why = track.visuals && steps.some((s) => s.why);
  // Check my lesson, for a lesson with tests (any of its blocks tagged).
  const tested = course.tests && blockIds.some((b) => testedLessonsCached(course).has(b));
  const components = ['LessonHeader', 'Hint', 'Exercise', 'Todo', 'Quiz', ...(usesApi ? ['Api'] : []), ...(why ? ['Why'] : []), ...(tested ? ['CheckLesson'] : [])];
  const visuals = lessonVisuals(course, p);
  const quizBlock = d.quiz ? [`<Quiz questions={${JSON.stringify(d.quiz)}} />`, ''] : [];

  const stepLines = steps.flatMap((s, i) => {
    const extra = [
      ...(s.why ? [why ? `<Why>\n\n${text(s.why)}\n\n</Why>` : `*Why:* ${text(s.why)}`] : []),
      ...(s.look ? [`📖 <Api name="${s.look}" />`] : []),
      ...(s.checkpoint ? [`✅ **Check:** ${text(s.checkpoint)}`] : []),
    ];
    return [`${i + 1}. ${s.title ? `**${text(s.title)}.** ` : ''}${indent(text(s.do))}`, ...extra.flatMap((x) => ['', `   ${indent(x)}`]), ''];
  });

  const hints = (d.hints ?? []).length
    ? [
        '## Stuck?',
        '',
        'Open each hint only after you\'ve tried the one before it.',
        '',
        ...(d.hints ?? []).map((h, i) => `<Hint title="Hint ${i + 1}">\n\n${text(h)}\n\n</Hint>\n`),
      ]
    : [];

  const middle = [
    '## The idea',
    '',
    text(d.idea),
    '',
    ...(d.more ? ['<details>', '<summary>More about this</summary>', '', text(d.more), '', '</details>', ''] : []),
    '## Your task',
    '',
    ...lf.map((fb, i) => `<Todo code={Code${i}} lesson="${fb.split('|')[1]}" file="${short(fb.split('|')[0])}" />\n`),
    `<Exercise title="${esc(d.title)}" course="${courseId}" lesson="${lesson.id}" file="${(lf[0] ?? '').split('|')[0]}">`,
    '',
    ...stepLines,
    '</Exercise>',
    '',
    ...hints,
  ];

  const body = [
    '---',
    `title: "${d.title.replace(/"/g, '\\"')}"`,
    `sidebar_label: "${k + 1}. ${d.title.replace(/"/g, '\\"')}"`,
    '---',
    '',
    `{/* Generated by \`npm run training -- pages ${courseId}\` from training/${courseId}/lessons.yml${(course.sharedLessons ?? []).map((f) => ` + training/${f}`).join('')}. Edit those, not this file. */}`,
    '',
    `import { ${components.join(', ')} } from '@site/src/components/training';`,
    ...(visuals.used.length ? [`import { ${visuals.used.join(', ')} } from '@site/${visuals.file.replace(/\.tsx$/, '')}';`] : []),
    ...lf.map((fb, i) => `import Code${i} from '!!raw-loader!@site/training/${courseId}/${course.source}/${fb.split('|')[0]}';`),
    '',
    `# ${d.title}`,
    '',
    '<LessonHeader',
    `  course="${course.title}"`,
    `  number={${k + 1}}`,
    `  total={${total}}`,
    `  time="${d.time ?? '20 min'}"`,
    ...(track.visuals && lesson.unit ? [`  unit="${lesson.unit}"`] : []),
    `  objectives={[${(d.objectives ?? []).map((o) => `'${esc(o)}'`).join(', ')}]}`,
    prev
      ? `  prerequisites={[<a href="./${prev.doc.split('/').pop()}">${esc(titleOf(prev))}</a>]}`
      : `  prerequisites={[<a href="${docLink(lesson.doc + '.mdx', 'training/frc_foundations/READING_API_DOCS').replace(/^\.\//, '')}">Reading API Docs</a>]}`,
    '/>',
    '',
    ...middle,
    '## Check your work',
    '',
    text(d.check ?? 'Build, then Simulate. The console should show no errors.'),
    '',
    ...(tested ? [`<CheckLesson course="${courseId}" lesson="${lesson.id}" />`, ''] : []),
    ...quizBlock,
  ].filter((l) => l !== null);
  return body.join('\n').replace(/\n{3,}/g, '\n\n') + '\n';
}

/**
 * Writes one docs page per lesson from training/<course>/lessons.yml (for "source" courses).
 * Every page explains the idea, shows the TODO the student starts with (never the answer), gives
 * progressive hints, and says how to check the result. Every page has the same layout.
 *
 * With `check`, writes nothing: fails if anything is invalid or any generated file is stale.
 */
/**
 * The IDE's AdvantageScope shows each lesson's own layout (Workspace.tsx sends it; Lite's
 * ide-layout.patch applies it). Authored as AdvantageScope's Export Layout files in
 * training/<course>/ascope/<lesson id>.json, published to static/training-ascope/<course>/ with the
 * live mode their keys are written for (course.json `ascope.liveMode`; "nt4-akit" makes keys read
 * like a log file's: /RealOutputs/...).
 */
function publishAscopeLayouts(course, write, errors, check, stale) {
  const src = path.join(course.dir, 'ascope');
  const out = path.join(ASCOPE_LAYOUTS_DIR, course.id);
  const authored = fs.existsSync(src) ? fs.readdirSync(src).filter((f) => f.endsWith('.json')).sort() : [];
  const ids = new Set(course.lessons.map((l) => l.id));
  const liveMode = course.ascope?.liveMode ?? 'nt4';
  for (const f of authored) {
    const where = `${course.id}/ascope/${f}`;
    if (!ids.has(f.slice(0, -5))) {
      errors.push(`${where}: ${f.slice(0, -5)} isn't a lesson in course.json`);
      continue;
    }
    let layout;
    try {
      layout = JSON.parse(fs.readFileSync(path.join(src, f), 'utf8'));
    } catch (e) {
      errors.push(`${where}: ${e.message}`);
      continue;
    }
    const tabs = (Array.isArray(layout.hubs) ? layout.hubs[0]?.state : layout)?.tabs?.tabs;
    if (!Array.isArray(tabs) || tabs.length < 2) {
      errors.push(`${where}: not an AdvantageScope layout with tabs (use File > Export Layout)`);
      continue;
    }
    write(path.join(out, f), JSON.stringify({ liveMode, layout }) + '\n');
  }
  // Published layouts whose source is gone.
  for (const f of fs.existsSync(out) ? fs.readdirSync(out) : []) {
    if (authored.includes(f)) continue;
    if (check) stale.push(path.relative(process.cwd(), path.join(out, f)));
    else fs.rmSync(path.join(out, f));
  }
  if (authored.length) {
    const missing = course.lessons.filter((l) => !l.conceptOnly && !authored.includes(`${l.id}.json`)).length;
    if (missing) console.log(`${course.id}: ${missing} lesson(s) with code have no AdvantageScope layout yet (training/${course.id}/ascope/)`);
  }
}

async function pages(courseIds, { check = false } = {}) {
  const index = await loadApiIndexForChecks();
  if (!index) {
    const msg = 'API docs index not built (run `npm run training -- apidocs`): API references were not checked';
    if (check) throw new Error(msg);
    console.warn(`warning: ${msg}`);
  }
  const errors = index ? validateDemos(index) : [];
  const warnings = [];
  const stale = [];
  const write = (file, content) => {
    if (check) {
      if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== content) stale.push(path.relative(process.cwd(), file));
      return;
    }
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, content);
  };
  for (const courseId of courseIds) {
    const course = readCourse(courseId);
    const spec = await loadLessonSpec(course);
    const track = planTrack(course, spec);
    errors.push(...validateTrack(course, track, index));
    if (track.visuals) warnings.push(...wordyWarnings(course, track), ...fadingWarnings(course, track));
    const srcDir = path.join(course.dir, course.source);
    const files = walk(srcDir).filter((f) => f.endsWith('.java'));
    const filesFor = (id) =>
      files.filter((f) => new RegExp(`//\\s*#student\\s+${id}(\\s|$)`, 'm').test(fs.readFileSync(path.join(srcDir, f), 'utf8')));
    const refs = {};
    for (const p of track.plan) {
      write(path.join(DOCS_DIR, `${p.lesson.doc}.mdx`), renderLesson(course, spec, track, p, filesFor));
      if (track.visuals) refs[p.lesson.id] = lessonApiRefs(p);
    }
    // The IDE's Docs tab lists the current lesson's references (src/components/training/ide/Workspace.tsx).
    if (track.visuals) write(path.join(APIREFS_DIR, `${courseId}.json`), JSON.stringify(refs, null, 2) + '\n');

    publishAscopeLayouts(course, write, errors, check, stale);

    // The overview's lesson table (between {/* lessons:start */} and {/* lessons:end */}), grouped by unit.
    const overview = path.join(DOCS_DIR, path.dirname(course.lessons[0].doc), 'OVERVIEW.mdx');
    if (fs.existsSync(overview)) {
      const units = [];
      for (const p of track.plan) {
        const unit = p.lesson.unit ?? 'Lessons';
        if (units.at(-1)?.unit !== unit) units.push({ unit, links: [] });
        units.at(-1).links.push(`[${p.k + 1}](./${path.basename(p.lesson.doc)}.mdx)`);
      }
      const table = ['| Unit | Lessons | |', '| --- | --- | --- |', ...units.map((u) => `| ${u.unit} | ${u.links.length} | ${u.links.join(', ')} |`)].join('\n');
      const text = fs.readFileSync(overview, 'utf8');
      const re = /(\{\/\* lessons:start \*\/\}\n)[\s\S]*?(\{\/\* lessons:end \*\/\})/;
      if (re.test(text)) write(overview, text.replace(re, `$1${table}\n$2`));
    }
    console.log(`${check ? 'checked' : 'wrote'} ${course.lessons.length} pages for ${courseId}`);
  }
  if (warnings.length) console.warn(`\n${warnings.length} warning(s) (later lessons should spell out less, and ideas stay short):\n  ${warnings.join('\n  ')}`);
  if (errors.length || stale.length) {
    if (errors.length) console.error(`\n${errors.length} problem(s):\n  ${errors.join('\n  ')}`);
    if (stale.length) console.error(`\nout of date (run \`npm run training -- pages\`):\n  ${stale.join('\n  ')}`);
    process.exit(1);
  }
}

/** Courses whose lesson pages come from lessons.yml. */
function pageCourses() {
  return listCourses().filter((id) => fs.existsSync(path.join(TRAINING_DIR, id, 'lessons.yml')) && readCourse(id).source);
}

/**
 * The libraries students read docs for, in link order: each library's javadoc links to the ones
 * before it (so a Rotation2d on a Phoenix page goes to *our* WPILib page). `match` picks Maven
 * groups from the resolved classpath; GompeiLib's sources come from buildGompeilib()'s checkout.
 */
export const APIDOC_LIBS = [
  { id: 'wpilib', title: 'WPILib', match: (g) => g === 'org.wpilib' || g.startsWith('org.wpilib.') },
  { id: 'phoenix6', title: 'CTRE Phoenix 6', match: (g) => g === 'com.ctre.phoenix6' },
  { id: 'advantagekit', title: 'AdvantageKit', match: (g) => g.startsWith('org.littletonrobotics') },
  { id: 'pathplanner', title: 'PathPlannerLib', match: (g) => g === 'com.pathplanner.lib' },
  { id: 'gompeilib', title: 'GompeiLib', match: (g) => g === 'edu.wpi.team190' },
];
const APIDOCS_DIR = path.join(OUT_DIR, 'apidocs');

/** Parses a javadoc `*-search-index.js` file (`name = [...];updateSearchResults();`). */
function readSearchIndex(file) {
  if (!fs.existsSync(file)) return [];
  const text = fs.readFileSync(file, 'utf8');
  const start = text.indexOf('[');
  const end = text.lastIndexOf(']');
  return start < 0 ? [] : JSON.parse(text.slice(start, end + 1));
}

/** Java package names under a source root (every directory holding a .java file). */
function javaPackages(srcRoot) {
  const pkgs = new Set();
  for (const rel of walk(srcRoot)) {
    if (!rel.endsWith('.java') || rel.endsWith('module-info.java')) continue;
    const dir = path.posix.dirname(rel);
    if (dir !== '.') pkgs.add(dir.replaceAll('/', '.'));
  }
  return [...pkgs].sort();
}

/**
 * Pinned, self-hosted API docs for every library students use, at the versions in toolchain.json
 * and shared/vendordeps. Writes training/.generated/apidocs/<lib>/ (javadoc HTML with our theme and
 * the lesson bridge script), apidocs/index.json (one search index across libraries, read by the
 * site's <Api> links, /api page and the IDE's Docs tab) and apidocs/version.json.
 */
function apidocs() {
  const toolchain = readToolchain();
  const run = (cmd, args, opts = {}) => execFileSync(cmd, args, { stdio: 'pipe', maxBuffer: 1 << 28, ...opts });

  // 1. Resolve every library and its -sources / -javadoc jars with a throwaway Gradle project.
  const gompeiSrc = path.join(OUT_DIR, 'gompeilib-src', toolchain.gompeilib.path, 'src', 'main', 'java');
  if (!fs.existsSync(path.join(MAVEN_DIR, 'GompeiLib.json')) || !fs.existsSync(gompeiSrc)) buildGompeilib();
  const work = path.join(OUT_DIR, 'apidocs-work');
  fs.rmSync(work, { recursive: true, force: true });
  const allDeps = [...Object.keys(toolchain.vendordeps), 'GompeiLib'];
  const fake = { id: 'apidocs', gradleTemplate: 'apidocs.build.gradle', mainClass: 'unused.Main', vendordeps: allDeps };
  const files = toolchainFiles(toolchain, fake);
  // Same Lombok as the course template (GompeiLib's own build pins it the same way).
  const courseTemplate = fs.readFileSync(path.join(SHARED_DIR, 'templates', 'gompeilib.build.gradle'), 'utf8');
  const lombokVersion = /lombok\s*\{\s*version\s*=\s*"([^"]+)"/.exec(courseTemplate)[1];
  const extraDeps = courseTemplate.split('\n').filter((l) => /^\s*implementation\s+'[^']+'\s*$/.test(l)).join('\n');
  files['build.gradle'] = files['build.gradle'].replaceAll('{{LOMBOK_VERSION}}', lombokVersion).replaceAll('{{EXTRA_DEPS}}', extraDeps);
  writeSnapshot(work, new Map(Object.entries(files)));
  process.stdout.write('resolving libraries ... ');
  run('./gradlew', ['-I', GOMPEILIB_INIT, 'apidocsManifest', '--quiet', '--console=plain'], {
    cwd: work,
    env: { ...process.env, FRC190_LOCAL_MAVEN: MAVEN_DIR },
  });
  const resolved = JSON.parse(fs.readFileSync(path.join(work, 'build', 'apidocs-manifest.json'), 'utf8'));
  const manifest = resolved.filter((m) => !m.tool);
  const lombokJar = resolved.find((m) => m.name === 'lombok').jar;
  console.log(`${manifest.length} jars`);
  const classpath = [...manifest.map((m) => m.jar), lombokJar].join(path.delimiter);

  // 2. javadoc each library, linking to the ones already done.
  fs.rmSync(APIDOCS_DIR, { recursive: true, force: true });
  fs.mkdirSync(APIDOCS_DIR, { recursive: true });
  const assets = path.join(SHARED_DIR, 'apidocs');
  const done = [];
  const libs = [];
  for (const lib of APIDOC_LIBS) {
    const rows = manifest.filter((m) => lib.match(m.group));
    if (!rows.length) {
      console.warn(`warning: ${lib.id}: not on the classpath, skipped`);
      continue;
    }
    const version = rows[0].version;
    const out = path.join(APIDOCS_DIR, lib.id);
    const src = path.join(work, 'src', lib.id);
    fs.mkdirSync(src, { recursive: true });
    // GompeiLib uses Lombok (@Builder etc.); javadoc only sees what delombok writes out.
    if (lib.id === 'gompeilib') {
      try {
        run('java', ['-jar', lombokJar, 'delombok', gompeiSrc, '-d', src, '--classpath', classpath]);
      } catch (err) {
        // delombok reports unresolved symbols but still writes every file; only fail if it didn't.
        if (!walk(src).some((f) => f.endsWith('.java'))) throw err;
      }
    }
    // GompeiLib's own -sources.jar (for IDEs) is raw Lombok code: unpacking it would overwrite the
    // delomboked files above and drop the generated API (builder(), getters) from the docs.
    if (lib.id !== 'gompeilib') for (const r of rows) if (r.sources) run('jar', ['xf', r.sources], { cwd: src });
    // One doc tree per library, built on the classpath: module descriptors would switch javadoc
    // into module mode and every jar would need to be a resolvable module.
    for (const rel of walk(src)) if (rel.endsWith('module-info.java')) fs.rmSync(path.join(src, rel));
    const packages = javaPackages(src);
    process.stdout.write(`javadoc ${lib.id} ${version} (${packages.length} packages) ... `);
    let how = 'sources';
    try {
      if (!packages.length) throw new Error('no sources');
      run('javadoc', [
        '-J-Xmx4g',
        '-quiet',
        '-notimestamp',
        '-Xdoclint:none',
        '-Xmaxwarns', '1',
        '-encoding', 'UTF-8',
        '-d', out,
        '-sourcepath', src,
        '-classpath', classpath,
        '-windowtitle', `${lib.title} ${version}`,
        '-doctitle', `${lib.title} ${version}`,
        '--add-stylesheet', path.join(assets, 'theme.css'),
        '--add-script', path.join(assets, 'bridge.js'),
        '--allow-script-in-comments',
        ...done.flatMap((d) => ['-linkoffline', `../${d}/`, path.join(APIDOCS_DIR, d)]),
        ...packages,
      ]);
    } catch (err) {
      // Some sources don't build standalone (generated code, annotation processors). The vendor's
      // own -javadoc.jar is the same API, just without our theme, bridge, or cross-library links.
      const jars = rows.filter((r) => r.javadoc);
      if (!jars.length) throw new Error(`${lib.id}: javadoc failed and there's no -javadoc.jar:\n${String(err.stderr ?? err.message).slice(-2000)}`);
      fs.rmSync(out, { recursive: true, force: true });
      fs.mkdirSync(out, { recursive: true });
      for (const r of jars) run('jar', ['xf', r.javadoc], { cwd: out });
      how = `published -javadoc.jar (javadoc from sources failed: ${String(err.stderr ?? err.message).split('\n').find((l) => /error/.test(l)) ?? 'see --verbose'})`;
    }
    console.log(how === 'sources' ? 'ok' : how);
    done.push(lib.id);
    libs.push({ id: lib.id, title: lib.title, version, from: how === 'sources' ? 'sources' : 'javadoc-jar' });
  }

  // 3. One compact search index across libraries. Types: [lib, package, name]. Members: [type,
  //    label, anchor] where anchor is 0 when it's the same as the label (javadoc's own convention).
  const types = [];
  const typeIdx = new Map();
  const members = [];
  for (const [li, lib] of libs.entries()) {
    const dir = path.join(APIDOCS_DIR, lib.id);
    for (const t of readSearchIndex(path.join(dir, 'type-search-index.js'))) {
      if (!t.p || t.u) continue; // "All Classes and Interfaces" and other non-type entries
      typeIdx.set(`${li}|${t.p}|${t.l}`, types.length);
      types.push([li, t.p, t.l]);
    }
    for (const m of readSearchIndex(path.join(dir, 'member-search-index.js'))) {
      const ti = typeIdx.get(`${li}|${m.p}|${m.c}`);
      if (ti === undefined) continue;
      const anchor = m.u ?? m.l;
      members.push([ti, m.l, anchor === m.l ? 0 : anchor]);
    }
  }
  // Supertypes, so `TalonFX#setControl` finds the method TalonFX inherits from CoreTalonFX: javadoc
  // lists every ancestor a page inherits members from as `<h3 id="methods-inherited-from-...">`.
  const byFqcn = new Map(types.map((t, i) => [`${t[1]}.${t[2]}`, i]));
  const supers = {};
  for (const [i, [li, pkg, name]] of types.entries()) {
    const file = path.join(APIDOCS_DIR, libs[li].id, ...pkg.split('.'), `${name}.html`);
    if (!fs.existsSync(file)) continue;
    const html = fs.readFileSync(file, 'utf8');
    const ids = new Set();
    const add = (fqcn) => {
      const si = byFqcn.get(fqcn);
      if (si !== undefined && si !== i) ids.add(si);
    };
    for (const m of html.matchAll(/id="(?:methods|fields|nested-classes)-inherited-from-(?:class|interface)-([\w.$]+)"/g)) add(m[1]);
    // Superclass chain and implemented/extended interfaces: javadoc omits an ancestor from the
    // "inherited from" lists when every member is overridden (CoastOut implements ControlRequest).
    for (const m of html.matchAll(/<div class="inheritance"><a [^>]*>([\w.$]+)<\/a>/g)) add(m[1]);
    for (const dd of html.matchAll(/<dt>All (?:Implemented Interfaces|Superinterfaces):<\/dt>\s*<dd>([\s\S]*?)<\/dd>/g)) {
      for (const a of dd[1].matchAll(/title="(?:interface|class|class or interface) in ([\w.]+)"[^>]*>([\w.]+)<\/a>/g)) add(`${a[1]}.${a[2]}`);
    }
    if (ids.size) supers[i] = [...ids];
  }
  const stamp = {
    wpilib: toolchain.wpilib.version,
    gompeilib: toolchain.gompeilib.commit,
    libs: Object.fromEntries(libs.map((l) => [l.id, l.version])),
  };
  fs.writeFileSync(path.join(APIDOCS_DIR, 'index.json'), JSON.stringify({ stamp, libs, types, members, supers }));
  fs.writeFileSync(path.join(APIDOCS_DIR, 'version.json'), JSON.stringify(stamp, null, 2) + '\n');
  fs.rmSync(work, { recursive: true, force: true });
  // The site serves them at /apidocs/ (static/ is copied into the build as-is).
  const staticDir = path.join(TRAINING_DIR, '..', 'static', 'apidocs');
  fs.rmSync(staticDir, { recursive: true, force: true });
  fs.cpSync(APIDOCS_DIR, staticDir, { recursive: true });
  const mb = (fs.statSync(path.join(APIDOCS_DIR, 'index.json')).size / 1e6).toFixed(1);
  console.log(`index: ${types.length} types, ${members.length} members (${mb} MB) -> ${path.relative(process.cwd(), APIDOCS_DIR)} and static/apidocs`);
}

const APIDOCS_REMINDER = 'Library versions changed: rerun `npm run training -- apidocs` so the API docs match.';

async function bump(version, year) {
  const toolchain = readToolchain();
  toolchain.wpilib.version = version;
  if (year) toolchain.wpilib.year = year;
  fs.writeFileSync(TOOLCHAIN_PATH, JSON.stringify(toolchain, null, 2) + '\n');
  console.log(`toolchain.json -> WPILib ${version} (year ${toolchain.wpilib.year})`);
  await syncVendordeps();
  check(listCourses());
}

function publish(courseId, remote, dryRun) {
  const course = readCourse(courseId);
  const url = remote ?? `https://github.com/${course.templateRepo}.git`;
  const snaps = computeSnapshots(course);
  const tmp = fs.mkdtempSync(path.join(OUT_DIR, `.publish-${courseId}-`));
  const gitIn = (dir, ...args) => execFileSync('git', args, { cwd: dir, stdio: 'pipe' }).toString().trim();
  // GitHub sometimes fails a push on its side ("remote unpack failed", 5xx, reset connections).
  // Publish makes ~100 pushes in a row, so retry each one with backoff instead of failing the job.
  const push = (dir, ...args) => {
    const delays = [5, 15, 45];
    for (let attempt = 0; ; attempt++) {
      try {
        return gitIn(dir, 'push', '--quiet', '--force', ...args);
      } catch (err) {
        if (attempt >= delays.length) throw err;
        const why = String(err.stderr ?? err.message).trim().split('\n').pop();
        console.warn(`push failed (${why}); retrying in ${delays[attempt]} s`);
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, delays[attempt] * 1000);
      }
    }
  };
  try {
    for (const [i, snap] of snaps.entries()) {
      const dir = path.join(tmp, snap.name);
      writeSnapshot(dir, snap.files);
      gitIn(dir, 'init', '--quiet', '--initial-branch=main');
      gitIn(dir, 'add', '-A');
      gitIn(
        dir,
        '-c', 'user.name=FRC 190 Training',
        '-c', 'user.email=training@frc190code.com',
        'commit', '--quiet', '-m', `${course.title}: ${snap.name}`,
      );
      // The template never gets the finished solution, even though students can't read it (only the
      // server and mentors can; platform/README.md, "Student privacy"): it seeds every student's
      // repo. The solution goes to the course's mentors-only solutionsRepo (if set). Each lesson's start includes only the
      // solutions to lessons before it.
      const isSolution = snap.name === 'final';
      const target = isSolution
        ? course.solutionsRepo && (remote ? null : `https://github.com/${course.solutionsRepo}.git`)
        : url;
      const refs = isSolution ? ['HEAD:refs/heads/main'] : [`HEAD:refs/heads/snapshots/${snap.name}`];
      if (i === 0) refs.push('HEAD:refs/heads/main');
      if (!target) {
        console.log(`skip ${snap.name} (no solutionsRepo${remote ? ' when --remote is given' : ''})`);
      } else if (dryRun) {
        console.log(`[dry-run] ${snap.name} -> ${isSolution ? course.solutionsRepo : 'template'} ${refs.map((r) => r.split(':')[1]).join(', ')}`);
      } else {
        push(dir, target, ...refs);
        console.log(`pushed ${snap.name}${isSolution ? ` to ${course.solutionsRepo}` : ''}`);
      }
    }
    // The toolchain files alone, for the server's toolchain-update PRs on existing student repos
    // (platform/server/src/toolchain-updates.ts). Pushing it triggers the server's push webhook.
    const tcDir = path.join(tmp, 'toolchain');
    writeSnapshot(tcDir, new Map(Object.entries(toolchainFiles(readToolchain(), course))));
    gitIn(tcDir, 'init', '--quiet', '--initial-branch=toolchain');
    gitIn(tcDir, 'add', '-A');
    gitIn(tcDir, '-c', 'user.name=FRC 190 Training', '-c', 'user.email=training@frc190code.com', 'commit', '--quiet', '-m', `${course.title}: toolchain`);
    if (dryRun) console.log(`[dry-run] toolchain -> template toolchain (${walk(tcDir).filter((r) => !r.startsWith('.git/')).length} files)`);
    else {
      push(tcDir, url, 'HEAD:refs/heads/toolchain');
      console.log('pushed toolchain');
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

async function main() {
  const [cmd, ...args] = process.argv.slice(2);
  const courses = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--remote');
  const target = courses.length ? courses : listCourses();
  switch (cmd) {
    case 'build':
      build(target);
      break;
    case 'check':
      check(target);
      break;
    case 'tests':
      lessonTests(target);
      break;
    case 'libraries':
      fetchLibraries(target);
      break;
    case 'sim-check':
      await simCheck(target, { all: args.includes('--all') });
      break;
    case 'sync-vendordeps':
      await syncVendordeps();
      console.log(APIDOCS_REMINDER);
      break;
    case 'bump': {
      const yearIdx = args.indexOf('--year');
      if (!args[0]) throw new Error('usage: bump <wpilibVersion> [--year <wpilibYear>]');
      await bump(args[0], yearIdx >= 0 ? args[yearIdx + 1] : undefined);
      console.log(APIDOCS_REMINDER);
      break;
    }
    case 'publish': {
      const remoteIdx = args.indexOf('--remote');
      if (!courses[0]) throw new Error('usage: publish <course> [--remote <git-url>] [--dry-run]');
      fs.mkdirSync(OUT_DIR, { recursive: true });
      publish(courses[0], remoteIdx >= 0 ? args[remoteIdx + 1] : undefined, args.includes('--dry-run'));
      break;
    }
    case 'pages':
      await pages(courses.length ? courses : pageCourses(), { check: args.includes('--check') });
      break;
    case 'snippets': {
      const { checkSnippets } = await import('./snippets.mjs');
      if (await checkSnippets(path.resolve(TRAINING_DIR, '..'), { only: courses[0], verbose: args.includes('--verbose') })) process.exitCode = 1;
      break;
    }
    case 'gompeilib':
      buildGompeilib();
      break;
    case 'bump-gompeilib':
      if (!args[0] || args[0].length < 40) throw new Error('usage: bump-gompeilib <full 40-char commit sha>');
      await bumpGompeilib(args[0]);
      console.log(APIDOCS_REMINDER);
      break;
    case 'apidocs':
      apidocs();
      break;
    case 'list':
      for (const id of listCourses()) {
        const c = readCourse(id);
        console.log(`${id}: ${c.title}`);
        for (const l of c.lessons) console.log(`  ${l.id}`);
      }
      break;
    default:
      console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 39).join('\n'));
      process.exit(cmd ? 1 : 0);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(err.message ?? err);
    process.exit(1);
  });
}
