import Link from '@docusaurus/Link';
import type { JSX } from 'react';
import { tellIde, usePaneCourse } from './ide/lessonBridge';

/** Both tours as cards. In the IDE's lesson pane, the IDE tour starts right there and the docs tour gets its own tab. */
export default function TourCards(): JSX.Element {
  const pane = usePaneCourse();
  const ide = (
    <>
      <strong>🧭 The IDE tour</strong>
      <span>Every part of the IDE, one at a time. You try each one as you go.</span>
    </>
  );
  return (
    <div className="tour-cards">
      {pane ? (
        <button type="button" className="tour-card" onClick={() => tellIde({ frc190: 'tour' })}>
          {ide}
        </button>
      ) : (
        <Link className="tour-card" to="/ide?tour=1">
          {ide}
        </Link>
      )}
      <Link className="tour-card" to="/api/tour" {...(pane && { target: '_blank' })}>
        <strong>🧭 The API docs tour</strong>
        <span>How to search the docs and read a class's page, then five things to find yourself.</span>
      </Link>
    </div>
  );
}
