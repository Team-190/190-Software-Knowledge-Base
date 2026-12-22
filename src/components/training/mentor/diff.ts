/** A line of a two-version comparison: kept, added (only in the newer), or removed (only in the older). */
export type DiffLine = { kind: 'same' | 'add' | 'del'; text: string; n?: number };

/**
 * Line diff of two versions of a file (longest common subsequence), for the typing replay. Files
 * past a few thousand lines are compared by their changed middle only, so this stays quick.
 */
export function diffLines(before: string, after: string): DiffLine[] {
  const a = before.split('\n');
  const b = after.split('\n');
  // Common start and end need no table.
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  let end = 0;
  while (end < a.length - start && end < b.length - start && a[a.length - 1 - end] === b[b.length - 1 - end]) end++;
  const am = a.slice(start, a.length - end);
  const bm = b.slice(start, b.length - end);
  const out: DiffLine[] = a.slice(0, start).map((text) => ({ kind: 'same' as const, text }));
  if (am.length * bm.length > 4_000_000) {
    out.push(...am.map((text) => ({ kind: 'del' as const, text })), ...bm.map((text) => ({ kind: 'add' as const, text })));
  } else {
    const w = bm.length + 1;
    const lcs = new Uint32Array((am.length + 1) * w);
    for (let i = am.length - 1; i >= 0; i--) {
      for (let j = bm.length - 1; j >= 0; j--) {
        lcs[i * w + j] = am[i] === bm[j] ? lcs[(i + 1) * w + j + 1] + 1 : Math.max(lcs[(i + 1) * w + j], lcs[i * w + j + 1]);
      }
    }
    let i = 0;
    let j = 0;
    while (i < am.length || j < bm.length) {
      if (i < am.length && j < bm.length && am[i] === bm[j]) {
        out.push({ kind: 'same', text: am[i] });
        i++;
        j++;
      } else if (j < bm.length && (i >= am.length || lcs[i * w + j + 1] > lcs[(i + 1) * w + j])) {
        // Ties go to the removal first, so a changed line reads old then new.
        out.push({ kind: 'add', text: bm[j++] });
      } else out.push({ kind: 'del', text: am[i++] });
    }
  }
  out.push(...a.slice(a.length - end).map((text) => ({ kind: 'same' as const, text })));
  // Line numbers in the newer version.
  let n = 0;
  for (const l of out) if (l.kind !== 'del') l.n = ++n;
  return out;
}
