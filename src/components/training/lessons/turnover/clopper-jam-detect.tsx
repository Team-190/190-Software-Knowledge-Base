import { useMemo, useState, type JSX } from 'react';
import Graph from '../../../graph/Graph';
import { Frame, Say, Slide } from '../Frame';
import s from '../lessons.module.css';

const DT = 0.02;
const END = 7;
const LIMIT = 50;
/** Amps on a made-up side roller: bumps as fuel goes by, then a real jam at 2 s that comes back in pieces. */
const amps = (t: number): number => {
  const hum = 24 + 5 * Math.sin(t * 31) + 4 * Math.sin(t * 53);
  const bump = [0.5, 1.12, 5.9].some((at) => t >= at && t < at + 0.05);
  const jam = (t >= 2 && t < 2.6) || (t >= 3.3 && t < 3.6) || (t >= 4.4 && t < 4.62);
  return bump ? 66 : jam ? 72 + 5 * Math.sin(t * 40) : hum;
};

/** Raw current, then the same signal after waiting before "yes" and before "no". */
export function WaitBeforeYes(): JSX.Element {
  const [rise, setRise] = useState(0);
  const [fall, setFall] = useState(0);
  const { line, raw, calm, jams } = useMemo(() => {
    const out = { line: [] as [number, number][], raw: [] as [number, boolean][], calm: [] as [number, boolean][], jams: 0 };
    let is = false;
    let since = 0;
    for (let t = 0; t <= END + 1e-9; t += DT) {
      const a = amps(t);
      const high = a >= LIMIT;
      since = high === is ? 0 : since + DT;
      if (high !== is && since >= (high ? rise : fall) + DT / 2 - 1e-9) {
        is = high;
        since = 0;
        if (is) out.jams++;
      }
      out.line.push([t, a]);
      out.raw.push([t, high ? 'high' : false] as never);
      out.calm.push([t, is ? 'jam' : false] as never);
    }
    return out;
  }, [rise, fall]);
  return (
    <Frame caption="First bar: the current is over the limit. Second bar: what the trigger says.">
      <div className={s.full} role="group" aria-label="The side roller's current over time. Two bars under it show when it's over the limit, and when the trigger says there's a jam.">
        <Graph
          label="Side roller current over seven seconds, with short bumps and one long jam that comes and goes"
          height={230}
          seconds={END}
          min={0}
          max={90}
          series={[
            { name: 'Side roller', unit: 'A', points: line },
            { name: 'Limit', unit: 'A', goal: true, points: [[0, LIMIT], [END, LIMIT]] },
          ]}
          bands={[
            { name: 'Over it', points: raw },
            { name: 'Trigger', points: calm },
          ]}
        />
      </div>
      <Slide name="Wait to say yes" min={0} max={0.3} step={0.02} value={rise} set={setRise} says={`${rise.toFixed(2)} s`} />
      <Slide name="Wait to say no" min={0} max={4} step={0.25} value={fall} set={setFall} says={`${fall.toFixed(2)} s`} />
      <p className={s.big}>
        {jams} <span>{jams === 1 ? 'time the rollers reverse' : 'times the rollers reverse'}</span>
      </p>
      <Say>
        {rise < 0.05
          ? 'There was only one jam, at 2 seconds. But every bump counts as one too.'
          : jams > 1
            ? rise > 0.26
              ? 'Wait much longer, and it would miss real jams.'
              : 'The bumps are gone. But one jam is counted again every time it lets up for a moment.'
            : jams === 1
              ? 'One jam, one reverse.'
              : 'Now it misses the jam.'}
      </Say>
    </Frame>
  );
}
