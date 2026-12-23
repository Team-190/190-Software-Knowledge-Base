const STUDENT_START = /^(\s*)\/\/\s*#student\s+(\S+)\s*(.*)$/;
const STUDENT_ELSE = /^\s*\/\/\s*#else\s*$/;
const STUDENT_END = /^\s*\/\/\s*#endstudent\b/;

/**
 * The starter view of a training source file: every `// #student` block (code the student writes
 * in some lesson) becomes the TODO the student sees, so lesson pages can show real code without ever
 * showing an answer. Mirrors applyStudentBlocks() in training/templates/scripts/training.mjs.
 */
export function toStarter(source: string): string {
  const lines = source.replace(/\r\n/g, '\n').split('\n');
  const out: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    const m = STUDENT_START.exec(lines[i]);
    if (!m) {
      out.push(lines[i]);
      continue;
    }
    const [, indent, id, hint] = m;
    const placeholder: string[] = [];
    let inElse = false;
    let hasElse = false;
    let j = i + 1;
    for (; j < lines.length && !STUDENT_END.test(lines[j]); j++) {
      if (STUDENT_ELSE.test(lines[j])) inElse = hasElse = true;
      else if (inElse) placeholder.push(lines[j].replace(/^(\s*)\/\/ ?/, '$1'));
    }
    out.push(`${indent}// TODO(${id}): ${hint || 'write this part (see the lesson)'}`);
    if (hasElse) out.push(...placeholder);
    else out.push(`${indent}throw new UnsupportedOperationException("TODO(${id})");`);
    i = j;
  }
  return out.join('\n');
}

const REGION = /^\s*\/\/\s*#region\s+(\S+)/;
const END_REGION = /^\s*\/\/\s*#endregion\b/;

/**
 * Pulls one `// #region <name>` ... `// #endregion` block out of a training source file, removes
 * any nested region markers, and strips the common indentation. With no region, returns the whole
 * file minus markers. Throws on a missing region so a renamed region fails the docs build instead
 * of silently showing nothing.
 */
export function extractRegion(source: string, region?: string): string {
  const lines = toStarter(source).split('\n');
  let picked: string[];
  if (!region) {
    picked = lines;
  } else {
    const start = lines.findIndex((l) => REGION.exec(l)?.[1] === region);
    if (start < 0) throw new Error(`Snippet region "${region}" not found`);
    let depth = 0;
    let end = -1;
    for (let i = start; i < lines.length; i++) {
      if (REGION.test(lines[i])) depth++;
      else if (END_REGION.test(lines[i]) && --depth === 0) {
        end = i;
        break;
      }
    }
    if (end < 0) throw new Error(`Snippet region "${region}" is never closed`);
    picked = lines.slice(start + 1, end);
  }
  picked = picked.filter((l) => !REGION.test(l) && !END_REGION.test(l));
  while (picked.length && picked[0].trim() === '') picked.shift();
  while (picked.length && picked[picked.length - 1].trim() === '') picked.pop();
  const indent = Math.min(
    ...picked.filter((l) => l.trim()).map((l) => l.match(/^ */)![0].length),
  );
  return picked.map((l) => l.slice(Number.isFinite(indent) ? indent : 0)).join('\n');
}


/**
 * The lines around a lesson's TODO(s) in the starter view of a file: what the student will see
 * when they open it. Only TODO stubs are ever shown for student code, never the answer.
 */
export function extractTodo(source: string, lesson: string, context = 4): string {
  // Region markers are for <Snippet>; students never see them.
  const lines = toStarter(source)
    .split('\n')
    .filter((l) => !REGION.test(l) && !END_REGION.test(l));
  const hits = lines.flatMap((l, i) => (l.includes(`TODO(${lesson})`) ? [i] : []));
  if (!hits.length) throw new Error(`No TODO(${lesson}) in this file`);
  const keep = new Set<number>();
  for (const h of hits) {
    // the TODO comment, its placeholder line(s), and some surrounding context
    for (let i = Math.max(0, h - context); i <= Math.min(lines.length - 1, h + context + 1); i++) keep.add(i);
  }
  const out: string[] = [];
  let last = -2;
  for (const i of [...keep].sort((a, b) => a - b)) {
    if (i > last + 1 && out.length) out.push('    // ...');
    out.push(lines[i]);
    last = i;
  }
  const indent = Math.min(...out.filter((l) => l.trim()).map((l) => l.match(/^ */)![0].length));
  return out.map((l) => l.slice(indent)).join('\n');
}
