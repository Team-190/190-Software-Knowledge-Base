import { useState, type JSX } from 'react';
import { BLUE, DIM, GREEN } from '../../figure/art';
import type { Point } from '../../model/field';
import { Frame, Say, Slide } from '../Frame';
import { BLUE_TAGS, Map25, rad } from './field';
import s from '../lessons.module.css';

/** Where a camera sits, in meters from the robot's middle, and which way it looks, in degrees from the nose. */
export type Camera = Point & { way: number; name: string };
const WIDE = 38; // half of what a camera sees, in degrees
const FAR = 4.5;

/** Drive near tags and see which cameras see them, and where their results go. */
export function WhoSeesWhat({ cameras, reef }: { cameras: Camera[]; /** Whether single-tag sightings go to the reef localizer too. */ reef?: boolean }): JSX.Element {
  const [robot, setRobot] = useState<Point>({ x: 2.4, y: 4.4 });
  const [heading, setHeading] = useState(-60);
  const sees = cameras.map((c) => {
    const at = { x: robot.x + c.x * Math.cos(rad(heading)) - c.y * Math.sin(rad(heading)), y: robot.y + c.x * Math.sin(rad(heading)) + c.y * Math.cos(rad(heading)) };
    const tags = BLUE_TAGS.filter((t) => {
      const [dx, dy] = [t.x - at.x, t.y - at.y];
      const off = Math.abs(((Math.atan2(dy, dx) * 180) / Math.PI - heading - c.way + 540) % 360 - 180);
      const facing = Math.cos(rad(t.way)) * -dx + Math.sin(rad(t.way)) * -dy > 0;
      return Math.hypot(dx, dy) < FAR && off < WIDE && facing;
    });
    return { c, at, tags };
  });
  const seen = sees.filter((x) => x.tags.length);
  const reefTag = seen.some((x) => x.tags.some((t) => t.id >= 17));
  return (
    <Frame>
      <Map25 robot={robot} set={setRobot} says={`${robot.x.toFixed(1)} m along the field`} label={`The blue half of the 2025 field with its AprilTags, and the robot with its ${cameras.length} cameras. Each camera sees a wedge. Tags inside a wedge light up.`} from={0} to={9} heading={heading} high={22}>
        {({ X, Y }) => (
          <g>
            {sees.map(({ c, at, tags }) => {
              const a = rad(heading + c.way);
              const edge = (d: number) => `${X(at.x + FAR * Math.cos(a + rad(d)))} ${Y(at.y + FAR * Math.sin(a + rad(d)))}`;
              return <path key={c.name} d={`M${X(at.x)} ${Y(at.y)}L${edge(WIDE)}L${edge(-WIDE)}Z`} fill={tags.length ? GREEN : BLUE} opacity={tags.length ? 0.22 : 0.1} />;
            })}
            {BLUE_TAGS.map((t) => {
              const on = seen.some((x) => x.tags.includes(t));
              return <rect key={t.id} x={X(t.x) - 4} y={Y(t.y) - 4} width="8" height="8" fill={on ? GREEN : DIM} stroke="#fff" strokeWidth={on ? 1.5 : 0} transform={`rotate(${-t.way} ${X(t.x)} ${Y(t.y)})`} />;
            })}
          </g>
        )}
      </Map25>
      <Slide name="Turn" min={-180} max={180} step={15} value={heading} set={setHeading} says={`${heading}°`} />
      <div className={s.counts}>
        <p className={s.say} style={{ minHeight: 0 }}>
          <span style={{ color: GREEN }}>■</span> {seen.length ? seen.map((x) => `${x.c.name} sees ${x.tags.map((t) => t.id).join(', ')}`).join('. ') : 'No camera sees a tag.'}
        </p>
      </div>
      <Say>{!seen.length ? 'Nothing to report. Turn the robot or drive near some tags.' : reef ? (reefTag ? 'Pose guesses go to the field localizer. Sightings of reef tags go to the reef localizer too, with which camera saw them.' : 'Pose guesses go to the field localizer. No reef tag, so the reef localizer gets nothing.') : 'Every pose guess goes to the field localizer.'}</Say>
    </Frame>
  );
}
