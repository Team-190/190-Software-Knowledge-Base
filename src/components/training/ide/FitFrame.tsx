import { useEffect, useRef, useState, type JSX } from 'react';
import styles from './ide.module.css';

/**
 * An iframe for an app with a smallest size it will draw at. In a smaller pane the app still gets
 * that size, shrunk to fit, instead of its "not enough space" screen.
 */
export default function FitFrame({ minWidth, minHeight, src, title, allow }: { minWidth: number; minHeight: number; src: string; title: string; allow?: string }): JSX.Element {
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const seen = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width && height) setScale(Math.min(1, width / minWidth, height / minHeight));
    });
    seen.observe(box.current!);
    return () => seen.disconnect();
  }, [minWidth, minHeight]);
  // Rounded up a hair, so it never lands just under the minimum.
  const size = `${(100 / scale + 0.05).toFixed(2)}%`;
  return (
    <div ref={box} className={styles.fitFrame}>
      <iframe src={src} title={title} allow={allow} style={scale < 1 ? { width: size, height: size, transform: `scale(${scale})` } : undefined} />
    </div>
  );
}
