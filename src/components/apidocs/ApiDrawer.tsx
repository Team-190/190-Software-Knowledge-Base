import Link from '@docusaurus/Link';
import clsx from 'clsx';
import { inIde, tellIde } from '@site/src/components/training/ide/lessonBridge';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type JSX, type ReactNode } from 'react';
import { entryName, loadApiIndex, urlOf, type ApiEntry } from '.';
import ApiSearch from './ApiSearch';
import ApiTourButton from './ApiTourButton';
import ApiViewer from './ApiViewer';
import styles from './apidocs.module.css';
import { isShortcut, TOOL_KEYS } from '../shortcuts';

type DrawerApi = {
  /** Open the drawer at a reference such as `TalonFX#setControl`. */
  openRef: (name: string) => void;
  /** Open the drawer with a search. */
  openSearch: (query?: string) => void;
  close: () => void;
};

const DrawerContext = createContext<DrawerApi | null>(null);

/** Opens the API docs drawer from anywhere on the site (see src/theme/Root.tsx). */
export function useApiDrawer(): DrawerApi | null {
  return useContext(DrawerContext);
}

/** `list`: whether the search results column is showing. It folds away once a page is open. */
type State = { open: boolean; query: string; url?: string; selected?: string; missing?: string; list: boolean };

/** Ctrl+Alt+Shift+H (../shortcuts.ts). The IDE's editor has its own binding (look up the word under the cursor). */
const isDocsShortcut = (e: KeyboardEvent) => isShortcut(e, TOOL_KEYS.docs);
const inEditor = () => !!(document.activeElement as HTMLElement | null)?.closest?.('.monaco-editor');

export function ApiDrawerProvider({ children }: { children: ReactNode }): JSX.Element {
  const [state, setState] = useState<State>({ open: false, query: '', list: true });

  const show = useCallback((e: ApiEntry) => setState((s) => ({ ...s, open: true, url: urlOf(e), selected: entryName(e), missing: undefined, list: false })), []);

  const api = useMemo<DrawerApi>(
    () => ({
      openRef: (name) => {
        // Beside the code in the IDE: its docs tab has more room than a drawer over the lesson.
        if (inIde()) return tellIde({ frc190: 'docs', query: name.replace(/^\w+:/, '').replace('#', '.') });
        setState((s) => ({ ...s, open: true, query: '', missing: undefined }));
        loadApiIndex()
          .then((index) => {
            const e = index.resolve(name);
            if (e) show(e);
            else setState((s) => ({ ...s, query: name.replace(/#/g, '.'), url: undefined, missing: name, list: true }));
          })
          .catch(() => setState((s) => ({ ...s, missing: name })));
      },
      openSearch: (query = '') => inIde() ? tellIde({ frc190: 'docs', query }) : setState((s) => ({ ...s, open: true, query, missing: undefined, list: true })),
      close: () => setState((s) => ({ ...s, open: false })),
    }),
    [show],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!isDocsShortcut(e) || inEditor()) return;
      e.preventDefault();
      api.openSearch();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [api]);

  useEffect(() => {
    if (!state.open) return undefined;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && api.close();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [state.open, api]);

  return (
    <DrawerContext.Provider value={api}>
      {children}
      {state.open && (
        <>
          <div className={styles.scrim} onClick={api.close} aria-hidden />
          <aside className={styles.drawer} role="dialog" aria-label="API docs">
            <header className={styles.drawerHeader}>
              <strong>📖 API docs</strong>
              {state.url && (
                <button type="button" className="button button--sm button--secondary" onClick={() => setState((s) => ({ ...s, list: !s.list }))}>
                  {state.list ? 'Hide results' : '🔎 Search again'}
                </button>
              )}
              <ApiTourButton onClick={api.close} />
              <Link className={styles.drawerLink} to="/api/how-to" onClick={api.close}>
                How do I read these?
              </Link>
              {state.url && (
                <Link className={styles.drawerLink} to={`/api?url=${encodeURIComponent(state.url)}`} target="_blank">
                  Open full page ↗
                </Link>
              )}
              <button type="button" className={styles.close} onClick={api.close} aria-label="Close API docs">
                ×
              </button>
            </header>
            <div className={clsx(styles.drawerBody, !state.list && styles.drawerBodyFull)}>
              {state.list && (
                <div className={styles.drawerSearch}>
                  <ApiSearch query={state.query} onPick={show} selected={state.selected} autoFocus onQueryChange={(query) => setState((s) => ({ ...s, query }))} />
                </div>
              )}
              <div className={styles.drawerViewer}>
                {state.missing && (
                  <p className={styles.error}>
                    Couldn't find <code>{state.missing}</code> in the docs. Try the search.
                  </p>
                )}
                {state.url ? (
                  <ApiViewer url={state.url} onNavigate={(url) => setState((s) => ({ ...s, url, selected: undefined }))} />
                ) : (
                  <div className={styles.welcomeSmall}>
                    <p>Search for a class or method on the left, then pick it to open its page here.</p>
                    <p>
                      New to docs like these? Take the tour with the blue button above, or <Link to="/api/how-to" onClick={api.close}>watch how a lookup works</Link>.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </aside>
        </>
      )}
    </DrawerContext.Provider>
  );
}
