import { useState, type JSX } from 'react';
import { Button, Choice, Controls, Note, Slider, Stat, Stats } from './ui';
import s from './interactive.module.css';

/** Where an output goes in a state. `null`: the state leaves it alone. `live`: follows the slider. */
type Goal = number | 'live' | null;
type Props = {
  states: { name: string; goals: Record<string, Goal>; flag?: boolean }[];
  outputs: { name: string; unit: string; min: number; max: number; /** Nudge buttons, with limits. */ step?: number }[];
  /** A slider that "live" states follow. */
  live?: { label: string; unit: string; min: number; max: number; start: number; /** Output per unit of the slider, if not one to one: [at min, at max] per output. */ to?: Record<string, [number, number]> };
  /** Something true or false the state also decides. */
  flag?: string;
  /** Remembering: a trigger squeezed in, then let go. */
  latch?: { output: string; input: string; home: string; manual: string; note: string };
};

export default function StateMachine(p: Props): JSX.Element {
  return p.latch ? <Latch {...p} latch={p.latch} /> : <Machine {...p} />;
}

function Bar({ name, unit, min, max, value, loose }: { name: string; unit: string; min: number; max: number; value: number; loose?: boolean }): JSX.Element {
  const at = (v: number) => ((Math.max(min, Math.min(max, v)) - min) / (max - min)) * 100;
  const zero = at(Math.max(min, 0));
  return (
    <div className={s.bar}>
      <span>{name}</span>
      <div>
        <i style={{ left: `${Math.min(zero, at(value))}%`, width: `${Math.abs(at(value) - zero)}%` }} />
        {min < 0 && <u style={{ left: `${zero}%` }} />}
      </div>
      <output>
        {Number.isInteger(value) ? value : value.toFixed(Math.abs(max - min) < 2 ? 2 : 1)} {unit}
        {loose && <small>left alone</small>}
      </output>
    </div>
  );
}

function Machine({ states, outputs, live, flag }: Props): JSX.Element {
  const [state, setState] = useState(states[0].name);
  const [slide, setSlide] = useState(live?.start ?? 0);
  // How far each state's setpoint has been nudged. It stays nudged when you come back to that state.
  const [nudges, setNudges] = useState<Record<string, number>>({});
  const follow = (o: string) => {
    const to = live?.to?.[o];
    return live && to ? to[0] + ((to[1] - to[0]) * (slide - live.min)) / (live.max - live.min) : slide;
  };
  const goalOf = (o: Props['outputs'][number], name: string): number | undefined => {
    const g = states.find((x) => x.name === name)!.goals[o.name];
    if (g === null || g === undefined) return undefined;
    return Math.max(o.min, Math.min(o.max, (g === 'live' ? follow(o.name) : g) + (nudges[`${name}/${o.name}`] ?? 0)));
  };
  const [kept, setKept] = useState<Record<string, number>>(() => Object.fromEntries(outputs.map((o) => [o.name, goalOf(o, states[0].name) ?? 0])));
  const now = states.find((x) => x.name === state)!;
  const value = (o: Props['outputs'][number]) => goalOf(o, state) ?? kept[o.name];
  const go = (name: string) => {
    setKept(Object.fromEntries(outputs.map((o) => [o.name, value(o)])));
    setState(name);
  };
  return (
    <>
      <Controls>
        <Choice label="State" options={states.map((x) => x.name)} value={state} set={go} />
        {live && <Slider label={live.label} value={slide} set={setSlide} min={live.min} max={live.max} step={(live.max - live.min) / 50} unit={live.unit} show={(v) => v.toFixed(1)} />}
      </Controls>
      <div className={s.bars}>
        {outputs.map((o) => (
          <div key={o.name} className={s.barRow}>
            <Bar {...o} value={value(o)} loose={goalOf(o, state) === undefined} />
            {o.step && (
              <span className={s.nudge}>
                {([-1, 1] as const).map((way) => (
                  <Button
                    key={way}
                    disabled={!goalOf(o, state)}
                    onClick={() => {
                      const v = value(o);
                      // Like GompeiLib's Setpoint: + means harder in whichever direction it goes.
                      const next = Math.max(o.min, Math.min(o.max, v + way * Math.sign(v) * o.step!));
                      setNudges((n) => ({ ...n, [`${state}/${o.name}`]: (n[`${state}/${o.name}`] ?? 0) + next - v }));
                    }}>
                    {way < 0 ? '−' : '+'}
                  </Button>
                ))}
              </span>
            )}
          </div>
        ))}
      </div>
      {flag && (
        <Stats>
          <Stat label={flag} value={now.flag ? 'true' : 'false'} good={!!now.flag} />
        </Stats>
      )}
    </>
  );
}

/** An arm the driver moves by squeezing a trigger. With memory, reaching home once is enough to stay there. */
function Latch({ outputs, latch }: Props & { latch: NonNullable<Props['latch']> }): JSX.Element {
  const o = outputs.find((x) => x.name === latch.output) ?? outputs[0];
  const [squeeze, setSqueeze] = useState(0);
  const [memory, setMemory] = useState(false);
  const [reached, setReached] = useState(false);
  const [state, setState] = useState(latch.manual);
  // The trigger pulls the arm in: fully squeezed is home.
  const asks = o.max - (o.max - o.min) * (squeeze / 100);
  const home = asks <= o.min + (o.max - o.min) * 0.05;
  const move = (v: number) => {
    setSqueeze(v);
    if (state !== latch.manual) return;
    if (v >= 95) {
      setReached(true);
      if (memory) setState(latch.home);
    }
  };
  const again = () => {
    setSqueeze(0);
    setReached(false);
    setState(latch.manual);
  };
  return (
    <>
      <Controls>
        <Choice
          label="The code"
          options={[
            { value: 'now', label: 'only looks at right now' },
            { value: 'memory', label: 'remembers' },
          ]}
          value={memory ? 'memory' : 'now'}
          set={(v) => {
            setMemory(v === 'memory');
            again();
          }}
        />
        <Slider label={latch.input} value={squeeze} set={move} min={0} max={100} step={1} unit="%" />
        <Button onClick={() => move(0)}>Let go</Button>
        <Button onClick={again}>Start over</Button>
      </Controls>
      <div className={s.bars}>
        <Bar {...o} value={state === latch.home ? o.min : asks} />
      </div>
      <Stats>
        <Stat label="State" value={state} />
        <Stat label="Trigger asks for home right now" value={home ? 'true' : 'false'} good={home} />
        {memory && <Stat label="Reached home this time" value={reached ? 'true' : 'false'} good={reached} />}
      </Stats>
      <Note>{latch.note}</Note>
    </>
  );
}
