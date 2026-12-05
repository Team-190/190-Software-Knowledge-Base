import clsx from 'clsx';
import { useEffect, useMemo, useRef, useState, type JSX } from 'react';
import { entryName, loadApiIndex, type ApiEntry, type ApiIndex } from '.';
import styles from './apidocs.module.css';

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
  /** A result to point at (by entryName), as the /api/how-to demo does before it "clicks". */
  pulse?: string;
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

/** Search box with library filter chips. Results are grouped as Classes and Members. */
export default function ApiSearch({ query = '', onPick, selected, autoFocus, suggestions, onQueryChange, pulse, readOnly }: Props): JSX.Element {
  const { index, error } = useApiIndex();
  const [q, setQ] = useState(query);
  const [libs, setLibs] = useState<string[]>([]);
  const [cursor, setCursor] = useState(0);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => setQ(query), [query]);
  useEffect(() => {
    if (autoFocus) input.current?.focus();
  }, [autoFocus]);

  const results = useMemo(() => (index ? index.search(q, { libs }) : []), [index, q, libs]);
  const types = results.filter((r) => r.kind === 'type');
  const members = results.filter((r) => r.kind === 'member');
  const ordered = [...types, ...members];
  useEffect(() => setCursor(0), [q, libs]);

  const toggle = (id: string) => setLibs((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]));

  const row = (e: ApiEntry) => {
    const name = entryName(e);
    const n = ordered.indexOf(e);
    return (
      <li key={`${e.kind}:${name}:${e.kind === 'member' ? e.anchor : ''}:${e.kind === 'type' ? e.lib.id : e.type.lib.id}`}>
        <button
          type="button"
          className={clsx(styles.result, ((!readOnly && n === cursor) || selected === name) && styles.resultActive, pulse === name && styles.resultPulse)}
          data-entry={name}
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
            <span className={styles.libTag}>{(e.kind === 'type' ? e.lib : e.type.lib).title}</span>
          </span>
        </button>
      </li>
    );
  };

  return (
    <div className={styles.search}>
      <input
        ref={input}
        className={styles.searchInput}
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
      <div className={styles.chips} role="group" aria-label="Libraries">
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
      <div className={styles.results}>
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
