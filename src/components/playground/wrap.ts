/**
 * Turns a snippet from the docs into a Java program. A snippet may be a whole class, a few bare
 * statements, or a mix of statements, methods and classes: statements go in a main method, methods
 * and classes beside it. Every piece keeps its column, and a map of line numbers takes the
 * compiler's messages back to what the student typed.
 *
 * Pure TypeScript with no imports: the page, the tests and `npm run training -- snippets` share it.
 */
export type Place = { part: 'setup' | 'code'; /** 1-based. */ line: number };
export type Program = {
  files: Record<string, string>;
  jars: string[];
  /** Where a line of Snippet.java came from; undefined for lines added here. */
  place: (line: number) => Place | undefined;
  /** Mistakes that would make the compiler point at the wrong spot (unmatched braces), found first. */
  problems: { place: Place; message: string }[];
  /** Reads typed input: the page shows an input box. */
  reads: boolean;
};

type Kind = 'header' | 'member' | 'type' | 'statement';
type Piece = { kind: Kind; start: number; end: number };

const WORD = /^[A-Za-z_$][\w$]*/;
const TYPE = /^(?:@\w+(?:\([^)]*\))?\s*|(?:public|private|protected|static|final|abstract|sealed|non-sealed|strictfp)\s+)*(?:class|interface|enum|record|@interface)\s+[A-Za-z_$]/;
const ACCESS = /^(?:@\w+(?:\([^)]*\))?\s*)*(?:public|private|protected|static)\b/;
/** Annotations and modifiers, type parameters, a return type, a name, then its parameters. */
const METHOD = /^(?:@\w+(?:\([^)]*\))?\s*|(?:public|private|protected|static|final|abstract|synchronized)\s+)*(?:<[^()]*?>\s*)?([A-Za-z_$][\w$.]*(?:\s*<[^()]*>)?(?:\s*\[\s*\])*)\s+([A-Za-z_$][\w$]*)\s*\(/;
const NOT_A_TYPE = new Set(['new', 'return', 'throw', 'else', 'case', 'yield', 'assert', 'do', 'try', 'if', 'for', 'while', 'switch', 'catch', 'synchronized']);

/** Comments and the insides of strings blanked out, the same length, so braces can be counted. */
export function blank(src: string): string {
  const out = src.split('');
  const hide = (from: number, to: number) => {
    for (let i = from; i < to && i < out.length; i++) if (out[i] !== '\n') out[i] = ' ';
  };
  for (let i = 0; i < src.length; ) {
    if (src.startsWith('//', i)) {
      const end = src.indexOf('\n', i);
      const to = end < 0 ? src.length : end;
      hide(i, to);
      i = to;
    } else if (src.startsWith('/*', i)) {
      const end = src.indexOf('*/', i + 2);
      const to = end < 0 ? src.length : end + 2;
      hide(i, to);
      i = to;
    } else if (src.startsWith('"""', i)) {
      let to = i + 3;
      while (to < src.length && !src.startsWith('"""', to)) to += src[to] === '\\' ? 2 : 1;
      hide(i + 1, to + 2);
      i = to + 3;
    } else if (src[i] === '"' || src[i] === "'") {
      let to = i + 1;
      while (to < src.length && src[to] !== src[i] && src[to] !== '\n') to += src[to] === '\\' ? 2 : 1;
      hide(i + 1, to);
      i = to + 1;
    } else i++;
  }
  return out.join('');
}

function classify(text: string): Kind {
  const t = text.trimStart();
  if (/^(?:package|import)\s/.test(t)) return 'header';
  if (TYPE.test(t)) return 'type';
  const method = METHOD.exec(t);
  if (method && !NOT_A_TYPE.has(method[1]) && !NOT_A_TYPE.has(method[2]) && /\)\s*(?:throws\s+[\w.,\s]+)?[{;]/.test(t)) return /^\s*[^{]*\)\s*;/.test(t) && !ACCESS.test(t) ? 'statement' : 'member';
  return ACCESS.test(t) ? 'member' : 'statement';
}

/** Top-level pieces, in order. A statement may come out in two pieces (`try {}` then `catch {}`): they stay next to each other. */
function split(code: string): { pieces: Piece[]; problems: { at: number; message: string }[] } {
  const pieces: Piece[] = [];
  const problems: { at: number; message: string }[] = [];
  const open: { c: string; at: number }[] = [];
  const pair: Record<string, string> = { '}': '{', ')': '(', ']': '[' };
  let start = 0;
  const cut = (end: number) => {
    const text = code.slice(start, end);
    if (text.trim()) pieces.push({ kind: classify(text), start, end });
    start = end;
  };
  for (let i = 0; i < code.length; i++) {
    const c = code[i];
    if (c === '{' || c === '(' || c === '[') open.push({ c, at: i });
    else if (c in pair) {
      const top = open.pop();
      if (!top) problems.push({ at: i, message: `This ${c} has no ${pair[c]} before it to match.` });
      else if (top.c !== pair[c]) {
        problems.push({ at: top.at, message: `This ${top.c} is never closed.` });
        break;
      } else if (c === '}' && !open.length && !/^\s*[;,.)]/.test(code.slice(i + 1))) cut(i + 1);
    } else if (c === ';' && !open.length) cut(i + 1);
    if (problems.length) break;
  }
  if (!problems.length && open.length) problems.push({ at: open[open.length - 1].at, message: `This ${open[open.length - 1].c} is never closed.` });
  cut(code.length);
  return { pieces, problems };
}

