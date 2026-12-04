import CodeBlock from '@theme/CodeBlock';
import type { JSX } from 'react';
import { extractRegion } from './snippet';

type SnippetProps = {
  /** File contents, imported with `!!raw-loader!@site/training/...`. */
  code: string;
  /** Name of a `// #region` in that file. Omit to show the whole file. */
  region?: string;
  /** Shown as the code block title, usually the file name. */
  title?: string;
  /** Prism line-highlight spec, e.g. "2,4-6". */
  highlight?: string;
  language?: string;
};

/**
 * Shows code straight from the compiled training projects in training/<course>/, so lesson code
 * can never drift from code that actually builds against the current WPILib version.
 */
export default function Snippet({
  code,
  region,
  title,
  highlight,
  language = 'java',
}: SnippetProps): JSX.Element {
  const meta = highlight ? `{${highlight}}` : undefined;
  return (
    <CodeBlock language={language} title={title} metastring={meta}>
      {extractRegion(code, region)}
    </CodeBlock>
  );
}
