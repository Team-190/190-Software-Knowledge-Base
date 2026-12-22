#!/usr/bin/env node
// Smoke-tests a training project in headless sim, the way the platform runs it:
//   node training/tools/sim-smoke.mjs <project dir> [--auto-seconds 15] [--teleop-seconds 20]
//        [--expect-change <regex>]... [--list <regex>]... [--final <regex>]... [--auto <chooser option>]
//        --final prints each matching topic's last value (a Pose2d struct as x, y, degrees).
// Starts `./gradlew run` with FRC190_PLATFORM_SIM=1, then over halsim_ws enables autonomous, then
// teleop while sweeping joystick 0's axes and pressing each button and D-pad direction in turn.
// Exits 1 if the robot program prints an exception or dies, or if a NetworkTables topic matching an
// --expect-change regex (e.g. 'Elevator/Extension0/Position') never changed value: that's how
// a smoke test proves the mechanisms actually move, not just that nothing threw. The robot output goes to
// <project dir>/sim-smoke.log.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const dir = path.resolve(args[0] ?? '.');
const opt = (name, def) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? Number(args[i + 1]) : def;
};
const autoSeconds = opt('auto-seconds', 15);
const teleopSeconds = opt('teleop-seconds', 20);
const autoIdx = args.indexOf('--auto');
const autoName = autoIdx >= 0 ? args[autoIdx + 1] : null;
const listTopics = args.flatMap((a, i) => (a === '--list' ? [new RegExp(args[i + 1])] : []));
const finalTopics = args.flatMap((a, i) => (a === '--final' ? [new RegExp(args[i + 1])] : []));
const expectChange = args.flatMap((a, i) => (a === '--expect-change' ? [new RegExp(args[i + 1])] : []));
const training = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const log = fs.createWriteStream(path.join(dir, 'sim-smoke.log'));
const proc = spawn('./gradlew', ['-I', path.join(training, 'shared/gradle/local-maven.init.gradle'), 'run', '--console=plain'], {
  cwd: dir,
  env: { ...process.env, FRC190_PLATFORM_SIM: '1', FRC190_LOCAL_MAVEN: path.join(training, '.generated/maven') },
  detached: true,
});
let output = '';
let dead = false;
for (const s of [proc.stdout, proc.stderr]) {
  s.on('data', (d) => {
    output += d;
    log.write(d);
  });
}
proc.on('exit', () => (dead = true));
const stop = () => {
  try {
    process.kill(-proc.pid, 'SIGKILL');
  } catch {}
};
process.on('exit', stop);


