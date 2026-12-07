import clsx from 'clsx';
import { useMemo, type JSX } from 'react';
import type { Diagnostic, TreeEntry } from '../api';
import styles from '../ide.module.css';

type Node = { name: string; path: string; dirs: Map<string, Node>; files: TreeEntry[] };

function build(tree: TreeEntry[]): Node {
  const root: Node = { name: '', path: '', dirs: new Map(), files: [] };
  for (const e of tree) {
    const parts = e.path.split('/');
    let node = root;
    for (const part of parts.slice(0, -1)) {
      let next = node.dirs.get(part);
      if (!next) {
        next = { name: part, path: node.path ? `${node.path}/${part}` : part, dirs: new Map(), files: [] };
        node.dirs.set(part, next);
      }
      node = next;
    }
    node.files.push(e);
  }
  return root;
}

/** VS Code's "compact folders": a folder whose only child is a folder shows as `a/b/c`. */
function compact(node: Node): Node {
  let n = node;
  let name = n.name;
  while (n.files.length === 0 && n.dirs.size === 1) {
    n = [...n.dirs.values()][0];
    name = `${name}/${n.name}`;
  }
  return { ...n, name };
}

export function fileIcon(path: string): { icon: string; color: string } {
  if (path.endsWith('.java')) return { icon: 'file-code', color: '#e76f00' };
  if (path.endsWith('.json')) return { icon: 'json', color: '#cbcb41' };
  if (path.endsWith('.gradle')) return { icon: 'gear', color: '#02a4c4' };
  if (path.endsWith('.path') || path.endsWith('.auto') || path.endsWith('.traj') || path.endsWith('.chor')) return { icon: 'map', color: '#6ab04c' };
  if (path.endsWith('.md')) return { icon: 'markdown', color: '#519aba' };
  return { icon: 'file', color: '#c5c5c5' };
}

/** Folders opened on first visit: the robot's Java package, so Robot.java is one click away. */
export function defaultExpanded(tree: TreeEntry[]): string[] {
  const robot = tree.find((e) => e.path.endsWith('/Robot.java'))?.path ?? tree.find((e) => e.writable)?.path;
  if (!robot) return [];
  const parts = robot.split('/').slice(0, -1);
  return parts.map((_, i) => parts.slice(0, i + 1).join('/'));
}

export default function Explorer({
  title,
  tree,
  active,
  expanded,
  diagnostics,
  onToggle,
  onOpen,
  onCollapseAll,
  onTitleClick,
}: {
  title: string;
  tree: TreeEntry[];
  active?: string;
  expanded: string[];
  diagnostics: Diagnostic[];
  onToggle: (dir: string) => void;
  onOpen: (path: string) => void;
  onCollapseAll: () => void;
  /** The folder header: opens the project picker (File → Open Recent). */
  onTitleClick?: () => void;
}): JSX.Element {
  const root = useMemo(() => build(tree), [tree]);
  const open = new Set(expanded);
  const errorFiles = new Set(diagnostics.filter((d) => d.severity === 'error').map((d) => d.file));
  const dirHasError = (p: string) => [...errorFiles].some((f) => f.startsWith(`${p}/`));

  const rows: JSX.Element[] = [];
  const walk = (node: Node, depth: number) => {
    const dirs = [...node.dirs.values()].map(compact).sort((a, b) => a.name.localeCompare(b.name));
    for (const d of dirs) {
      const isOpen = open.has(d.path);
      rows.push(
        <button
          key={`d:${d.path}`}
          type="button"
          className={clsx(styles.treeRow, dirHasError(d.path) && styles.treeRowError)}
          style={{ paddingLeft: 8 + depth * 8 }}
          onClick={() => onToggle(d.path)}
          title={d.path}>
          <i className={`codicon codicon-chevron-${isOpen ? 'down' : 'right'}`} />
          <span className={styles.treeName}>{d.name}</span>
          {dirHasError(d.path) && <span className={styles.treeDot} />}
        </button>,
      );
      if (isOpen) walk(d, depth + 1);
    }
    for (const f of [...node.files].sort((a, b) => a.path.localeCompare(b.path))) {
      const { icon, color } = fileIcon(f.path);
      const errors = diagnostics.filter((x) => x.file === f.path && x.severity === 'error').length;
      rows.push(
        <button
          key={f.path}
          type="button"
          className={clsx(styles.treeRow, f.path === active && styles.treeRowActive, errors > 0 && styles.treeRowError)}
          style={{ paddingLeft: 8 + depth * 8 + 16 }}
          onClick={() => onOpen(f.path)}
          title={f.writable ? f.path : `${f.path} (read-only: managed by the course)`}>
          <i className={`codicon codicon-${icon}`} style={{ color }} />
          <span className={styles.treeName}>{f.path.slice(f.path.lastIndexOf('/') + 1)}</span>
          {!f.writable && <i className={clsx('codicon codicon-lock', styles.treeBadge)} />}
          {errors > 0 && <span className={styles.treeCount}>{errors}</span>}
        </button>,
      );
    }
  };
  walk(root, 0);

  return (
    <div className={styles.view}>
      <div className={styles.viewTitle}>
        <span>Explorer</span>
        <span className={styles.viewActions}>
          <button type="button" title="Collapse Folders in Explorer" aria-label="Collapse folders" onClick={onCollapseAll}>
            <i className="codicon codicon-collapse-all" />
          </button>
        </span>
      </div>
      <button type="button" className={clsx(styles.viewSection, styles.viewSectionButton)} onClick={onTitleClick} title="Open another project (File: Open Recent…)">
        <i className="codicon codicon-chevron-down" />
        {title}
      </button>
      <nav className={styles.treeScroll} aria-label="Files">
        {rows}
      </nav>
    </div>
  );
}
