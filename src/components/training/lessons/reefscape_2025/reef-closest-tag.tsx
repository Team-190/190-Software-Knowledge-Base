import { useState, type JSX } from 'react';
import { INK, ORANGE, Text } from '../../figure/art';
import type { Point } from '../../model/field';
import { Check } from '../../simulator/Bench';
import { Choice, Frame, Say } from '../Frame';
import { faceAt, flip, LONG, Map25, RED, Reef, REEF, TAGS, WIDE } from './field';
import s from '../lessons.module.css';

type Side = 'blue' | 'red';

/** Measure from the robot to each face of your own reef, and keep the nearest. Red's reef is blue's, turned around. */
export function NearestFace(): JSX.Element {
  const [side, setSide] = useState<Side>('blue');
  const [flipped, setFlipped] = useState(true);
  const [robot, setRobot] = useState<Point>({ x: 2.6, y: 5.4 });
  const red = side === 'red';
  const faces = [0, 1, 2, 3, 4, 5].map((i) => (red && flipped ? flip(faceAt(i)) : faceAt(i)));
  const far = faces.map((f) => Math.hypot(f.x - robot.x, f.y - robot.y));
  const best = far.indexOf(Math.min(...far));
  const wrong = red && !flipped;
  return (
    <Frame>
      <Choice<Side> label="Alliance" options={[['blue', 'Blue'], ['red', 'Red']]} value={side} set={setSide} />
      <Map25 robot={robot} set={setRobot} says={`${robot.x.toFixed(1)} m along the field`} label="The whole 2025 field with both reefs. Lines go from the robot to each face of the reef being measured, and the nearest face is lit with its tag number." high={22}>
        {({ X, Y, k }) => (
          <g>
            <Reef x={X(REEF.x)} y={Y(REEF.y)} k={k} lit={!red || wrong ? best : undefined} />
            <Reef x={X(LONG - REEF.x)} y={Y(WIDE - REEF.y)} k={k} color={RED} turned lit={red && !wrong ? best : undefined} />
            {faces.map((f, i) => (
              <path key={i} d={`M${X(robot.x)} ${Y(robot.y)}L${X(f.x)} ${Y(f.y)}`} stroke={i === best ? (wrong ? ORANGE : '#fff') : INK} strokeWidth={i === best ? 2.5 : 1} opacity={i === best ? 1 : 0.3} />
            ))}
            <Text x={6} y={14} text={`Nearest: face ${best}, tag ${(red ? TAGS.red : TAGS.blue)[best]}`} bold color={wrong ? ORANGE : '#fff'} />
          </g>
        )}
      </Map25>
      <Check label="Flip the faces for red" on={flipped} set={setFlipped} />
      <Say>{wrong ? 'The faces in the code are blue’s. Without flipping, a red robot measures to the wrong reef.' : red ? 'Flipped, the faces are on red’s reef. The face number is the same as blue’s, but the tag is not.' : 'Drag the robot around the reef. The lit face is the nearest one.'}</Say>
    </Frame>
  );
}
