import clsx from 'clsx';
import { useEffect, useMemo, useRef, useState, type JSX } from 'react';
import styles from '../ide.module.css';

export type QuickItem = {
  id: string;
  label: string;
  /** Grey text after the label (a path, a description). */
  detail?: string;
  /** Right-aligned hint, e.g. a keybinding. */
  keybinding?: string;
  icon?: string;
  run: () => void;
};

/** Case-insensitive subsequence match; lower score = better (earlier, tighter). */
export function fuzzyScore(text: string, query: string): number | undefined {
  if (!query) return 0;
  const t = text.toLowerCase();
  const q = query.toLowerCase();
  const direct = t.indexOf(q);
  if (direct >= 0) return direct;
  let pos = -1;
  let gaps = 0;
  for (const ch of q) {
    const next = t.indexOf(ch, pos + 1);
    if (next < 0) return undefined;
    gaps += next - pos - 1;
    pos = next;
  }
  return 100 + gaps;
}

/**
 * VS Code's quick input: the command palette (">" prefix), Go to File, and pick lists such as
 * "Start Tool". Arrow keys move, Enter runs, Escape closes.
 */
export default function QuickInput({
  placeholder,
  items,
  initial = '',
  prefix,
  onPrefixChange,
  onSubmit,
  onClose,
}: {
  placeholder: string;
  items: QuickItem[];
  initial?: string;
  /** When set (">"), typing it switches mode; deleting it calls onPrefixChange(false). */
  prefix?: string;
  onPrefixChange?: (hasPrefix: boolean) => void;
  /** Input box mode (no list): Enter submits the text, like VS Code's showInputBox. */
  onSubmit?: (text: string) => void;
  onClose: () => void;
}): JSX.Element {
  const [text, setText] = useState(initial);
  const [cursor, setCursor] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const query = prefix && text.startsWith(prefix) ? text.slice(prefix.length).trim() : text.trim();

  const shown = useMemo(
    () =>
      items
        .map((item) => ({ item, score: fuzzyScore(`${item.label} ${item.detail ?? ''}`, query) }))
        .filter((x) => x.score !== undefined)
        .sort((a, b) => a.score! - b.score!)
        .slice(0, 200)
        .map((x) => x.item),
    [items, query],
  );

  useEffect(() => input.current?.focus(), []);
  useEffect(() => setCursor(0), [query, items]);
  useEffect(() => {
    list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [cursor]);

  const choose = (item?: QuickItem) => {
    if (!item) return;
    onClose();
    item.run();
  };

  return (
    <div className={styles.quickBackdrop} onMouseDown={onClose}>
      <div className={styles.quick} role="dialog" aria-label={placeholder} onMouseDown={(e) => e.stopPropagation()}>
        <input
          ref={input}
          className={styles.quickInput}
          value={text}
          placeholder={placeholder}
          aria-label={placeholder}
          onChange={(e) => {
            const v = e.target.value;
            setText(v);
            if (prefix && onPrefixChange) {
              const had = text.startsWith(prefix);
              const has = v.startsWith(prefix);
              if (had !== has) onPrefixChange(has);
            }
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setCursor((c) => Math.min(c + 1, shown.length - 1));
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setCursor((c) => Math.max(c - 1, 0));
            } else if (e.key === 'Enter') {
              e.preventDefault();
              if (onSubmit) {
                onClose();
                onSubmit(text);
              } else choose(shown[cursor]);
            } else if (e.key === 'Escape') {
              e.preventDefault();
              onClose();
            }
          }}
        />
        {onSubmit ? (
          <div className={styles.quickEmpty}>Press Enter to confirm or Escape to cancel</div>
        ) : (
        <div ref={list} className={styles.quickList} role="listbox">
          {shown.length === 0 && <div className={styles.quickEmpty}>No matching results</div>}
          {shown.map((item, i) => (
            <div
              key={item.id}
              role="option"
              aria-selected={i === cursor}
              className={clsx(styles.quickItem, i === cursor && styles.quickItemActive)}
              onMouseMove={() => setCursor(i)}
              onClick={() => choose(item)}>
              {item.icon && <i className={`codicon codicon-${item.icon}`} />}
              <span className={styles.quickLabel}>{item.label}</span>
              {item.detail && <span className={styles.quickDetail}>{item.detail}</span>}
              {item.keybinding && <kbd className={styles.quickKey}>{item.keybinding}</kbd>}
            </div>
          ))}
        </div>
        )}
      </div>
    </div>
  );
}
