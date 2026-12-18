import { useState, type JSX } from 'react';
import { DIM, GREEN, INK, ORANGE, Text } from '../../figure/art';
import { Check } from '../../simulator/Bench';
import { Frame, Say, useFrames } from '../Frame';
import s from '../lessons.module.css';

// From ClimberConstants: both pressed this long before climbing, and disagreeing this long before trusting one.
const BOTH = 0.25;
const DISTRUST = 0.5;

/** Two switches, so one broken one can't start a climb. Watch the trust and the timers decide. */
export function TwoAreSafer(): JSX.Element {
  const [one, setOne] = useState(false);
  const [two, setTwo] = useState(false);
  const [broken, setBroken] = useState(false);
  const [both, setBoth] = useState(0); // how long both have been pressed
  const [apart, setApart] = useState(0); // how long they've disagreed
  const two2 = broken ? false : two; // a broken switch never closes
  const box = useFrames((dt) => {
    setBoth((x) => (one && two2 ? x + dt : 0));
    setApart((x) => (one !== two2 ? x + dt : 0));
  });
  const agree = one === two2;
  const trust = agree ? [true, true] : apart > DISTRUST ? [one, two2] : [false, false];
  const ready = trust[0] && trust[1] ? one && two2 && both > BOTH : trust[0] ? one : trust[1] ? two2 : false;
  const sw = (x: number, on: boolean, name: string, trusted: boolean) => (
    <g>
      <rect x={x} y="40" width="110" height="64" rx="8" fill="#26282c" stroke={trusted ? GREEN : DIM} strokeWidth="2.5" strokeDasharray={trusted ? undefined : '5 4'} />
      <Text x={x + 55} y={62} text={name} middle bold color="#fff" />
      <Text x={x + 55} y={82} text={on ? 'pressed' : 'open'} middle color={on ? GREEN : INK} />
      <Text x={x + 55} y={98} text={trusted ? 'trusted' : 'not trusted'} middle color={trusted ? GREEN : ORANGE} />
    </g>
  );
  return (
    <Frame box={box}>
      <svg viewBox="0 0 330 170" className={s.art} role="img" aria-label="Two limit switches side by side, each pressed or open and trusted or not, and a light that says whether the climber is ready.">
        {sw(20, one, 'Switch one', trust[0])}
        {sw(200, two2, 'Switch two', trust[1])}
        <circle cx="165" cy="136" r="14" fill={ready ? GREEN : '#34373d'} stroke="#fff" strokeWidth="2" />
        <Text x={165} y={164} text={ready ? 'ready to climb' : 'not ready'} middle bold color="#fff" />
        <Text x={165} y={22} text={!agree ? `disagree for ${apart.toFixed(1)} s` : one && two2 ? `both pressed ${both.toFixed(2)} s` : ''} middle color={INK} />
      </svg>
      <div className={s.controls}>
        <Check label="Press switch one" on={one} set={setOne} />
        <Check label="Press switch two" on={two} set={setTwo} />
        <Check label="Switch two is broken" on={broken} set={setBroken} />
      </div>
      <Say>{ready ? (trust[0] && trust[1] ? `Both pressed for over ${BOTH} s.` : 'Only one is trusted, and it’s pressed, so that’s enough.') : !agree && apart <= DISTRUST ? 'They disagree. For now, neither is trusted.' : !agree ? 'They’ve disagreed long enough: trust the one that’s pressed.' : one && two2 ? 'Both pressed: waiting a moment to be sure.' : 'Press the switches, or break one.'}</Say>
    </Frame>
  );
}
