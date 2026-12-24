import Link from '@docusaurus/Link';
import type { JSX } from 'react';
import { useIsMentor } from './isMentor';

/** The navbar's purple "Student progress" button (`type: 'custom-mentor'` in docusaurus.config.ts), for mentors only. */
export default function MentorButton({ mobile }: { mobile?: boolean }): JSX.Element | null {
  if (!useIsMentor()) return null;
  if (mobile) {
    return (
      <li className="menu__list-item">
        <Link className="menu__link navbar-mentor-mobile" to="/mentor">
          📈 Student progress
        </Link>
      </li>
    );
  }
  return (
    <Link className="mentor-button" to="/mentor" title="How the students are doing (mentors only)">
      📈 Student progress
    </Link>
  );
}
