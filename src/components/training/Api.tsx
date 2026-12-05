import type { JSX, ReactNode } from 'react';
import { useApiDrawer } from '@site/src/components/apidocs/ApiDrawer';
import styles from '@site/src/components/apidocs/apidocs.module.css';

/**
 * An inline link into the API docs: `<Api name="TalonFX#setControl" />`. Clicking opens the docs
 * drawer beside the lesson; middle-click/new tab opens the /api page. (`name`, not `ref`: React
 * reserves `ref`.) References are checked against the docs index by `pages --check`.
 */
export default function Api({ name, children }: { name: string; children?: ReactNode }): JSX.Element {
  const drawer = useApiDrawer();
  const label = children ?? name.replace(/^\w+:/, '').replace('#', '.');
  return (
    <a
      className={styles.apiLink}
      href={`/api?ref=${encodeURIComponent(name)}`}
      title="Open in the API docs"
      onClick={(e) => {
        if (!drawer || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        drawer.openRef(name);
      }}>
      {label}
    </a>
  );
}
