import BrowserOnly from '@docusaurus/BrowserOnly';
import Layout from '@theme/Layout';
import type { JSX } from 'react';

/**
 * The training IDE: /ide?course=xrp&lesson=05-data-data-everywhere&file=src/main/java/...
 * Everything runs client-side against the training server (platform/server).
 */
export default function IdePage(): JSX.Element {
  return (
    <Layout title="Training IDE" description="Write, build, and simulate robot code in your browser" noFooter>
      <BrowserOnly fallback={<div style={{ padding: '2rem' }}>Loading IDE…</div>}>
        {() => {
          // eslint-disable-next-line @typescript-eslint/no-require-imports
          const Workspace = require('@site/src/components/training/ide/Workspace').default;
          const params = new URLSearchParams(window.location.search);
          return (
            <Workspace
              course={params.get('course') ?? 'xrp'}
              lesson={params.get('lesson') ?? undefined}
              file={params.get('file') ?? undefined}
            />
          );
        }}
      </BrowserOnly>
    </Layout>
  );
}
