// Web worker: javac + TeaVM. {id, files: {path: source}, jars: [name]} -> {id, ok, problems, wasm?}
// Loaded once per page, on the first Run. The wasm it returns runs in run.js.
import { load } from './compiler.wasm-runtime.js';

const bytes = async (name) => {
  const res = await fetch(new URL(name, import.meta.url));
  if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`);
  return new Int8Array(await res.arrayBuffer());
};

const ready = (async () => {
  const [lib, sdk, classlib] = await Promise.all([
    bytes('compiler.wasm').then((b) => load(b)),
    bytes('compile-classlib-teavm.bin'),
    bytes('runtime-classlib-teavm.bin'),
  ]);
  const compiler = lib.exports.createCompiler();
  compiler.setSdk(sdk);
  compiler.setTeaVMClasslib(classlib);
  return compiler;
})();

const jars = new Map();
const added = new Set();

async function compile({ files, jars: needed }) {
  const compiler = await ready;
  for (const name of needed) {
    if (!jars.has(name)) jars.set(name, bytes(name));
    const jar = await jars.get(name);
    if (!added.has(name)) {
      added.add(name);
      compiler.addJarFile(jar);
    }
  }
  const problems = [];
  const listener = compiler.onDiagnostic((d) =>
    problems.push({ severity: d.severity, file: d.fileName, line: d.lineNumber, column: d.columnNumber, message: d.message }),
  );
  try {
    compiler.clearSourceFiles();
    compiler.clearOutputFiles();
    for (const [path, source] of Object.entries(files)) compiler.addSourceFile(path, source);
    if (!compiler.compile()) return { ok: false, problems };
    const ok = await compiler.generateWebAssembly({ outputName: 'app', mainClass: 'Launch' });
    return ok ? { ok, problems, wasm: compiler.getWebAssemblyOutputFile('app.wasm') } : { ok, problems };
  } finally {
    listener.destroy();
  }
}

let queue = Promise.resolve();
onmessage = ({ data }) => {
  queue = queue.then(() => compile(data)).then(
    (r) => postMessage({ id: data.id, ...r }),
    (e) => postMessage({ id: data.id, ok: false, problems: [], failed: String(e?.message ?? e) }),
  );
};
