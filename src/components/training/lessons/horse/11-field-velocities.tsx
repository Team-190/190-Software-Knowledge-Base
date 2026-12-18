import { useState, type JSX } from 'react';
import { Arrow, BLUE, DIM, FUEL, INK, ORANGE, Text } from '../../figure/art';
import type { Point } from '../../model/field';
import { Frame } from '../Frame';
import s from '../lessons.module.css';
import { useGrip, within } from './drive';

const [CX, CY, R] = [196, 128, 88];

/** One push, and the two shadows it casts: how much of it goes along x, and how much along y. */
export function TwoShadows({ top = 4.39 }: { /** The robot's full speed, in m/s. Horse's if not given. */ top?: number }): JSX.Element {
  const [at, setAt] = useState<Point>({ x: -0.5, y: 0.75 }); // right and up the page
  const put = (p: Point) => setAt(within(p));
  const grip = useGrip((x, y) => put({ x: (x - CX) / R, y: (CY - y) / R }));
  const [x, y] = [CX + at.x * R, CY - at.y * R];
  const size = Math.hypot(at.x, at.y);
  const show = (v: number) => (Math.abs(v * top) < 0.005 ? '0.00' : (v * top).toFixed(2));
  return (
    <Frame>
      <svg viewBox="0 0 330 252" className={s.art} role="img" aria-label="An arrow for the driver's push, inside a circle. It casts a shadow on the x axis, which points away from the driver, and one on the y axis, which points to the driver's left.">
        <circle cx={CX} cy={CY} r={R} fill="#26282c" stroke={DIM} strokeWidth="2" />
        <Arrow from={[CX, CY + R + 8]} to={[CX, CY - R - 14]} color={DIM} width={1.5} />
        <Arrow from={[CX + R + 8, CY]} to={[CX - R - 14, CY]} color={DIM} width={1.5} />
        <Text x={CX - 12} y={16} text="x, away from the driver" end />
        <Text x={4} y={CY - 6} text="y, driver’s left" />
        <path d={`M${x} ${y}H${CX}M${x} ${y}V${CY}`} stroke={INK} strokeWidth="1.5" strokeDasharray="4 4" />
        <path d={`M${CX} ${CY}V${y}`} stroke={BLUE} strokeWidth="9" opacity="0.85" />
        <path d={`M${CX} ${CY}H${x}`} stroke={ORANGE} strokeWidth="9" opacity="0.85" />
        <Arrow from={[CX, CY]} to={[x, y]} color={FUEL} width={4} />
        <g
          {...grip}
          tabIndex={0}
          role="slider"
          aria-label="The driver's push"
          aria-valuenow={Math.round(size * 100)}
          aria-valuetext={`x ${show(at.y)}, y ${show(-at.x)} meters per second`}
          onKeyDown={(e) => {
            const by = { ArrowLeft: [-0.1, 0], ArrowRight: [0.1, 0], ArrowUp: [0, 0.1], ArrowDown: [0, -0.1] }[e.key];
            if (!by) return;
            e.preventDefault();
            put({ x: at.x + by[0], y: at.y + by[1] });
          }}
        >
          <circle cx={x} cy={y} r="24" fill="transparent" />
          <circle cx={x} cy={y} r="9" fill={FUEL} stroke="#fff" strokeWidth="2" />
        </g>
        <Text x={4} y={44} text={`push: ${Math.round(size * 100)}%`} bold color={FUEL} />
        <Text x={CX} y={246} text="Drag the yellow end" middle />
      </svg>
      <dl className={s.counts}>
        <div>
          <dt>
            <span style={{ color: BLUE }}>■</span> Speed along x
          </dt>
          <dd>{show(at.y)} m/s</dd>
        </div>
        <div>
          <dt>
            <span style={{ color: ORANGE }}>■</span> Speed along y
          </dt>
          <dd>{show(-at.x)} m/s</dd>
        </div>
      </dl>
      <p className={s.say} aria-live="polite">
        {size < 0.05 ? 'No push, no speed.' : Math.abs(at.x) < 0.06 ? 'All of it goes along x.' : Math.abs(at.y) < 0.06 ? 'All of it goes along y.' : 'Part of it goes along each. Try to find a push with equal shadows.'}
      </p>
    </Frame>
  );
}
