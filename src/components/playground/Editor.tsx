import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { java } from '@codemirror/lang-java';
import { HighlightStyle, bracketMatching, indentOnInput, indentUnit, syntaxHighlighting } from '@codemirror/language';
import { EditorState, RangeSetBuilder, StateEffect, StateField } from '@codemirror/state';
import { Decoration, EditorView, keymap, lineNumbers, type DecorationSet } from '@codemirror/view';
import { tags as t } from '@lezer/highlight';
import { useEffect, useRef, type JSX } from 'react';
import styles from './playground.module.css';

/** 1-based lines of the editor's text. */
export type Mark = { line: number; column?: number; message: string; warning?: boolean };

const setMarks = StateEffect.define<Mark[]>();
const marks = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(value, tr) {
    let next = tr.docChanged ? value.map(tr.changes) : value;
    for (const e of tr.effects) {
      if (!e.is(setMarks)) continue;
      const b = new RangeSetBuilder<Decoration>();
      const seen = new Set<number>();
      for (const m of [...e.value].sort((a, z) => a.line - z.line)) {
        const line = tr.state.doc.line(Math.max(1, Math.min(m.line, tr.state.doc.lines)));
        if (seen.has(line.number)) continue;
        seen.add(line.number);
        b.add(line.from, line.from, Decoration.line({ class: m.warning ? styles.warnLine : styles.errorLine, attributes: { title: m.message } }));
      }
      next = b.finish();
    }
    return next;
  },
  provide: (f) => EditorView.decorations.from(f),
});

/** The site's code colors (prism's Dracula), so a snippet looks the same before and after it's an editor. */
const colors = HighlightStyle.define([
  { tag: [t.keyword, t.modifier, t.operatorKeyword, t.controlKeyword, t.definitionKeyword], color: '#bd93f9', fontStyle: 'italic' },
  { tag: [t.string, t.character], color: '#ff79c6' },
  { tag: [t.number, t.bool, t.null], color: '#bd93f9' },
  { tag: [t.lineComment, t.blockComment], color: '#8295c9' },
  { tag: [t.typeName, t.className], color: '#8be9fd' },
  { tag: [t.function(t.variableName), t.function(t.propertyName)], color: '#50fa7b' },
  { tag: [t.annotation, t.meta], color: '#ffb86c' },
]);

type Props = { code: string; marks: Mark[]; label: string; onChange: (code: string) => void; onRun: () => void };

export default function Editor({ code, marks: shown, label, onChange, onRun }: Props): JSX.Element {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | undefined>(undefined);
  const on = useRef({ onChange, onRun });
  on.current = { onChange, onRun };

  useEffect(() => {
    const v = new EditorView({
      parent: host.current!,
      state: EditorState.create({
        doc: code,
        extensions: [
          keymap.of([{ key: 'Mod-Enter', run: () => (on.current.onRun(), true) }]),
          lineNumbers(),
          history(),
          indentUnit.of('  '),
          EditorState.tabSize.of(2),
          indentOnInput(),
          bracketMatching(),
          java(),
          syntaxHighlighting(colors),
          marks,
          // Tab indents, like VS Code; Escape then Tab leaves the editor (CodeMirror's own rule).
          keymap.of([...defaultKeymap, ...historyKeymap, indentWithTab]),
          EditorView.contentAttributes.of({ 'aria-label': label, spellcheck: 'false', autocapitalize: 'off' }),
          EditorView.updateListener.of((u) => u.docChanged && on.current.onChange(u.state.doc.toString())),
          EditorView.theme({}, { dark: true }),
        ],
      }),
    });
    view.current = v;
    return () => v.destroy();
    // The editor owns the text from here; a reset comes through the effect below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const v = view.current;
    if (v && v.state.doc.toString() !== code) v.dispatch({ changes: { from: 0, to: v.state.doc.length, insert: code } });
  }, [code]);
  useEffect(() => view.current?.dispatch({ effects: setMarks.of(shown) }), [shown]);

  return <div ref={host} className={styles.editor} />;
}
