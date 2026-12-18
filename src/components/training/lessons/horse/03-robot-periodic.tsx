import { useState, type JSX } from 'react';
import { BLUE, DIM, ORANGE, Text } from '../../figure/art';
import { Frame } from '../Frame';
import s from '../lessons.module.css';

/** A job's name, and what it does in a few words. */
type Jobs = Record<string, [string, string]>;
type News = { name: string; color: string; side: number; through: string[] }[];
const JOBS: Jobs = {
  motors: ['Motor signals', 'read every motor'],
  cameras: ['Cameras', 'look for tags'],
  commands: ['Scheduler', 'sense, then act'],
  dashboard: ['Dashboard', 'show it to people'],
};
/** Which jobs a piece of news has to pass through, in order, before the robot has acted on it and people can see that it did. */
const NEWS: News = [
  { name: 'Camera picture', color: BLUE, side: -9, through: ['cameras', 'commands', 'dashboard'] },
  { name: 'Motor speed', color: ORANGE, side: 9, through: ['motors', 'commands', 'dashboard'] },
];
const ROW = 46;
const COL = 54;
const TOP = 26;

/**
 * The loop runs its jobs from top to bottom. News that needs a job that has already run waits for the
 * next loop. The jobs start out in the order given, so give them in a bad one.
 */
export function LateNews({ jobs = { dashboard: JOBS.dashboard, commands: JOBS.commands, cameras: JOBS.cameras, motors: JOBS.motors }, news = NEWS, until = 'the robot acts on both, and shows it, right away' }: { jobs?: Jobs; news?: News; until?: string }): JSX.Element {
  const [order, setOrder] = useState(Object.keys(jobs));
  const up = (i: number) => {
    if (i === 0) return;
    const next = [...order];
    [next[i - 1], next[i]] = [next[i], next[i - 1]];
    setOrder(next);
  };
  const trips = news.map((n) => {
    let loop = 0;
    const stops = n.through.map((job, i) => {
      const row = order.indexOf(job);
      if (i && row < order.indexOf(n.through[i - 1])) loop++;
      return { loop, x: COL * (loop + 0.5) + n.side, y: TOP + ROW * (row + 0.5) };
    });
    return { ...n, stops, late: loop };
  });
  const late = trips.reduce((sum, t) => sum + t.late, 0);
  return (
    <Frame>
      <p className={s.say} style={{ minHeight: 0 }}>
        {["", "One piece", "Two pieces", "Three pieces"][news.length]} of news arrive just before loop 1. Move the jobs until {until}.
      </p>
      <div className={s.jobs}>
        <ol>
          {order.map((job, i) => (
            <li key={job}>
              <button type="button" aria-label={`Move ${jobs[job][0]} up`} aria-disabled={i === 0} onClick={() => up(i)}>
                ↑
              </button>
              <span>
                <b>{jobs[job][0]}</b>
                <small>{jobs[job][1]}</small>
              </span>
            </li>
          ))}
        </ol>
        <svg
          viewBox={`0 0 ${COL * 3} ${TOP + ROW * 4}`}
          width={COL * 3}
          height={TOP + ROW * 4}
          role="img"
          aria-label={`Three loops side by side, each running the jobs from top to bottom. ${trips.map((t) => `${t.name}: it gets all the way through in loop ${t.late + 1}.`).join(' ')}`}
        >
          {[0, 1, 2].map((n) => (
            <g key={n}>
              <Text x={COL * (n + 0.5)} y={16} text={`Loop ${n + 1}`} middle />
              <rect x={COL * n + 2} y={TOP} width={COL - 4} height={ROW * 4} rx="5" fill="#26282c" />
            </g>
          ))}
          {[1, 2, 3].map((n) => (
            <path key={n} d={`M0 ${TOP + ROW * n}H${COL * 3}`} stroke={DIM} opacity="0.5" />
          ))}
          {trips.map((t) => (
            <g key={t.name} stroke={t.color} strokeWidth="3" strokeLinecap="round">
              <path d={`M${t.stops[0].x} ${TOP - 2}V${t.stops[0].y}`} strokeWidth="2" strokeDasharray="1 5" />
              {t.stops.slice(1).map((p, i) => (
                <path key={i} d={`M${t.stops[i].x} ${t.stops[i].y}L${p.x} ${p.y}`} strokeDasharray={p.loop > t.stops[i].loop ? '5 7' : undefined} />
              ))}
              {t.stops.map((p, i) => (
                <circle key={i} cx={p.x} cy={p.y} r={i === t.stops.length - 1 ? 8 : 5.5} fill={i === t.stops.length - 1 ? '#fff' : t.color} />
              ))}
            </g>
          ))}
        </svg>
      </div>
      <dl className={s.counts}>
        {trips.map((t) => (
          <div key={t.name}>
            <dt>
              <span style={{ color: t.color }} aria-hidden>
                ■
              </span>{' '}
              {t.name}
            </dt>
            <dd>{t.late ? `${t.late * 20} ms late` : 'on time'}</dd>
          </div>
        ))}
      </dl>
      <p className={s.say} aria-live="polite">
        {late ? 'A dashed line is waiting: the job it needs has already run, so it sits there until the next loop.' : 'Nothing waits. Every job finds what it needs, because an earlier job just made it.'}
      </p>
    </Frame>
  );
}
