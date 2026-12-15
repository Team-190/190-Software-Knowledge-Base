import { useEffect, useState, type JSX } from 'react';
import type { Api, TreeEntry } from './api';
import styles from './ide.module.css';

/** The team's robots ship their dashboard layout with the code, one per robot. */
const LAYOUT_FILE = /^src\/main\/deploy\/(?:.+\/)?elastic-layout\.json$/;

/** For projects without one: the auto chooser, the clock and the battery. */
const DEFAULT_LAYOUT = {
  version: 1.2,
  grid_size: 32,
  tabs: [
    {
      name: 'Drive team',
      grid_layout: {
        layouts: [],
        containers: [
          { title: 'Pick an auto', x: 0, y: 0, width: 416, height: 128, type: 'ComboBox Chooser', properties: { topic: '/Autonomous Modes', period: 0.06, sort_options: false } },
          { title: 'Match Time', x: 0, y: 128, width: 416, height: 160, type: 'Match Time', properties: { topic: '/AdvantageKit/DriverStation/MatchTime', period: 0.06, data_type: 'double', time_display_mode: 'Minutes and Seconds', red_start_time: 15, yellow_start_time: 30 } },
          { title: 'Battery Voltage', x: 0, y: 288, width: 416, height: 128, type: 'Voltage View', properties: { topic: '/AdvantageKit/SystemStats/BatteryVoltage', period: 0.06, data_type: 'double', min_value: 4, max_value: 13, divisions: 5, inverted: false, orientation: 'horizontal' } },
        ],
      },
    },
  ],
};

/**
 * The browser build of Elastic (platform/elastic-web) in an iframe, connected to the student's
 * simulator through the server's NT4 proxy. Its first layout is the robot's own from the project, or
 * a small default; from then on it's whatever the student saves in Elastic (Ctrl+S), kept in this
 * browser per project (bridge.js) and never written to the robot's file.
 */
export default function ElasticPane({ url, api, course, tree }: { /** Elastic's address with its `nt` and `project` parameters. */ url: string; api: Api; course: string; tree: TreeEntry[] }): JSX.Element {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let cancelled = false;
    const start = async () => {
      // Same key as platform/elastic-web/bridge.js, in shared_preferences' encoding: a JSON string.
      const key = `frc190.elastic.layout.${course}`;
      if (window.localStorage.getItem(key) === null) {
        const files = tree.map((t) => t.path).filter((p) => LAYOUT_FILE.test(p));
        const file = files.find((p) => p.toLowerCase().includes(course)) ?? files[0];
        const layout = file ? await api.read(course, file).then((r) => r.content, () => undefined) : undefined;
        window.localStorage.setItem(key, JSON.stringify(layout ?? JSON.stringify(DEFAULT_LAYOUT)));
      }
    };
    // Storage full or blocked: Elastic still opens, on its own empty layout.
    void start()
      .catch(() => undefined)
      .then(() => !cancelled && setReady(true));
    return () => {
      cancelled = true;
    };
    // The layout is only read when the pane opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api, course]);

  return ready ? <iframe className={styles.toolFrame} src={url} title="Elastic" allow="clipboard-read; clipboard-write" /> : <div className={styles.toolEmpty}>Opening Elastic…</div>;
}
