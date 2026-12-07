import clsx from 'clsx';
import { useRef, type JSX } from 'react';
import styles from '../ide.module.css';

/**
 * A VS Code sash: a thin drag handle between two regions. Reports the drag distance in pixels since
 * the drag started; `onDragging` lets the IDE cover iframes so they don't swallow the pointer.
 */
export default function Sash({
  direction,
  onStart,
  onMove,
  onDragging,
  onReset,
  order,
}: {
  direction: 'vertical' | 'horizontal';
  /** CSS order, when the sash sits in a flex row ordered by CSS. */
  order?: number;
  onStart?: () => void;
  onMove: (deltaPx: number) => void;
  onDragging?: (dragging: boolean) => void;
  /** Double-click: back to the default size. */
  onReset?: () => void;
}): JSX.Element {
  const start = useRef(0);
  return (
    <div
      role="separator"
      aria-orientation={direction}
      className={clsx(styles.sash, direction === 'vertical' ? styles.sashV : styles.sashH)}
      style={order !== undefined ? { order } : undefined}
      onDoubleClick={onReset}
      onPointerDown={(e) => {
        e.preventDefault();
        (e.target as HTMLElement).setPointerCapture(e.pointerId);
        start.current = direction === 'vertical' ? e.clientX : e.clientY;
        onStart?.();
        onDragging?.(true);
      }}
      onPointerMove={(e) => {
        if (!(e.target as HTMLElement).hasPointerCapture(e.pointerId)) return;
        onMove((direction === 'vertical' ? e.clientX : e.clientY) - start.current);
      }}
      onPointerUp={(e) => {
        (e.target as HTMLElement).releasePointerCapture(e.pointerId);
        onDragging?.(false);
      }}
    />
  );
}
