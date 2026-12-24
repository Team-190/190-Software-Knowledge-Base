import BrowserOnly from '@docusaurus/BrowserOnly';
import Link from '@docusaurus/Link';
import Layout from '@theme/Layout';
import type { JSX } from 'react';
import ApiTour from '@site/src/components/apidocs/ApiTour';
import styles from '@site/src/components/apidocs/apidocs.module.css';

/** /api/tour: a hands-on tour of the API docs, ending with five things to find yourself. */
export default function ApiTourPage(): JSX.Element {
  return (
    <Layout title="A tour of the API docs" description="Learn to read the API docs by using them: search, class pages, methods, and five things to find yourself" noFooter>
      <main className={styles.howTo}>
        <header className={styles.howToHeader}>
          <h1>A tour of the API docs</h1>
          <p>
            Learn the docs by using them: each step points at one part of a real page, and some ask you to do something first. Then find five
            things yourself. Prefer to watch first? <Link to="/api/how-to">See how a lookup works</Link>.
          </p>
        </header>
        <BrowserOnly fallback={<p>Loading the tour…</p>}>{() => <ApiTour />}</BrowserOnly>
      </main>
    </Layout>
  );
}
