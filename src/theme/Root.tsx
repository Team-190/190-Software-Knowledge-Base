import { useLocation } from '@docusaurus/router';
import { useEffect, type JSX, type ReactNode } from 'react';
import { ApiDrawerProvider } from '@site/src/components/apidocs/ApiDrawer';
import { paneCourse, tellIde } from '@site/src/components/training/ide/lessonBridge';

/** Wraps the whole site (Docusaurus "Root" swizzle) so any page can open the API docs drawer. */
export default function Root({ children }: { children: ReactNode }): JSX.Element {
  const { pathname } = useLocation();
  // In the IDE's lesson pane: tell the IDE which page is showing (once its title is set).
  useEffect(() => {
    if (!paneCourse()) return undefined;
    const t = setTimeout(() => tellIde({ frc190: 'page', path: pathname, title: document.title.split(' | ')[0] }), 50);
    return () => clearTimeout(t);
  }, [pathname]);
  return <ApiDrawerProvider>{children}</ApiDrawerProvider>;
}
