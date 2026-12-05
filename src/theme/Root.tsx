import type { JSX, ReactNode } from 'react';
import { ApiDrawerProvider } from '@site/src/components/apidocs/ApiDrawer';

/** Wraps the whole site (Docusaurus "Root" swizzle) so any page can open the API docs drawer. */
export default function Root({ children }: { children: ReactNode }): JSX.Element {
  return <ApiDrawerProvider>{children}</ApiDrawerProvider>;
}
