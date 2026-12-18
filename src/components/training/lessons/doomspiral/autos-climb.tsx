import { useState, type JSX } from 'react';
import { GREEN, ORANGE } from '../../figure/art';
import { Check } from '../../simulator/Bench';
import { Frame, Say } from '../Frame';
import s from '../lessons.module.css';
import { Timeline } from '../timeline';

/** One step that never finishes holds up everything after it. A time limit lets the auto go on without it. */
export function DontGetStuck(): JSX.Element {
  const [broken, setBroken] = useState(true);
  const [limits, setLimits] = useState(false);
  const shoot = broken && !limits ? 20 : 3.5;
  const drive = shoot + 6.3;
  const align = drive + 1.4;
  const climbed = align + 1.8;
  const stuck = shoot === 20;
  return (
    <Frame>
      <Timeline
        aria-label="The climb auto's steps in order. If shooting never finishes and has no time limit, nothing after it runs. With time limits, the robot still climbs."
        seconds={20}
        start="Auto starts"
        rows={[
          { name: 'Shoot', bars: [{ from: 0, to: shoot, text: stuck ? 'waiting for the shooter to be ready' : 'shoot', color: broken ? ORANGE : undefined }] },
          { name: 'Drive to the tower', bars: stuck ? [{ from: 0, to: 20, text: 'never gets its turn', idle: true }] : [{ from: shoot, to: drive, text: 'drive, correct' }] },
          { name: 'Arm up, and line up', bars: stuck ? [] : [{ from: drive, to: align }] },
          { name: 'Pull up', bars: stuck ? [] : [{ from: align, to: climbed, color: GREEN }] },
        ]}
      />
      <div className={s.controls}>
        <Check label="The flywheel is broken" on={broken} set={setBroken} />
        <Check label="Steps have time limits" on={limits} set={setLimits} />
      </div>
      <Say>{stuck ? 'One broken part, and the whole auto stands still.' : broken ? 'It gave up on shooting after a few seconds, and still climbed.' : limits ? 'On a good day, the limits change nothing.' : 'Everything works today. What if the flywheel is broken?'}</Say>
    </Frame>
  );
}
