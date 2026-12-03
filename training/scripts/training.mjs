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
//   sync-vendordeps            download vendordep JSONs listed in toolchain.json
//   bump <wpilibVersion> [--year <wpilibYear>]
//                              update toolchain.json, re-sync vendordeps, then check
//   publish <course> [--remote <git-url>] [--dry-run]
//                              force-push every snapshot to the course's template repo:
//                              main = first lesson's start, snapshots/<lesson>-start = each lesson.
//                              The full solution goes only to course.json "solutionsRepo"
//                              (mentors-only), never to the template repo students can read.
//   list                       print courses and lessons
//   gompeilib                  build the pinned GompeiLib (toolchain.json "gompeilib") into
//                              training/.generated/maven and write shared/vendordeps/GompeiLib.json
//   bump-gompeilib <commit>    re-pin GompeiLib to <commit>, rebuild it, then check every course
//   pages <course>             write one docs page per lesson from training/<course>/lessons.yml

import { execFileSync } from 'node:child_process';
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
  for (const dep of course.vendordeps ?? []) {
    const src = path.join(SHARED_DIR, 'vendordeps', `${dep}.json`);
    if (!fs.existsSync(src)) throw new Error(`Vendordep ${dep} missing; run \`npm run training -- sync-vendordeps\``);
    files[`vendordeps/${dep}.json`] = fs.readFileSync(src, 'utf8');
  }
  return files;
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
  // publishToMavenLocal honors maven.repo.local, so this writes a plain static Maven layout.
  run('./gradlew', ['publishToMavenLocal', '-x', 'test', '--quiet', `-PreleaseVersion=${version}`, `-Dmaven.repo.local=${MAVEN_DIR}`], libDir);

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

/**
 * Writes one docs page per lesson from training/<course>/lessons.yml (for "source" courses).
 * Each page explains the idea, shows the TODO the student starts with (never the answer), lists
 * steps, gives progressive hints, and says how to check the result.
 */
