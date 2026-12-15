// Web worker: runs one compiled snippet, then the page terminates it. Takes {wasm}, posts
// {out: [{err, text}]}, {points: [{key, t, value}]} and at the end {done: true, threw?, exit?, stopped?}.
import { load } from './compiler.wasm-runtime.js';

const MAX_TEXT = 100_000;
const MAX_POINTS = 60_000;

let lines = [];
let points = [];
let size = 0;
let count = 0;
let sent = performance.now();
let threw = false;
let ended = false;

function flush() {
  if (lines.length) postMessage({ out: lines });
  if (points.length) postMessage({ points });
  lines = [];
  points = [];
  sent = performance.now();
}

function end(how) {
  if (ended) return;
  ended = true;
  flush();
  postMessage({ done: true, threw, ...how });
}

class TooMuch extends Error {}

function line(err, text, newline) {
  // Logger.recordOutput and the launcher talk to the page through marked lines (kit/).
  if (text.startsWith('\u0001')) {
    const [, key, t, value] = text.split('\u0001');
    points.push({ key, t: Number(t), value: value.startsWith('"') ? value.slice(1) : value === 'true' ? true : value === 'false' ? false : Number(value) });
    count += 1;
  } else if (text.startsWith('\u0002')) threw = true;
  else {
    // Classes typed in a snippet are nested in one of ours (src/components/playground/wrap.ts).
    text = text.replaceAll('Snippet$', '');
    lines.push({ err, text: newline ? `${text}\n` : text });
    size += text.length + 1;
  }
  if (size > MAX_TEXT || count > MAX_POINTS) {
    end({ stopped: 'output' });
    throw new TooMuch();
  }
  if (performance.now() - sent > 60) flush();
}

const buffers = { false: '', true: '' };
const put = (err) => (c) => {
  if (ended) throw new TooMuch();
  if (c === 10) {
    const text = buffers[err];
    buffers[err] = '';
    line(err, text, true);
  } else buffers[err] += String.fromCharCode(c);
};

onmessage = async ({ data }) => {
  const rest = () => {
    for (const err of [false, true]) if (buffers[err]) line(err, buffers[err], false);
  };
  try {
    const module = await load(data.wasm, {
      installImports: (o) => {
        o.teavmConsole = { putcharStdout: put(false), putcharStderr: put(true) };
      },
      onExit: (exit) => {
        rest();
        end({ exit });
      },
    });
    await module.exports.main([]);
    rest();
    end({});
  } catch (e) {
    if (ended) return;
    rest();
    const stack = e instanceof RangeError;
    threw = true;
    lines.push({ err: true, text: stack ? 'Exception in thread "main" java.lang.StackOverflowError: a method kept calling itself\n' : `${e?.message ?? e}\n` });
    end({});
  }
};
