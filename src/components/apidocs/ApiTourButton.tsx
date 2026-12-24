import Link from '@docusaurus/Link';
import clsx from 'clsx';
import type { JSX } from 'react';

/** The blue "Take the tour" button wherever the API docs show. `newTab` in the IDE, so the project stays open. */
export default function ApiTourButton({ newTab, onClick, className }: { newTab?: boolean; onClick?: () => void; className?: string }): JSX.Element {
  return (
    <Link className={clsx('tour-button', className)} to="/api/tour" title="A tour of the API docs: how to search and read them" onClick={onClick} {...(newTab && { target: '_blank' })}>
      🧭 Take the tour
    </Link>
  );
}
