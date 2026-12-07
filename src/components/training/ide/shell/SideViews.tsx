import Link from '@docusaurus/Link';
import clsx from 'clsx';
import { useEffect, useMemo, useState, type JSX } from 'react';
import type { CourseInfo, TreeEntry } from '../api';
import styles from '../ide.module.css';
import { TOOLS, type ToolContext, type ToolId } from '../tools';
import { fileIcon } from './Explorer';

type Hit = { path: string; line: number; column: number; text: string };

/** VS Code's Search view: text in the course's files (src/ only, case-insensitive). */
export function SearchView({
  tree,
  loadAll,
  onOpen,
}: {
  tree: TreeEntry[];
  /** Contents of every searchable file (cached by the IDE). */
  loadAll: () => Promise<Record<string, string>>;
  onOpen: (path: string, line?: number, column?: number) => void;
}): JSX.Element {
  const [query, setQuery] = useState('');
  const [files, setFiles] = useState<Record<string, string>>();
  useEffect(() => {
    void loadAll().then(setFiles);
  }, [loadAll, tree]);

  const hits = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || !files) return [];
    const out: Hit[] = [];
    for (const [path, content] of Object.entries(files)) {
      content.split('\n').forEach((text, i) => {
        const col = text.toLowerCase().indexOf(q);
        if (col >= 0 && out.length < 500) out.push({ path, line: i + 1, column: col + 1, text });
      });
    }
    return out;
  }, [files, query]);
  const byFile = useMemo(() => {
    const m = new Map<string, Hit[]>();
    for (const h of hits) m.set(h.path, [...(m.get(h.path) ?? []), h]);
    return [...m.entries()];
  }, [hits]);

  return (
    <div className={styles.view}>
      <div className={styles.viewTitle}>
        <span>Search</span>
      </div>
      <div className={styles.searchBox}>
        <input autoFocus value={query} placeholder="Search" aria-label="Search" onChange={(e) => setQuery(e.target.value)} />
      </div>
      {query && (
        <div className={styles.searchSummary}>
          {files ? `${hits.length} result${hits.length === 1 ? '' : 's'} in ${byFile.length} file${byFile.length === 1 ? '' : 's'}` : 'Searching…'}
        </div>
      )}
      <div className={styles.treeScroll}>
        {byFile.map(([path, fileHits]) => (
          <div key={path}>
            <div className={styles.treeRow} title={path}>
              <i className={`codicon codicon-${fileIcon(path).icon}`} style={{ color: fileIcon(path).color }} />
              <span className={styles.treeName}>{path.slice(path.lastIndexOf('/') + 1)}</span>
              <span className={styles.muted}>{path.slice(0, path.lastIndexOf('/')).replace(/^src\/main\/java\//, '')}</span>
              <span className={styles.treeCount}>{fileHits.length}</span>
            </div>
            {fileHits.map((h) => {
              const start = Math.max(0, h.column - 1 - 20);
              const q = query.trim().length;
              return (
                <button key={`${h.line}:${h.column}`} type="button" className={styles.searchHit} onClick={() => onOpen(h.path, h.line, h.column)}>
                  {start > 0 && '…'}
                  {h.text.slice(start, h.column - 1).trimStart()}
                  <mark>{h.text.slice(h.column - 1, h.column - 1 + q)}</mark>
                  {h.text.slice(h.column - 1 + q, h.column - 1 + q + 60)}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

/** The WPILib view: the extension's commands as plain buttons, for students who don't know the palette. */
export function WpilibView({
  busy,
  simRunning,
  ready,
  toolCtx,
  openTools,
  onBuild,
  onSimulate,
  onStop,
  onTool,
  onPalette,
}: {
  busy: 'build' | 'sim' | null;
  simRunning: boolean;
  ready: boolean;
  toolCtx: ToolContext;
  openTools: ToolId[];
  onBuild: () => void;
  onSimulate: () => void;
  onStop: () => void;
  onTool: (id: ToolId) => void;
  onPalette: () => void;
}): JSX.Element {
  return (
    <div className={styles.view}>
      <div className={styles.viewTitle}>
        <span>WPILib</span>
      </div>
      <div className={styles.viewSection}>
        <i className="codicon codicon-chevron-down" />
        Robot code
      </div>
      <div className={styles.wpilibButtons}>
        <button type="button" className={styles.vsButton} disabled={!ready || !!busy} onClick={onBuild}>
          <i className={clsx('codicon', busy === 'build' ? 'codicon-loading codicon-modifier-spin' : 'codicon-tools')} />
          Build Robot Code
        </button>
        {simRunning ? (
          <button type="button" className={clsx(styles.vsButton, styles.vsButtonSecondary)} onClick={onStop}>
            <i className="codicon codicon-debug-stop" />
            Stop Simulation
          </button>
        ) : (
          <button type="button" className={styles.vsButton} disabled={!ready || !!busy} onClick={onSimulate}>
            <i className={clsx('codicon', busy === 'sim' ? 'codicon-loading codicon-modifier-spin' : 'codicon-debug-start')} />
            Simulate Robot Code
          </button>
        )}
      </div>
      <div className={styles.viewSection}>
        <i className="codicon codicon-chevron-down" />
        Tools
      </div>
      <div className={styles.toolList}>
        {TOOLS.filter((t) => t.available(toolCtx)).map((t) => (
          <button key={t.id} type="button" className={styles.toolRow} onClick={() => onTool(t.id)} title={t.description}>
            <i className={`codicon codicon-${t.icon}`} />
            <span>
              <span className={styles.toolRowTitle}>{t.title}</span>
              <span className={styles.toolRowDesc}>{t.description}</span>
            </span>
            {openTools.includes(t.id) && <i className={clsx('codicon codicon-check', styles.toolRowOpen)} title="Open" />}
          </button>
        ))}
      </div>
      <p className={styles.viewHint}>
        Every WPILib command is also in the{' '}
        <button type="button" className={styles.linkButton} onClick={onPalette}>
          command palette
        </button>{' '}
        (Ctrl+Shift+P or F1) and behind the <b>W</b> button above the editor.
      </p>
    </div>
  );
}

/** This course's lessons: open a lesson page, or reset the open file to a lesson's start. */
export function LessonsView({
  course,
  lesson,
  activeFile,
  activeWritable,
  onReset,
}: {
  course?: CourseInfo;
  lesson?: string;
  activeFile?: string;
  activeWritable: boolean;
  onReset: (lessonId: string) => void;
}): JSX.Element {
  return (
    <div className={styles.view}>
      <div className={styles.viewTitle}>
        <span>Lessons</span>
      </div>
      <div className={styles.viewSection}>
        <i className="codicon codicon-chevron-down" />
        {course?.title ?? 'Course'}
      </div>
      <div className={styles.treeScroll}>
        {course?.lessons.map((l) => (
          <div key={l.id} className={clsx(styles.lessonRow, l.id === lesson && styles.treeRowActive)}>
            <Link to={`/${l.doc}`} className={styles.lessonLink} title="Open the lesson page">
              <i className="codicon codicon-mortar-board" />
              <span className={styles.treeName}>{l.id.replace(/^(\d+)-/, '$1 ').replace(/-/g, ' ')}</span>
            </Link>
            <button
              type="button"
              className={styles.rowAction}
              disabled={!activeFile || !activeWritable}
              title={activeFile ? `Reset ${activeFile.slice(activeFile.lastIndexOf('/') + 1)} to the start of this lesson` : 'Open a file first'}
              aria-label="Reset the open file to the start of this lesson"
              onClick={() => onReset(l.id)}>
              <i className="codicon codicon-discard" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
