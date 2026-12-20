import { useLocation } from '@docusaurus/router';
import { useEffect, type JSX, type ReactNode } from 'react';
import { ApiDrawerProvider } from '@site/src/components/apidocs/ApiDrawer';
import { paneCourse, tellIde } from '@site/src/components/training/ide/lessonBridge';
import { isShortcut, TOOL_KEYS } from '@site/src/components/shortcuts';
import type { ToolId } from '@site/src/components/training/ide/tools';

/** Wraps the whole site (Docusaurus "Root" swizzle) so any page can open the API docs drawer. */
export default function Root({ children }: { children: ReactNode }): JSX.Element {
  const { pathname } = useLocation();
  // In the IDE's lesson pane: tell the IDE which page is showing (once its title is set).
  useEffect(() => {
    if (!paneCourse()) return undefined;
    const t = setTimeout(() => tellIde({ frc190: 'page', path: pathname, title: document.title.split(' | ')[0] }), 50);
    return () => clearTimeout(t);
  }, [pathname]);
  // In the lesson pane: keys typed here never reach the IDE page, so pass the tool shortcuts on
  // (the API docs one is ApiDrawerProvider's).
  useEffect(() => {
    if (!paneCourse()) return undefined;
    const onKey = (e: KeyboardEvent) => {
      const tool = (Object.keys(TOOL_KEYS) as ToolId[]).find((id) => id !== 'docs' && isShortcut(e, TOOL_KEYS[id]));
      if (!tool) return;
      e.preventDefault();
      tellIde({ frc190: 'tool', tool });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  return <ApiDrawerProvider>{children}</ApiDrawerProvider>;
}
