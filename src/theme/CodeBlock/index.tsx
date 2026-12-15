import { Children, isValidElement, type ComponentProps, type JSX } from 'react';
import OriginalCodeBlock from '@theme-original/CodeBlock';
import Playground from '@site/src/components/playground/Playground';

/**
 * ```java run makes a snippet runnable (platform/README.md, "Runnable snippets"). More words after
 * `run` are for the snippet check, which expects a snippet to finish unless told otherwise.
 */
export default function CodeBlock(props: ComponentProps<typeof OriginalCodeBlock>): JSX.Element {
  const { children, className, metastring } = props;
  const java = props.language === 'java' || /\blanguage-java\b/.test(className ?? '');
  if (java && /^\s*run\b/.test(metastring ?? '')) {
    const parts = Children.toArray(children);
    if (!parts.some((c) => isValidElement(c))) {
      const option = (name: string) => new RegExp(`\\b${name}="([^"]*)"`).exec(metastring!)?.[1];
      return <Playground source={parts.join('')} title={props.title ? String(props.title) : option('title')} input={option('input')?.replace(/\\n/g, '\n')} />;
    }
  }
  return <OriginalCodeBlock {...props} />;
}
