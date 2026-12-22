import { useState, type JSX } from 'react';
import styles from './mentor.module.css';

/**
 * Seven steps of one blue ramp (mentor.module.css --heat-0..6): light to dark on the light theme,
 * dark to light on the dark one, so "a little" always sits near the page. 0 minutes is empty.
 */
const STEPS = 7;
const step = (m: number) => (m <= 0 ? -1 : Math.min(STEPS - 1, Math.floor(((m - 1) / 60) * STEPS)));
const heat = (s: number) => ({ background: `var(--heat-${s})` });

/**
 * When the student works: active minutes in each hour of each of the last four weeks. Hover a cell
 * for its numbers; "Show as table" lists them. A ramp legend under it says what the shades mean.
 */
export default function Heatmap({ grid }: { grid: { day: string; hours: number[] }[] }): JSX.Element {
  const [hover, setHover] = useState<{ day: string; hour: number; m: number; x: number; y: number }>();
  const [table, setTable] = useState(false);
  const label = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });
  const hourLabel = (h: number) => new Date(Date.UTC(2000, 0, 1, h)).toLocaleTimeString(undefined, { hour: 'numeric', timeZone: 'UTC' });
  const total = grid.reduce((n, d) => n + d.hours.reduce((a, b) => a + b, 0), 0);

  return (
    <div className={styles.heatmapWrap}>
      <div className={styles.sectionHead}>
        <h3>When they work (last 4 weeks)</h3>
        <button type="button" className={styles.smallButton} onClick={() => setTable((t) => !t)}>
          {table ? 'Show as chart' : 'Show as table'}
        </button>
      </div>
      {total === 0 ? (
        <p className={styles.muted}>No activity in the last 4 weeks.</p>
      ) : table ? (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Day</th>
                <th>Active minutes</th>
                <th>Hours with activity</th>
              </tr>
            </thead>
            <tbody>
              {grid
                .filter((d) => d.hours.some(Boolean))
                .map((d) => (
                  <tr key={d.day}>
                    <td>{label(d.day)}</td>
                    <td className={styles.num}>{d.hours.reduce((a, b) => a + b, 0)}</td>
                    <td>
                      {d.hours
                        .map((m, h) => (m ? `${hourLabel(h)} (${m})` : ''))
                        .filter(Boolean)
                        .join(', ')}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className={styles.heatmap} onMouseLeave={() => setHover(undefined)}>
          <div className={styles.heatHours} aria-hidden>
            <span />
            {Array.from({ length: 24 }, (_, h) => (
              <span key={h}>{h % 6 === 0 ? hourLabel(h) : ''}</span>
            ))}
          </div>
          {grid.map((d) => (
            <div key={d.day} className={styles.heatRow}>
              <span className={styles.heatDay}>{label(d.day)}</span>
              {d.hours.map((m, h) => {
                const s = step(m);
                return (
                  <span
                    key={h}
                    className={styles.heatCell}
                    style={s >= 0 ? heat(s) : undefined}
                    aria-label={`${label(d.day)} ${hourLabel(h)}: ${m} active minutes`}
                    onMouseEnter={(e) => {
                      const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
                      const box = (e.currentTarget.closest(`.${styles.heatmap}`) as HTMLElement).getBoundingClientRect();
                      setHover({ day: d.day, hour: h, m, x: r.left - box.left + r.width / 2, y: r.top - box.top });
                    }}
                  />
                );
              })}
            </div>
          ))}
          {hover && (
            <div className={styles.tooltip} style={{ left: hover.x, top: hover.y }} role="status">
              <strong>
                {label(hover.day)}, {hourLabel(hover.hour)}
              </strong>
              <br />
              {hover.m} active minute{hover.m === 1 ? '' : 's'}
            </div>
          )}
          <div className={styles.heatLegend}>
            <span>0</span>
            <span className={styles.heatCell} />
            {Array.from({ length: STEPS }, (_, s) => (
              <span key={s} className={styles.heatCell} style={heat(s)} />
            ))}
            <span>60 active minutes in the hour</span>
          </div>
        </div>
      )}
    </div>
  );
}