async function pages(courseId) {
  const { default: yaml } = await import('js-yaml');
  const course = readCourse(courseId);
  const spec = yaml.load(fs.readFileSync(path.join(course.dir, 'lessons.yml'), 'utf8'));
  for (const shared of course.sharedLessons ?? []) {
    // Page text for shared blocks, written once for every robot that uses the shared code.
    const more = yaml.load(fs.readFileSync(path.join(TRAINING_DIR, shared), 'utf8'));
    spec.lessons = { ...more.lessons, ...spec.lessons };
  }
  const srcDir = path.join(course.dir, course.source);
  const files = walk(srcDir).filter((f) => f.endsWith('.java'));
  const filesFor = (id) =>
    files.filter((f) => new RegExp(`//\\s*#student\\s+${id}(\\s|$)`, 'm').test(fs.readFileSync(path.join(srcDir, f), 'utf8')));
  const esc = (t) => String(t).replace(/'/g, "\\'");
  const total = course.lessons.length;
  for (const [k, lesson] of course.lessons.entries()) {
    const blockIds = [lesson.id, ...(lesson.blocks ?? [])];
    const d = spec.lessons[lesson.id] ?? spec.lessons[(lesson.blocks ?? [])[0]];
    if (!d) throw new Error(`lessons.yml has no entry for ${lesson.id}`);
    const docPath = path.join(TRAINING_DIR, '..', 'docs', `${lesson.doc}.mdx`);
    const prev = course.lessons[k - 1];
    const lf = [...new Set(blockIds.flatMap((b) => filesFor(b).map((f) => `${f}|${b}`)))];
    const imports = lf.map((fb, i) => `import Code${i} from '!!raw-loader!@site/training/${courseId}/${course.source}/${fb.split('|')[0]}';`);
    const short = (f) => f.replace(/^src\/main\/java\/first\/robot\//, '');
    const body = [
      '---',
      `title: "${d.title.replace(/"/g, '\\"')}"`,
      `sidebar_label: "${k + 1}. ${d.title.replace(/"/g, '\\"')}"`,
      '---',
      '',
      `{/* Generated by \`npm run training -- pages ${courseId}\` from training/${courseId}/lessons.yml${(course.sharedLessons ?? []).map((f) => ` + training/${f}`).join('')}. Edit those, not this file. */}`,
      '',
      "import { LessonHeader, Hint, Exercise, Todo, Quiz } from '@site/src/components/training';",
      ...imports,
      '',
      `# ${d.title}`,
      '',
      '<LessonHeader',
      `  course="${course.title}"`,
      `  number={${k + 1}}`,
      `  total={${total}}`,
      `  time="${d.time ?? '20 min'}"`,
      `  objectives={[${(d.objectives ?? []).map((o) => `'${esc(o)}'`).join(', ')}]}`,
      prev ? `  prerequisites={[<a href="./${prev.doc.split('/').pop()}">${esc((spec.lessons[prev.id] ?? spec.lessons[(prev.blocks ?? [])[0]])?.title ?? prev.id)}</a>]}` : null,
      '/>',
      '',
      '## The idea',
      '',
      d.idea.trim(),
      '',
      '## Where you\'ll work',
      '',
      ...lf.map((fb, i) => `<Todo code={Code${i}} lesson="${fb.split('|')[1]}" file="${short(fb.split('|')[0])}" />\n`),
      `<Exercise title="${esc(d.title)}" course="${courseId}" lesson="${lesson.id}" file="${(lf[0] ?? '').split('|')[0]}">`,
      '',
      ...(d.steps ?? []).map((st, i) => `${i + 1}. ${String(st).trim()}`),
      '',
      '</Exercise>',
      '',
      ...((d.hints ?? []).length ? ['## Stuck?', '', 'Try each hint only after you\'ve tried the one before it.', ''] : []),
      ...(d.hints ?? []).map((h, i) => `<Hint title="Hint ${i + 1}">\n\n${String(h).trim()}\n\n</Hint>\n`),
      '## Check your work',
      '',
      String(d.check ?? 'Build, then Simulate. The console should show no errors.').trim(),
      '',
      ...(d.quiz ? [`<Quiz questions={${JSON.stringify(d.quiz)}} />`, ''] : []),
    ].filter((l) => l !== null);
    const text = body.join('\n').replace(/\n{3,}/g, '\n\n') + '\n';
    fs.mkdirSync(path.dirname(docPath), { recursive: true });
    fs.writeFileSync(docPath, text);
  }
  // The overview's lesson table (between {/* lessons:start */} and {/* lessons:end */}), grouped by unit.
  const overview = path.join(TRAINING_DIR, '..', 'docs', path.dirname(course.lessons[0].doc), 'OVERVIEW.mdx');
  if (fs.existsSync(overview)) {
    const units = [];
    for (const [i, l] of course.lessons.entries()) {
      const unit = l.unit ?? 'Lessons';
      if (units.at(-1)?.unit !== unit) units.push({ unit, links: [] });
      units.at(-1).links.push(`[${i + 1}](./${path.basename(l.doc)}.mdx)`);
    }
    const table = ['| Unit | Lessons | |', '| --- | --- | --- |', ...units.map((u) => `| ${u.unit} | ${u.links.length} | ${u.links.join(', ')} |`)].join('\n');
    const text = fs.readFileSync(overview, 'utf8');
    const re = /(\{\/\* lessons:start \*\/\}\n)[\s\S]*?(\{\/\* lessons:end \*\/\})/;
    if (re.test(text)) fs.writeFileSync(overview, text.replace(re, `$1${table}\n$2`));
  }
  console.log(`wrote ${total} pages for ${courseId}`);
}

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
      // Students can read the template repo, so it never gets the finished solution: that goes to
      // the course's mentors-only solutionsRepo (if set). Each lesson's start includes only the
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
        gitIn(dir, 'push', '--quiet', '--force', target, ...refs);
        console.log(`pushed ${snap.name}${isSolution ? ` to ${course.solutionsRepo}` : ''}`);
      }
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
    case 'sync-vendordeps':
      await syncVendordeps();
      break;
    case 'bump': {
      const yearIdx = args.indexOf('--year');
      if (!args[0]) throw new Error('usage: bump <wpilibVersion> [--year <wpilibYear>]');
      await bump(args[0], yearIdx >= 0 ? args[yearIdx + 1] : undefined);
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
      await pages(courses[0]);
      break;
    case 'gompeilib':
      buildGompeilib();
      break;
    case 'bump-gompeilib':
      if (!args[0] || args[0].length < 40) throw new Error('usage: bump-gompeilib <full 40-char commit sha>');
      await bumpGompeilib(args[0]);
      break;
    case 'list':
      for (const id of listCourses()) {
        const c = readCourse(id);
        console.log(`${id}: ${c.title}`);
        for (const l of c.lessons) console.log(`  ${l.id}`);
      }
      break;
    default:
      console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 31).join('\n'));
      process.exit(cmd ? 1 : 0);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(err.message ?? err);
    process.exit(1);
  });
}
