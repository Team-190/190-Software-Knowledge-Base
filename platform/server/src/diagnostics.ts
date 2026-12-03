export type Diagnostic = {
  /** Workspace-relative path, e.g. src/main/java/first/robot/Robot.java */
  file: string;
  line: number;
  column: number;
  severity: 'error' | 'warning';
  message: string;
};

// javac: /abs/path/src/main/java/first/robot/Robot.java:12: error: ';' expected
const HEADER = /^(?<file>\/[^:]+\.java):(?<line>\d+): (?<sev>error|warning): (?<msg>.*)$/;

/**
 * Parses javac output (as printed by Gradle) into editor markers. javac prints the source line and
 * a caret under the problem; the caret's position gives the column.
 */
export function parseJavacOutput(output: string, workspaceRoot: string): Diagnostic[] {
  const lines = output.split(/\r?\n/);
  const root = workspaceRoot.endsWith('/') ? workspaceRoot : workspaceRoot + '/';
  const seen = new Set<string>();
  const out: Diagnostic[] = [];
  for (let i = 0; i < lines.length; i++) {
    const m = HEADER.exec(lines[i].trim());
    if (!m?.groups) continue;
    const { file, line, sev, msg } = m.groups;
    if (!file.startsWith(root)) continue;
    // Gradle sometimes re-prints javac output indented (e.g. in the failure summary). javac prints
    // the source line verbatim plus a caret line; both carry the same extra prefix as the header.
    const prefix = lines[i].length - lines[i].trimStart().length;
    let column = 1;
    const detail: string[] = [];
    for (let j = i + 1; j < Math.min(i + 8, lines.length); j++) {
      const text = lines[j];
      if (HEADER.test(text.trim())) break;
      if (text.trim() === '^') {
        column = text.indexOf('^') - prefix + 1;
        continue;
      }
      if (/^\s+(symbol|location|required|found|reason):/.test(text)) detail.push(text.trim());
    }
    const diag: Diagnostic = {
      file: file.slice(root.length),
      line: Number(line),
      column: Math.max(1, column),
      severity: sev as Diagnostic['severity'],
      message: [msg, ...detail].join('\n'),
    };
    const key = `${diag.file}:${diag.line}:${diag.column}:${diag.message}`;
    if (!seen.has(key)) {
      seen.add(key);
      out.push(diag);
    }
  }
  return out;
}