// --- Minimal NT4 client: subscribe to everything AdvantageKit publishes, remember first/last values.
function msgpackDecode(buf) {
  let i = 0;
  const u8 = () => buf[i++];
  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const read = () => {
    const b = u8();
    if (b <= 0x7f) return b;
    if (b >= 0xe0) return b - 0x100;
    if ((b & 0xf0) === 0x90) return arr(b & 0x0f);
    if ((b & 0xf0) === 0x80) return map(b & 0x0f);
    if ((b & 0xe0) === 0xa0) return str(b & 0x1f);
    switch (b) {
      case 0xc0: return null;
      case 0xc2: return false;
      case 0xc3: return true;
      case 0xc4: return bin(u8());
      case 0xc5: { const n = view.getUint16(i); i += 2; return bin(n); }
      case 0xc6: { const n = view.getUint32(i); i += 4; return bin(n); }
      case 0xca: { const v = view.getFloat32(i); i += 4; return v; }
      case 0xcb: { const v = view.getFloat64(i); i += 8; return v; }
      case 0xcc: return u8();
      case 0xcd: { const v = view.getUint16(i); i += 2; return v; }
      case 0xce: { const v = view.getUint32(i); i += 4; return v; }
      case 0xcf: { const v = Number(view.getBigUint64(i)); i += 8; return v; }
      case 0xd0: { const v = view.getInt8(i); i += 1; return v; }
      case 0xd1: { const v = view.getInt16(i); i += 2; return v; }
      case 0xd2: { const v = view.getInt32(i); i += 4; return v; }
      case 0xd3: { const v = Number(view.getBigInt64(i)); i += 8; return v; }
      case 0xd9: return str(u8());
      case 0xda: { const n = view.getUint16(i); i += 2; return str(n); }
      case 0xdb: { const n = view.getUint32(i); i += 4; return str(n); }
      case 0xdc: { const n = view.getUint16(i); i += 2; return arr(n); }
      case 0xdd: { const n = view.getUint32(i); i += 4; return arr(n); }
      default: throw new Error(`msgpack 0x${b.toString(16)}`);
    }
  };
  const arr = (n) => Array.from({ length: n }, read);
  const map = (n) => Object.fromEntries(Array.from({ length: n }, () => [read(), read()]));
  const str = (n) => { const s = buf.subarray(i, i + n).toString('utf8'); i += n; return s; };
  const bin = (n) => { const s = buf.subarray(i, i + n).toString('hex'); i += n; return s; };
  const out = [];
  while (i < buf.length) out.push(read());
  return out;
}
const ntTopics = new Map(); // id -> name
const ntTypes = new Map(); // name -> NT type (like double, struct:Pose2d)
const ntFirst = new Map(); // name -> JSON of first value
const ntChanged = new Set();
const ntLast = new Map(); // name -> JSON of latest value
const ntSeen = new Map(); // name -> distinct values, in order (first 6)
// msgpack for one NT4 value message [pubuid, 0, type 4 (string), value].
// The timestamp is the newest server time seen: NT keeps the newer of two values, so a 0 would lose.
let ntServerTime = 0;
function ntStringMessage(pubuid, value) {
  const str = Buffer.from(value, 'utf8');
  const head = str.length < 32 ? Buffer.from([0xa0 | str.length]) : Buffer.from([0xd9, str.length]);
  const time = Buffer.alloc(9);
  time[0] = 0xcf;
  time.writeBigUInt64BE(BigInt(ntServerTime + 1), 1);
  return Buffer.concat([Buffer.from([0x94, pubuid]), time, Buffer.from([4]), head, str]);
}
function connectNT() {
  const nt = new WebSocket('ws://localhost:5810/nt/sim-smoke', ['v4.1.networktables.first.wpi.edu']);
  nt.binaryType = 'arraybuffer';
  nt.onopen = () => {
    nt.send(JSON.stringify([{ method: 'subscribe', params: { topics: ['/AdvantageKit/', '/Tunables/'], subuid: 1, options: { prefix: true, all: true } } }]));
    if (autoName) {
      // Pick the autonomous routine: WPILib tunables publish on <name>/value and listen on <name>/tune.
      nt.send(JSON.stringify([{ method: 'publish', params: { name: '/Tunables/Autonomous Modes/selected/tune', pubuid: 1, type: 'string', properties: {} } }]));
      setTimeout(() => nt.send(ntStringMessage(1, autoName)), 500);
    }
  };
  nt.onmessage = (ev) => {
    if (typeof ev.data === 'string') {
      for (const m of JSON.parse(ev.data)) if (m.method === 'announce') {
          ntTopics.set(m.params.id, m.params.name);
          ntTypes.set(m.params.name, m.params.type);
        }
      return;
    }
    const vals = msgpackDecode(Buffer.from(ev.data));
    for (const [id, time, , value] of vals) {
      if (id >= 0 && time > ntServerTime) ntServerTime = time;
      const name = ntTopics.get(id);
      if (!name) continue;
      const v = JSON.stringify(value);
      ntLast.set(name, v);
      const seen = ntSeen.get(name) ?? [];
      if (seen.length < 6 && !seen.includes(v)) ntSeen.set(name, [...seen, v]);
      if (!ntFirst.has(name)) ntFirst.set(name, v);
      else if (ntFirst.get(name) !== v) ntChanged.add(name);
    }
  };
  nt.onerror = () => {};
  return nt;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const fail = (why) => {
  console.error(`FAIL: ${why}\n--- last output ---\n${output.split('\n').slice(-40).join('\n')}`);
  process.exit(1);
};

// Wait for halsim_ws to accept connections (the first run compiles, so allow a while).
let ws;
for (let t = 0; !ws; t++) {
  if (dead) fail('robot program exited before halsim_ws came up');
  if (t > 600) fail('halsim_ws never came up');
  await sleep(1000);
  try {
    ws = await new Promise((res, rej) => {
      const w = new WebSocket('ws://localhost:3300/wpilibws');
      w.onopen = () => res(w);
      w.onerror = () => rej(new Error('no'));
    });
  } catch {}
}
const nt = connectNT();
const send = (type, device, data) => ws.send(JSON.stringify({ type, device, data }));
// A real Driver Station always reports a station; autos that flip their paths by alliance need one.
const ds = (enabled, robotMode) =>
  send('DriverStation', '', { '>enabled': enabled, '>robotMode': robotMode, '>station': 'blue1', '>ds': true, '>new_data': true });
let joy = { axes: [0, 0, 0, 0, 0, 0], buttons: Array(10).fill(false), pov: 0 };
const pump = setInterval(() => {
  for (const dev of ['0', '1']) send('Joystick', dev, { '>axes': joy.axes, '>buttons': joy.buttons, '>povs': [joy.pov] });
  send('DriverStation', '', { '>new_data': true });
}, 20);

// Real exceptions only: a thrown exception's first line ("java.lang.NullPointerException: ..."),
// WPILib's unhandled-exception banner, or a command that died. DriverStation "Error at ..." reports
// (e.g. AdvantageKit skipping an unloggable record field) are warnings, not failures.
const exceptionSeen = () =>
  /^(Exception in thread|Unhandled exception|Robots should not quit|Program Crash)|^[\w.$]+(Exception|Error)(: |$)|^Caused by: /m.test(output);
const phase = async (name, seconds, each) => {
  console.log(`${name} for ${seconds}s`);
  for (let i = 0; i < seconds * 10; i++) {
    each?.(i);
    await sleep(100);
    if (dead) fail(`robot program exited during ${name}`);
    if (exceptionSeen()) fail(`exception during ${name}`);
  }
};

await phase('disabled', 3);
if (autoName) console.log(`auto chooser: ${[...ntFirst.entries()].find(([n]) => n.endsWith('Autonomous Modes/active'))?.[1] ?? '(not seen)'}`);
ds(true, 1);
await phase('autonomous', autoSeconds);
ds(false, 1);
await phase('disabled', 2);
ds(true, 2);
await phase('teleop', teleopSeconds, (i) => {
  const t = i / 10;
  // Drive in a slow circle with the left stick, spin with the right; press one input at a time.
  joy.axes = [0.5 * Math.sin(t), 0.5 * Math.cos(t), 0, 0, 0.3 * Math.sin(t / 2), 0];
  // Hold the left trigger for the first 4 s (intakes run while held), then tap inputs in turn.
  const slot = i < 40 ? 10 : Math.floor(i / 5) % 16; // 0-9 buttons, 10-11 triggers, 12-15 D-pad
  joy.buttons = Array.from({ length: 10 }, (_, b) => b === slot);
  if (slot === 10) joy.axes[2] = 1;
  if (slot === 11) joy.axes[3] = 1;
  joy.pov = slot >= 12 ? 1 << (slot - 12) : 0;
});
ds(false, 2);
clearInterval(pump);
ws.close();
nt.close();
for (const re of listTopics)
  for (const n of [...ntFirst.keys()].filter((n) => re.test(n)).sort())
    console.log(`${ntChanged.has(n) ? 'changed  ' : 'constant '} ${n}  [${ntTypes.get(n) ?? '?'}]  ${(ntSeen.get(n) ?? []).map((v) => v.slice(0, 24)).join(' / ')}`);
for (const re of finalTopics)
  for (const n of [...ntFirst.keys()].filter((n) => re.test(n)).sort()) {
    const last = ntLast.get(n) ?? ''; // binary values arrive as hex strings
    if (/^"[0-9a-f]{48}"$/.test(last)) {
      const d = new DataView(Uint8Array.from(Buffer.from(last.slice(1, -1), 'hex')).buffer);
      const [x, y, r] = [0, 8, 16].map((o) => d.getFloat64(o, true));
      console.log(`final     ${n}  x=${x.toFixed(2)} y=${y.toFixed(2)} ${((r * 180) / Math.PI).toFixed(0)}°`);
    } else console.log(`final     ${n}  ${last.slice(0, 60)}`);
  }
for (const re of expectChange) {
  const matching = [...ntFirst.keys()].filter((n) => re.test(n));
  const moved = matching.filter((n) => ntChanged.has(n));
  console.log(`${re}: ${matching.length} topic(s), ${moved.length} changed${moved.length ? ' (' + moved.slice(0, 3).join(', ') + ')' : ''}`);
  if (!moved.length) fail(`nothing matching ${re} changed during the run`);
}
console.log('OK: no exceptions in auto or teleop');
stop();
process.exit(0);
