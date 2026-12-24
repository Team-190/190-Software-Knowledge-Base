import BrowserOnly from '@docusaurus/BrowserOnly';
import Link from '@docusaurus/Link';
import Layout from '@theme/Layout';
import clsx from 'clsx';
import { useState, type JSX } from 'react';
import LookupDemo, { DEMOS } from '@site/src/components/apidocs/LookupDemo';
import styles from '@site/src/components/apidocs/apidocs.module.css';

/**
 * /api/how-to: watch a lookup happen in the real docs, one example at a time.
 * /api/how-to?demo=<id> opens one example.
 */
function HowTo(): JSX.Element {
  const initial = new URLSearchParams(window.location.search).get('demo');
  const [id, setId] = useState(DEMOS.some((d) => d.id === initial) ? initial! : DEMOS[0].id);
  const demo = DEMOS.find((d) => d.id === id)!;
  const pick = (next: string) => {
    setId(next);
    const u = new URL(window.location.href);
    u.searchParams.set('demo', next);
    window.history.replaceState(null, '', u);
  };
  return (
    <>
      <div className={styles.demoTabs} role="tablist" aria-label="Examples">
        {DEMOS.map((d, n) => (
          <button key={d.id} type="button" role="tab" aria-selected={d.id === id} className={clsx(styles.demoTab, d.id === id && styles.demoTabOn)} onClick={() => pick(d.id)}>
            <span className={styles.demoTabN}>{n + 1}</span> {d.title}
          </button>
        ))}
      </div>
      <LookupDemo demo={demo} />
    </>
  );
}

export default function HowToPage(): JSX.Element {
  return (
    <Layout title="How to look something up" description="Watch how to find and read a class or method in the API docs" noFooter>
      <main className={styles.howTo}>
        <header className={styles.howToHeader}>
          <h1>How to look something up in the API docs</h1>
          <p>
            Pick an example and press <strong>Play</strong>. Watch where the search goes and which part of the page it reads. You can open the
            docs yourself at any time with the <strong>📖 API docs</strong> button at the top of every page, or go to the{' '}
            <Link to="/api">full docs page</Link>. To learn by doing instead, <Link to="/api/tour">take the tour</Link>.
          </p>
        </header>
        <BrowserOnly fallback={<p>Loading the demo…</p>}>{() => <HowTo />}</BrowserOnly>
      </main>
    </Layout>
  );
}
