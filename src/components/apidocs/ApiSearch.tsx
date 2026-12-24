import clsx from 'clsx';
import { useEffect, useMemo, useRef, useState, type JSX } from 'react';
import { entryName, loadApiIndex, urlOf, type ApiEntry, type ApiIndex } from '.';
import styles from './apidocs.module.css';

/** What the box points at with an arrow, for the tour and the how-to demo. */
export type SearchPoint =
  /** Lead the student to this entry: type `type`, then click the result once it's listed. */
  | { find: ApiEntry; type: string }
  /** Just the box, as the demo types in it. */
  | { input: string }
  /** The library filters, and this entry's library tag. */
  | { libraries: ApiEntry };

type Props = {
  /** Text to search for when the box first appears (and whenever it changes). */
  query?: string;
  onPick: (e: ApiEntry) => void;
  /** The entry currently shown, highlighted in the list. */
  selected?: string;
  autoFocus?: boolean;
  /** Short list of references to show while the box is empty (e.g. this lesson's docs). */
  suggestions?: { label: string; name: string }[];
  /** Told about every keystroke, so a parent can keep the text when the box is hidden. */
  onQueryChange?: (q: string) => void;
  point?: SearchPoint;
  /** Demo mode: the box shows the text but can't be typed in or clicked. */
  readOnly?: boolean;
};

export function useApiIndex(): { index?: ApiIndex; error?: string } {
  const [index, setIndex] = useState<ApiIndex>();
  const [error, setError] = useState<string>();
  useEffect(() => {
    loadApiIndex().then(setIndex, (e: Error) => setError(e.message));
  }, []);
  return { index, error };
}

/** An arrow up at the thing above it, and what to do with it. The step's text says the same, so it's hidden from screen readers. */
function Pointer({ children, right }: { children: string; right?: boolean }): JSX.Element {
  return (
    <div className={clsx(styles.pointer, right && styles.pointerRight)} aria-hidden>
      <span>{children}</span>
    </div>
  );
}

