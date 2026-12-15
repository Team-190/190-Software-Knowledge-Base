import type { Program } from './wrap';

/**
 * The page's end of the two workers in platform/java-playground/web: one compiler for the page,
 * loaded on the first Run, and a fresh worker for every run, so Stop can end anything.
 */
export type Problem = { severity: string; file?: string; line: number; column: number; message: string };
export type Out = { err: boolean; text: string };
export type Point = { key: string; t: number; value: number | string | boolean };
export type Ended = { threw?: boolean; exit?: number; stopped?: 'output' | 'time' | 'student' };

type Compiled = { id: number; ok: boolean; problems: Problem[]; wasm?: Int8Array; failed?: string };

const BASE = '/playground/';
/** A snippet that's still going after this is stuck in a loop. */
const MAX_MS = 20_000;
const COMPILE_MS = 60_000;

let compiler: Worker | undefined;
let nextId = 0;
const waiting = new Map<number, (r: Compiled) => void>();

function getCompiler(): Worker {
  if (compiler) return compiler;
  const w = new Worker(`${BASE}compile.js`, { type: 'module' });
  compiler = w;
  const fail = (failed: string) => {
    if (compiler === w) compiler = undefined;
    w.terminate();
    for (const [id, done] of waiting) done({ id, ok: false, problems: [], failed });
    waiting.clear();
  };
  w.onmessage = ({ data }: MessageEvent<Compiled>) => {
    waiting.get(data.id)?.(data);
    waiting.delete(data.id);
    // A crash inside the compiler can leave it unusable: start a new one next time.
    if (data.failed) fail(data.failed);
  };
  w.onerror = (e) => fail(e.message || 'the compiler could not load');
  return w;
}

/** Garbage-collected WebAssembly: every current browser; without it snippets stay plain code. */
export function canRun(): boolean {
  try {
    return WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 3, 1, 95, 0])) && typeof Worker === 'function';
  } catch {
    return false;
  }
}

export function compile(program: Program): Promise<Compiled> {
  const id = ++nextId;
  return new Promise((resolve) => {
    const late = setTimeout(() => {
      waiting.delete(id);
      compiler?.terminate();
      compiler = undefined;
      resolve({ id, ok: false, problems: [], failed: 'the compiler took too long' });
    }, COMPILE_MS);
    waiting.set(id, (r) => {
      clearTimeout(late);
      resolve(r);
    });
    getCompiler().postMessage({ id, files: program.files, jars: program.jars });
  });
}

export function run(wasm: Int8Array, on: { out: (o: Out[]) => void; points: (p: Point[]) => void; end: (e: Ended) => void }): { stop: () => void } {
  const w = new Worker(`${BASE}run.js`, { type: 'module' });
  let over = false;
  const finish = (e: Ended) => {
    if (over) return;
    over = true;
    clearTimeout(late);
    w.terminate();
    on.end(e);
  };
  const late = setTimeout(() => finish({ stopped: 'time' }), MAX_MS);
  w.onmessage = ({ data }) => {
    if (over) return;
    if (data.out) on.out(data.out);
    if (data.points) on.points(data.points);
    if (data.done) finish(data);
  };
  w.onerror = (e) => {
    on.out([{ err: true, text: `${e.message || 'The program could not start.'}\n` }]);
    finish({ threw: true });
  };
  w.postMessage({ wasm });
  return { stop: () => finish({ stopped: 'student' }) };
}
