/**
 * Checks the settings a lesson gives its interactive, for `npm run training -- pages --check`. A typo in
 * lessons.yml should fail there, not show a student an empty box.
 */
import { type Command, type Program } from './model/scheduler.ts';

type Any = Record<string, unknown>;
const is = (v: unknown): v is Any => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Allowed settings per engine (and kind). `!` means required. */
const KEYS: Record<string, string> = {
  mechanism: 'of goals! unit! seconds plant knobs gains inertia jam boost profile off ready',
  io: 'subsystem! io! plugs! command speed logs part sensor',
  commands: 'variants! conditions seconds',
  states: 'states! outputs! live flag latch',
  loop: 'jobs!',
  match: 'pairs jobs words pipeline',
  'field/split': 'max!',
  'field/target': 'target! name! tolerance alliance',
  'field/relative': '',
  'field/odometry': 'camera spin',
  'field/path': 'paths! reset events mirror',
  'curve/stick': 'drift',
  'curve/table': 'x! y! points! truth ask!',
  'units/gears': 'driving! driven! drum from! to!',
  'units/mixup': 'label! value! max! unit! perUnit! si!',
  'units/measures': 'left! right!',
};
export const ENGINES = [...new Set(Object.keys(KEYS).map((k) => k.split('/')[0]))];

function command(c: unknown, where: string, states: string[], out: string[]): void {
  if (!is(c)) return void out.push(`${where}: not a command`);
  const group = (['sequence', 'parallel', 'race', 'deadline'] as const).find((k) => k in c);
  if (group) {
    const list = (c as Any)[group];
    if (!Array.isArray(list) || !list.length) out.push(`${where}: ${group} needs a list of commands`);
    else list.forEach((x, i) => command(x, `${where} ${group}[${i}]`, states, out));
    const needs = Array.isArray(list) && group !== 'sequence' ? list.flatMap((x) => [...new Set(uses(x as Command))]) : [];
    if (new Set(needs).size < needs.length) out.push(`${where}: two commands in a ${group} use the same subsystem, which WPILib refuses`);
  } else if ('name' in c) {
    for (const s of [...Object.keys((c.sets as Any) ?? {}), ...Object.keys((c.after as Any) ?? {})]) if (!states.includes(s)) out.push(`${where}: sets "${s}", which isn't in "states"`);
    for (const k of Object.keys(c)) if (!['name', 'on', 'once', 'for', 'sets', 'after'].includes(k)) out.push(`${where}: unknown setting "${k}"`);
  } else if (typeof c.wait !== 'number' && typeof c.until !== 'string') out.push(`${where}: not a command`);
}
const uses = (c: Command): string[] => ('name' in c ? (c.on ? [c.on] : []) : 'wait' in c || 'until' in c ? [] : Object.values(c as Record<string, Command[]>)[0].flatMap(uses));
const waits = (c: Command): string[] => ('until' in c ? [c.until] : 'name' in c || 'wait' in c ? [] : Object.values(c as Record<string, Command[]>)[0].flatMap(waits));

/** Everything wrong with one `interactive:` entry. */
export function problems(entry: unknown): string[] {
  if (!is(entry)) return ['no interactive'];
  const out: string[] = [];
  for (const k of Object.keys(entry)) if (!['engine', 'ask', 'options', 'answer', 'because', 'todo', 'with'].includes(k)) out.push(`unknown key "${k}"`);
  for (const k of ['ask', 'because'] as const) if (typeof entry[k] !== 'string' || !entry[k].trim()) out.push(`no "${k}"`);
  const options = entry.options;
  if (!Array.isArray(options) || options.length < 2 || options.some((o) => typeof o !== 'string') || new Set(options).size < options.length) out.push('"options" needs at least two different strings (quote true, false and numbers)');
  else if (!Number.isInteger(entry.answer) || (entry.answer as number) < 0 || (entry.answer as number) >= options.length) out.push('"answer" is not the index of an option');
  const settings = is(entry.with) ? entry.with : {};
  const engine = String(entry.engine);
  if (!ENGINES.includes(engine)) return [...out, `unknown engine "${engine}"`];
  const id = engine in KEYS ? engine : `${engine}/${String(settings.kind)}`;
  if (!(id in KEYS)) return [...out, `${engine} has no kind "${String(settings.kind)}"`];
  const keys = KEYS[id].split(' ').filter(Boolean);
  for (const k of keys) if (k.endsWith('!') && settings[k.slice(0, -1)] === undefined) out.push(`${id} needs "${k.slice(0, -1)}"`);
  for (const k of Object.keys(settings)) if (k !== 'kind' && !keys.some((x) => x.replace('!', '') === k)) out.push(`${id} has no setting "${k}"`);
  if (out.length) return out;

  if (engine === 'commands') {
    for (const v of settings.variants as (Program & { name: string })[]) {
      const states = Object.keys(v.states ?? {});
      if (!v.name || !Array.isArray(v.bindings) || !v.bindings.length) {
        out.push('every variant needs a "name" and "bindings"');
        continue;
      }
      for (const b of v.bindings) {
        if (!b.button || !['whileTrue', 'onTrue', 'onFalse', 'toggleOnTrue'].includes(b.how)) out.push(`${v.name}: a binding needs a "button" and a "how" that WPILib has`);
        command(b.run, `${v.name}, ${b.button}`, states, out);
        if (!out.length) for (const w of waits(b.run)) if (![...((settings.conditions as string[]) ?? []), ...v.bindings.map((x) => x.button)].includes(w)) out.push(`${v.name}: waits for "${w}", which nothing on the page can switch on`);
      }
      for (const [s, c] of Object.entries(v.defaults ?? {})) {
        command(c, `${v.name}, default for ${s}`, states, out);
        if (!uses(c).includes(s)) out.push(`${v.name}: the default command for ${s} has to use it ("on: ${s}")`);
      }
    }
  }
  if (engine === 'states') {
    const names = (settings.outputs as Any[]).map((o) => String(o.name));
    for (const o of settings.outputs as Any[]) for (const k of ['name', 'unit', 'min', 'max']) if (o[k] === undefined) out.push(`output ${String(o.name)} has no "${k}"`);
    for (const st of settings.states as Any[]) {
      for (const [k, v] of Object.entries((st.goals as Any) ?? {})) {
        if (!names.includes(k)) out.push(`state ${String(st.name)} moves "${k}", which isn't an output`);
        if (v === 'live' ? !settings.live : v !== null && typeof v !== 'number') out.push(`state ${String(st.name)}: "${String(v)}" isn't a goal for ${k}`);
      }
    }
  }
  if (engine === 'loop') {
    const jobs = settings.jobs as { name: string; reads?: string[]; writes?: string[] }[];
    const made = jobs.flatMap((j) => j.writes ?? []);
    for (const j of jobs) for (const r of j.reads ?? []) if (!made.includes(r)) out.push(`"${j.name}" uses "${r}", which no job makes`);
  }
  if (engine === 'match' && !settings.pairs === !settings.pipeline) out.push('match needs either "pairs" or "pipeline"');
  return out;
}