/** Search box with library filter chips. Results are grouped as Classes and Members. */
export default function ApiSearch({ query = '', onPick, selected, autoFocus, suggestions, onQueryChange, point, readOnly }: Props): JSX.Element {
  const { index, error } = useApiIndex();
  const [q, setQ] = useState(query);
  const [libs, setLibs] = useState<string[]>([]);
  const [cursor, setCursor] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);

  useEffect(() => setQ(query), [query]);
  useEffect(() => {
    if (autoFocus) input.current?.focus();
  }, [autoFocus]);

  const results = useMemo(() => (index ? index.search(q, { libs }) : []), [index, q, libs]);
  const types = results.filter((r) => r.kind === 'type');
  const members = results.filter((r) => r.kind === 'member');
  const ordered = [...types, ...members];
  useEffect(() => setCursor(0), [q, libs]);

  // Where the arrow goes: the wanted result once it's listed, else the box to type it in (or the
  // filter that's hiding it).
  const wanted = point && ('find' in point ? point.find : 'libraries' in point ? point.libraries : undefined);
  const same = wanted && ordered.filter((e) => urlOf(e) === urlOf(wanted));
  const target = same?.find((e) => entryName(e) === entryName(wanted!)) ?? same?.[0];
  const finding = point && 'find' in point;
  const filtered = finding && !target && libs.length > 0 && !libs.includes((wanted!.kind === 'type' ? wanted! : wanted!.type).lib.id);
  const boxLabel = !point ? undefined : 'input' in point ? point.input : finding && !target && !filtered ? `Type ${point.type}` : undefined;
  const chipsLabel = filtered ? 'Turn this filter off' : point && 'libraries' in point ? 'Show only one library' : undefined;
  const targetUrl = target && urlOf(target);
  useEffect(() => {
    if (targetUrl) list.current?.querySelector('[data-pointed]')?.scrollIntoView({ block: 'nearest' });
  }, [targetUrl, q]);

  const toggle = (id: string) => setLibs((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]));

  const row = (e: ApiEntry) => {
    const name = entryName(e);
    const n = ordered.indexOf(e);
    const pointed = e === target;
    return (
      <li data-pointed={pointed || undefined} key={`${e.kind}:${name}:${e.kind === 'member' ? e.anchor : ''}:${e.kind === 'type' ? e.lib.id : e.type.lib.id}`}>
        <button
          type="button"
          className={clsx(styles.result, ((!readOnly && n === cursor) || selected === name) && styles.resultActive, pointed && finding && styles.pointed)}
          onMouseEnter={() => setCursor(n)}
          onClick={() => onPick(e)}>
          <span className={styles.resultName}>
            {e.kind === 'type' ? (
              e.name
            ) : (
              <>
                <span className={styles.resultOwner}>{(e.via ?? e.type).name}.</span>
                {e.label}
              </>
            )}
          </span>
          <span className={styles.resultMeta}>
            {e.kind === 'type' ? e.pkg : e.via ? `inherited from ${e.type.name}` : e.type.pkg}
            <span className={clsx(styles.libTag, pointed && !finding && styles.pointed)}>{(e.kind === 'type' ? e.lib : e.type.lib).title}</span>
          </span>
        </button>
        {pointed && (finding ? <Pointer>Click this</Pointer> : <Pointer right>Its library</Pointer>)}
      </li>
    );
  };

  return (
    <div className={styles.search}>
      <input
        ref={input}
        className={clsx(styles.searchInput, boxLabel && styles.pointed)}
        type="search"
        placeholder="Search classes and methods: TalonFX, Rotation2d, Logger.record…"
        value={q}
        readOnly={readOnly}
        onChange={(e) => {
          setQ(e.target.value);
          onQueryChange?.(e.target.value);
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            setCursor((c) => Math.min(c + 1, ordered.length - 1));
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setCursor((c) => Math.max(c - 1, 0));
          } else if (e.key === 'Enter' && ordered[cursor]) {
            onPick(ordered[cursor]);
          }
        }}
        aria-label="Search the API docs"
      />
      {boxLabel && <Pointer>{boxLabel}</Pointer>}
      <div className={clsx(styles.chips, chipsLabel && styles.pointed)} role="group" aria-label="Libraries">
        {index?.libs.map((l) => (
          <button
            key={l.id}
            type="button"
            className={clsx(styles.chip, libs.includes(l.id) && styles.chipOn)}
            aria-pressed={libs.includes(l.id)}
            title={`${l.title} ${l.version}`}
            onClick={() => toggle(l.id)}>
            {l.title}
          </button>
        ))}
      </div>
      {chipsLabel && <Pointer>{chipsLabel}</Pointer>}
      <div className={styles.results} ref={list}>
        {error && <p className={styles.error}>{error}</p>}
        {!index && !error && <p className={styles.hint}>Loading the docs index…</p>}
        {index && !q.trim() && (
          <>
            {suggestions?.length ? (
              <>
                <h5 className={styles.group}>For this lesson</h5>
                <ul className={styles.resultList}>
                  {suggestions.map((s) => {
                    const e = index.resolve(s.name);
                    return e ? (
                      <li key={s.name}>
                        <button type="button" className={styles.result} onClick={() => onPick(e)}>
                          <span className={styles.resultName}>{s.label}</span>
                        </button>
                      </li>
                    ) : null;
                  })}
                </ul>
              </>
            ) : null}
            <p className={styles.hint}>
              Type a class name (<code>TalonFX</code>), capital letters (<code>VV</code> for <code>VelocityVoltage</code>), or{' '}
              <code>Class.method</code> to search one class's methods, inherited ones included.
            </p>
          </>
        )}
        {index && q.trim() && !results.length && <p className={styles.hint}>Nothing matches “{q}”.</p>}
        {types.length > 0 && (
          <>
            <h5 className={styles.group}>Classes</h5>
            <ul className={styles.resultList}>{types.map(row)}</ul>
          </>
        )}
        {members.length > 0 && (
          <>
            <h5 className={styles.group}>Members</h5>
            <ul className={styles.resultList}>{members.map(row)}</ul>
          </>
        )}
      </div>
    </div>
  );
}
