import BrowserOnly from '@docusaurus/BrowserOnly';
import Head from '@docusaurus/Head';
import Layout from '@theme/Layout';
import type { JSX } from 'react';

/**
 * /mentor: how the students are doing in the training (src/components/training/mentor). Not linked
 * from the navbar; the IDE shows mentors a link. The training server only answers mentors.
 */
export default function MentorPage(): JSX.Element {
  return (
    <Layout title="Student progress" description="For mentors: how students are doing in the training">
      <Head>
        <meta name="robots" content="noindex" />
      </Head>
      <BrowserOnly fallback={<div style={{ padding: '2rem' }}>Loading…</div>}>
        {() => {
          // eslint-disable-next-line @typescript-eslint/no-require-imports
          const Mentor = require('@site/src/components/training/mentor/Mentor').default;
          return <Mentor />;
        }}
      </BrowserOnly>
    </Layout>
  );
}
