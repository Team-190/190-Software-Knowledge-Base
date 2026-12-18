import { useState, type JSX } from 'react';
import { GREEN, ORANGE } from '../../figure/art';
import { Choice, Frame, Say, Slide } from '../Frame';
import s from '../lessons.module.css';
import { Parts } from '../parts';

const OLD = 110;
/** The same position is needed in several places. Typed into each, one change means finding them all. */
export function OneNumber(): JSX.Element {
  const [way, setWay] = useState<'typed' | 'named'>('typed');
  const [now, setNow] = useState(OLD);
  const places = ['Operator’s button', 'Driver’s climb button', 'Climb auto'];
  const get = (i: number) => (way === 'named' || i === 0 ? now : OLD);
  const wrong = places.filter((_, i) => get(i) !== now).length;
  return (
    <Frame>
      <Choice<'typed' | 'named'> label="How the position is written" options={[['typed', 'Number typed in each place'], ['named', 'One name, L1']]} value={way} set={setWay} />
      <svg viewBox="0 0 330 112" className={s.art} role="img" aria-label="Three places that send the climber to L1, and the angle each uses. With the number typed in each place, only the first one changes.">
        <Parts rows={places.map((name, i) => ({ name, does: `goes to ${get(i)}°`, is: get(i) === now ? 'good' : 'bad' }))} />
      </svg>
      <Slide name="Measured today" min={90} max={130} value={now} set={setNow} says={`${now}°`} />
      <Say>{now === OLD ? 'The hook got bent in the last match. Measure L1 again.' : wrong ? <>You changed the one you remembered. <b style={{ color: ORANGE }}>{wrong} others</b> still use the old angle.</> : <>You changed it in one place, and <b style={{ color: GREEN }}>everything follows</b>.</>}</Say>
    </Frame>
  );
}
