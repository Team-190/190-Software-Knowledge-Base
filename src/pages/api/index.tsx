import BrowserOnly from '@docusaurus/BrowserOnly';
import Layout from '@theme/Layout';
import { useEffect, useState, type JSX } from 'react';
import { entryName, loadApiIndex, urlOf, type ApiEntry } from '@site/src/components/apidocs';
import ApiSearch from '@site/src/components/apidocs/ApiSearch';
import ApiTourButton from '@site/src/components/apidocs/ApiTourButton';
import ApiViewer from '@site/src/components/apidocs/ApiViewer';
import styles from '@site/src/components/apidocs/apidocs.module.css';

/**
 * Every library students use, at the versions the training projects build with:
 *   /api?q=TalonFX            search
 *   /api?ref=TalonFX#setControl  (URL-encoded) open one class or member
 *   /api?url=/apidocs/...     open a page
 */
function ApiBrowser(): JSX.Element {
  const params = new URLSearchParams(window.location.search);
  const [url, setUrl] = useState<string | undefined>(params.get('url') ?? undefined);
  const [selected, setSelected] = useState<string>();
  const [missing, setMissing] = useState<string>();

  useEffect(() => {
    const ref = params.get('ref');
    if (!ref) return;
    loadApiIndex().then((index) => {
      const e = index.resolve(ref);
      if (e) pick(e);
      else setMissing(ref);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pick = (e: ApiEntry) => {
    const u = urlOf(e);
    setUrl(u);
    setSelected(entryName(e));
    setMissing(undefined);
    const next = new URL(window.location.href);
    next.search = `?ref=${encodeURIComponent(e.kind === 'type' ? `${e.lib.id}:${e.pkg}.${e.name}` : `${e.type.lib.id}:${e.type.pkg}.${e.type.name}#${e.label}`)}`;
    window.history.replaceState(null, '', next);
  };

  return (
    <div className={styles.page}>
      <div className={styles.pageSearch}>
        <ApiTourButton className={styles.pageTour} />
        <ApiSearch query={params.get('q') ?? ''} onPick={pick} selected={selected} autoFocus />
      </div>
      <div className={styles.pageViewer}>
        {missing && (
          <p className={styles.error}>
            Couldn't find <code>{missing}</code>. Try the search.
          </p>
        )}
        {url ? (
          <ApiViewer url={url} onNavigate={(u) => setUrl(u)} />
        ) : (
          <div className={styles.welcome}>
            <h1>API docs</h1>
            <p>
              The documentation for Java and every library the training robots use, at the exact versions they build with: Java's
              own classes, WPILib, CTRE Phoenix 6, AdvantageKit, PathPlannerLib, and GompeiLib.
            </p>
            <p>
              New to reading docs like these? Take the tour with the blue button on the left, or start with <a href="/training/frc_foundations/READING_API_DOCS">Reading API docs</a>.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

export default function ApiPage(): JSX.Element {
  return (
    <Layout title="API docs" description="Searchable docs for WPILib, Phoenix 6, AdvantageKit, PathPlanner and GompeiLib" noFooter>
      <BrowserOnly fallback={<div style={{ padding: '2rem' }}>Loading the API docs…</div>}>{() => <ApiBrowser />}</BrowserOnly>
    </Layout>
  );
}
