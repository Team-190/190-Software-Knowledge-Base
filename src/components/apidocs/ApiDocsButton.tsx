import { useEffect, useState, type JSX } from 'react';
import { useApiDrawer } from './ApiDrawer';
import styles from './apidocs.module.css';
import { TOOL_KEYS } from '../shortcuts';

/**
 * The navbar's "Search API docs" button (`type: 'custom-apiDocs'` in docusaurus.config.ts). Opens
 * the docs drawer on any page. Ctrl+Alt+Shift+H does the same (see ApiDrawerProvider).
 */
export default function ApiDocsButton({ mobile }: { mobile?: boolean }): JSX.Element {
  const drawer = useApiDrawer();
  const [mac, setMac] = useState(false);
  useEffect(() => setMac(/Mac|iPhone|iPad/.test(navigator.platform)), []);
  if (mobile) {
    return (
      <li className="menu__list-item">
        <button type="button" className="menu__link" style={{ width: '100%', textAlign: 'left', background: 'none', border: 0 }} onClick={() => drawer?.openSearch()}>
          📖 API docs
        </button>
      </li>
    );
  }
  return (
    <button type="button" className={styles.navButton} onClick={() => drawer?.openSearch()} title="Search the API docs">
      <span>📖 API docs</span>
      <kbd className={styles.navKey}>{mac ? `⌃⌥⇧${TOOL_KEYS.docs}` : `Ctrl+Alt+Shift+${TOOL_KEYS.docs}`}</kbd>
    </button>
  );
}
