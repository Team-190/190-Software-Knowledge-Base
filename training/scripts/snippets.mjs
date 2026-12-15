/**
 * Compiles and runs every runnable snippet (```java run) in docs/ with the same compiler, kit and
 * wrapper the page uses (platform/java-playground/dist, src/components/playground/wrap.ts).
 *
 *   run            has to compile and finish without an exception
 *   run fails      has to be a compile error (the page is about that mistake)
 *   run throws     has to end with an uncaught exception
 *   run loops      has to still be going when it's stopped
 *
 * A comment `// Prints X` in a snippet is checked too: X has to be printed, in order.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { Worker } from 'node:worker_threads';
import { splitSetup, tidy, wrap } from '../../src/components/playground/wrap.ts';

const FENCE = /^([ \t]*)```java[ \t]+run\b([^\n]*)\n([\s\S]*?)^\1```[ \t]*$/gm;

/** The page's worker script, in a Node thread: the same messages, and files instead of URLs. */
function startWorker(dist, file) {
  const boot = `
    import { parentPort } from 'node:worker_threads';
    import { readFile } from 'node:fs/promises';
    globalThis.onmessage = null;
    globalThis.postMessage = (m) => parentPort.postMessage(m);
    globalThis.fetch = async (url) => { const b = await readFile(new URL(url)); return { ok: true, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }; };
    await import(${JSON.stringify(pathToFileURL(path.join(dist, file)).href)});
    parentPort.on('message', (data) => globalThis.onmessage({ data }));
  `;
  return new Worker(new URL(`data:text/javascript,${encodeURIComponent(boot)}`), { execArgv: ['--no-warnings'] });
}

function runWasm(dist, wasm, ms) {
  return new Promise((resolve) => {
    const w = startWorker(dist, 'run.js');
    let out = '';
    let points = 0;
    const end = (how) => {
      clearTimeout(timer);
      void w.terminate();
      resolve({ out, points, ...how });
    };
    const timer = setTimeout(() => end({ loops: true }), ms);
    w.on('message', (m) => {
      for (const o of m.out ?? []) out += o.text;
      points += m.points?.length ?? 0;
      if (m.done) end(m.stopped ? { loops: true } : { threw: m.threw });
    });
    w.on('error', (e) => end({ threw: true, out: `${out}${e}` }));
    w.postMessage({ wasm });
  });
}

/** Every runnable fence under a folder: {file, line, expect, source, input}. */
export function findSnippets(dir) {
  const found = [];
  for (const name of fs.readdirSync(dir, { recursive: true }).sort()) {
    if (!/\.mdx?$/.test(name)) continue;
    const file = path.join(dir, name);
    const text = fs.readFileSync(file, 'utf8');
    for (const m of text.matchAll(FENCE)) {
      const indent = new RegExp(`^${m[1]}`, 'gm');
      found.push({
        file,
        line: text.slice(0, m.index).split('\n').length,
        expect: /\b(fails|throws|loops)\b/.exec(m[2].replace(/"[^"]*"/g, ''))?.[1] ?? 'runs',
        input: /\binput="([^"]*)"/.exec(m[2])?.[1].replace(/\\n/g, '\n') ?? '',
        source: m[1] ? m[3].replace(indent, '') : m[3],
      });
    }
  }
  return found;
}

/** Returns the number of broken snippets. */
export async function checkSnippets(repoRoot, { only, verbose } = {}) {
  const dist = path.join(repoRoot, 'platform/java-playground/dist');
  if (!fs.existsSync(path.join(dist, 'compiler.wasm')) || !fs.existsSync(path.join(dist, 'robot.jar'))) throw new Error('build the playground first: platform/java-playground/build.sh');
  const snippets = findSnippets(path.join(repoRoot, 'docs')).filter((s) => !only || s.file.includes(only));
  const compiler = startWorker(dist, 'compile.js');
  const waiting = new Map();
  compiler.on('message', (m) => waiting.get(m.id)?.(m));
  compiler.on('error', (e) => {
    for (const done of waiting.values()) done({ ok: false, problems: [], failed: String(e) });
  });
  let broken = 0;
  for (const [id, s] of snippets.entries()) {
    const { setup, code } = splitSetup(s.source);
    const program = wrap(code, setup, `${s.input}\n`);
    const result = await (async () => {
      if (program.problems.length) return { is: 'fails', why: program.problems.map((p) => `${p.place.part} line ${p.place.line}: ${p.message}`).join('\n') };
      const r = await new Promise((resolve) => {
        waiting.set(id, resolve);
        compiler.postMessage({ id, files: program.files, jars: program.jars });
      });
      waiting.delete(id);
      if (r.failed) return { is: 'crashes the compiler', why: r.failed };
      if (!r.ok) return { is: 'fails', why: r.problems.map((p) => `${program.place(p.line)?.part ?? '?'} line ${program.place(p.line)?.line ?? '?'}: ${tidy(p.message)}`).join('\n') };
      const ran = await runWasm(dist, r.wasm, 4000);
      return { is: ran.loops ? 'loops' : ran.threw ? 'throws' : 'runs', why: ran.out, points: ran.points };
    })();
    const errors = [];
    if (result.is !== s.expect) errors.push(`expected it to be "${s.expect}", but it ${result.is}`);
    else if (result.is === 'runs' || result.is === 'throws') {
      let from = 0;
      for (const m of code.matchAll(/\/\/ Prints (.+)$/gm)) {
        const at = result.why.indexOf(m[1].trim(), from);
        if (at < 0) errors.push(`the comment says it prints "${m[1].trim()}", and it doesn't (there)`);
        else from = at + m[1].trim().length;
      }
      if (!result.why.trim() && !result.points) errors.push('it prints and logs nothing, so there is nothing to see');
    }
    const where = `${path.relative(repoRoot, s.file)}:${s.line}`;
    if (errors.length) {
      broken += 1;
      console.error(`✗ ${where}: ${errors.join('; ')}\n${result.why.replace(/^/gm, '    ')}`);
    } else if (verbose) console.log(`✓ ${where} (${s.expect}${result.points ? `, ${result.points} points` : ''})\n${result.why.trimEnd().slice(0, 300).replace(/^/gm, '    ')}`);
  }
  await compiler.terminate();
  console.log(`${snippets.length} runnable snippets, ${broken} broken`);
  return broken;
}