/** `nextLine` etc. need it; the kit has one with the same name in its own package. */
const SCANNER = /\bjava\.util\.Scanner\b/g;

export function wrap(code: string, setup = '', input = ''): Program {
  const all = setup ? `${setup}\n${code}` : code;
  const setupLines = setup ? setup.split('\n').length : 0;
  const lineAt = (at: number) => all.slice(0, at).split('\n').length;
  const toPlace = (line: number): Place => (line > setupLines ? { part: 'code', line: line - setupLines } : { part: 'setup', line });

  const bare = blank(all);
  const { pieces, problems } = split(bare);
  const out: string[] = [];
  const from: (number | undefined)[] = [];
  const add = (line: string, source?: number) => {
    out.push(line);
    from.push(source);
  };
  const emit = (piece: Piece, text = all.slice(piece.start, piece.end)) => {
    // The comment above a piece belongs to it, and a piece that starts mid-line keeps its column.
    const column = piece.start - (all.lastIndexOf('\n', piece.start - 1) + 1);
    const first = lineAt(piece.start);
    const safe = piece.kind === 'header' ? text : hideZero(text, blank(text));
    `${' '.repeat(column)}${safe}`.split('\n').forEach((l, i) => l.trim() && add(l, first + i));
  };
  const withoutAccess = (p: Piece) => {
    const text = all.slice(p.start, p.end);
    const hidden = bare.slice(p.start, p.end);
    const m = /^(\s*(?:@\w+(?:\([^)]*\))?\s*)*)((?:(?:public|private|protected|static)\s+)+)/.exec(hidden);
    return m ? text.slice(0, m[1].length) + ' '.repeat(m[2].length) + text.slice(m[1].length + m[2].length) : text;
  };

  for (const p of pieces.filter((x) => x.kind === 'header')) {
    const text = all.slice(p.start, p.end);
    // A package line is right in a robot project, but there's only one file here.
    if (!/^\s*package\s/.test(bare.slice(p.start, p.end))) emit(p, text.replace(SCANNER, 'frc190.practice.Scanner'));
  }
  const wild = /^\s*import\s+java\.util\.\*\s*;/m.test(bare);
  if (wild) add('import frc190.practice.Scanner;');
  add('public class Snippet {');
  if (DIVIDE_BY_ZERO.test(bare)) add(NO_ZERO);
  DIVIDE_BY_ZERO.lastIndex = 0;

  // A class with its own main method is the program; otherwise the statements are.
  const own = pieces.find((p) => p.kind === 'type' && /\bstatic\s+(?:public\s+)?void\s+main\s*\(\s*String\b/.test(bare.slice(p.start, p.end)));
  const statements = pieces.filter((p) => p.kind === 'statement');
  for (const p of pieces.filter((x) => x.kind === 'type' || x.kind === 'member')) {
    add('static');
    emit(p, withoutAccess(p));
  }
  const ownName = own && WORD.exec(bare.slice(own.start, own.end).replace(/^[\s\S]*?\b(?:class|interface|enum|record)\s+/, ''))?.[0];
  const ownMain = pieces.some((p) => p.kind === 'member' && /\bvoid\s+main\s*\(\s*String\b/.test(bare.slice(p.start, p.end)));
  if (statements.length || (!ownName && !ownMain)) {
    add('static void runSnippet() throws Throwable {');
    for (const p of statements) emit(p);
    add('}');
  } else add(`static void runSnippet() throws Throwable { ${ownName ? `${ownName}.` : ''}main(new String[0]); }`);
  add('}');

  return {
    files: {
      'Snippet.java': out.join('\n'),
      'Launch.java': `public class Launch { public static void main(String[] args) { frc190.practice.Scanner.input = ${JSON.stringify(input)}; frc190.practice.Launcher.launch(() -> Snippet.runSnippet()); } }`,
    },
    jars: /\b(?:org\.wpilib|org\.littletonrobotics|frc190\.practice)\b/.test(bare) ? ['basics.jar', 'robot.jar'] : ['basics.jar'],
    place: (line) => {
      // The end of the file, or a line added here: the nearest typed line above it.
      for (let i = Math.min(line, from.length) - 1; i >= 0; i--) if (from[i] !== undefined) return toPlace(from[i]!);
      return undefined;
    },
    problems: problems.map((p) => ({ place: toPlace(lineAt(p.at)), message: p.message })),
    reads: /\bnew\s+Scanner\s*\(/.test(bare),
  };
}

/**
 * `10 / 0`: the browser compiler works constant divisions out early and crashes on this one. Dividing
 * by a field that's 0 does what Java does, at run time. The same for `%`.
 */
const DIVIDE_BY_ZERO = /([/%]=?\s*)0(?![\w.])/g;
const NO_ZERO = 'static int zero$ = 0;';
function hideZero(text: string, bare: string): string {
  let out = '';
  let last = 0;
  for (const m of bare.matchAll(DIVIDE_BY_ZERO)) {
    const at = m.index + m[1].length;
    out += `${text.slice(last, at)}Snippet.zero$`;
    last = at + 1;
  }
  return out + text.slice(last);
}

/** A fence's `// #setup` … `// #endsetup` part, shown folded above the editor, and the rest. */
export function splitSetup(fence: string): { setup: string; code: string } {
  const m = /^[ \t]*\/\/ #setup[^\n]*\n([\s\S]*?)^[ \t]*\/\/ #endsetup[^\n]*\n?/m.exec(fence);
  if (!m) return { setup: '', code: fence.replace(/\n+$/, '') };
  return { setup: m[1].replace(/\n+$/, ''), code: (fence.slice(0, m.index) + fence.slice(m.index + m[0].length)).replace(/^\n+|\n+$/g, '') };
}

/** The compiler's message in a student's words: our wrapper's names taken back out. */
export function tidy(message: string): string {
  return message
    .replace(/\bSnippet\.(?=\w)/g, '')
    .replace(/\n\s*location:\s*(?:class Snippet|variable .* of type .*)\s*$/m, '')
    .replace(/\bfrc190\.practice\.Scanner\b/g, 'java.util.Scanner')
    // TeaVM's message for a class its library leaves out; the name doesn't come through.
    .replace(/^.*\{\{\w+\}\}.*$/m, "This uses a part of Java that the browser version doesn't have. It works in a real project.")
    .replace('reached end of file while parsing', 'reached the end: something is missing, like a } or a ;')
    .trim();
}
