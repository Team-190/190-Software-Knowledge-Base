import BrowserOnly from '@docusaurus/BrowserOnly';
import { useLocation } from '@docusaurus/router';
import Layout from '@theme/Layout';
import type { JSX } from 'react';

/**
 * The training IDE: /ide?course=xrp&lesson=05-data-data-everywhere&file=src/main/java/...
 * `course` is any project (a training track, or a team robot repo like team-2k26-robot-code).
 * Without one: the Welcome page, to pick a project. Everything runs client-side against the
 * training server (platform/server).
 */
export default function IdePage(): JSX.Element {
  // Re-render on File → Open Recent (a history push), and remount the IDE for the new project.
  const { search } = useLocation();
  return (
    <Layout title="Training IDE" description="Write, build, and simulate robot code in your browser" noFooter>
      <BrowserOnly fallback={<div style={{ padding: '2rem' }}>Loading IDE…</div>}>
        {() => {
          const params = new URLSearchParams(search);
          const course = params.get('course');
          if (!course) {
            // eslint-disable-next-line @typescript-eslint/no-require-imports
            const Welcome = require('@site/src/components/training/ide/Welcome').default;
            return <Welcome />;
          }
          // eslint-disable-next-line @typescript-eslint/no-require-imports
          const Workspace = require('@site/src/components/training/ide/Workspace').default;
          return <Workspace key={course} course={course} lesson={params.get('lesson') ?? undefined} file={params.get('file') ?? undefined} at={params.get('at') ?? undefined} tour={params.get('tour') === '1'} />;
        }}
      </BrowserOnly>
    </Layout>
  );
}
