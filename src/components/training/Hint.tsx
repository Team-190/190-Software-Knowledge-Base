import Details from '@theme/Details';
import type { JSX, ReactNode } from 'react';

/** A collapsed hint, so students try first and peek second. */
export default function Hint({
  title = 'Hint',
  children,
}: {
  title?: string;
  children: ReactNode;
}): JSX.Element {
  return <Details summary={<summary>💡 {title}</summary>}>{children}</Details>;
}
