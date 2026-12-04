/**
 * Minimal client for WPILib's halsim_ws protocol (the JSON websocket the simulated robot program
 * exposes when FRC190_PLATFORM_SIM is set). Messages look like
 *   { "type": "DriverStation", "device": "", "data": { ">enabled": true } }
 * Keys starting with ">" are inputs to the robot; "<" are outputs from it.
 * Spec: https://github.com/wpilibsuite/allwpilib/blob/main/simulation/halsim_ws_core/doc/hardware_ws_api.md
 *
 * WPILib 2027 sets the mode with a single ">robotMode" integer (0 unknown, 1 autonomous,
 * 2 teleoperated, 3 utility); the old ">autonomous"/">test" flags are output-only now.
 */
/** HAL device types that show up in every sim but mean nothing in these trainings. */
const HIDDEN_TYPES = new Set(['AddressableLED', 'CTREPCM', 'REVPH', 'Solenoid', 'PowerDistribution', 'Relay', 'DutyCycle']);

export type Mode = 'teleop' | 'autonomous' | 'utility';

const ROBOT_MODE: Record<Mode, number> = { autonomous: 1, teleop: 2, utility: 3 };

export type HalMessage = { type: string; device: string; data: Record<string, unknown> };

export class HalSimClient {
  private ws?: WebSocket;
  /** Latest output values by "type device" → key → value, for the sim data panel. */
  readonly values = new Map<string, Record<string, unknown>>();
  onChange?: () => void;
  onOpen?: () => void;
  onClose?: () => void;
  private joystickTimer?: ReturnType<typeof setInterval>;
  private axes = [0, 0, 0, 0, 0, 0];
  private buttons: boolean[] = Array(12).fill(false);

  /** @param hiddenTypes extra HAL device types to leave out of {@link values}. */
  constructor(
    private readonly url: string,
    private readonly hiddenTypes: readonly string[] = [],
  ) {}

  connect(): void {
    this.ws = new WebSocket(this.url);
    this.ws.onopen = () => {
      this.onOpen?.();
      this.joystickTimer = setInterval(() => this.sendJoystick(), 50);
    };
    this.ws.onclose = () => {
      clearInterval(this.joystickTimer);
      this.onClose?.();
    };
    this.ws.onmessage = (ev) => {
      let msg: HalMessage;
      try {
        msg = JSON.parse(String(ev.data));
      } catch {
        return;
      }
      const key = msg.device ? `${msg.type} ${msg.device}` : msg.type;
      // halsim_ws reports every possible device slot; only show ones the robot code created, and
      // skip HAL devices the trainings never use (they report placeholder zeros).
      if (msg.data?.['<init'] === false || HIDDEN_TYPES.has(msg.type) || this.hiddenTypes.includes(msg.type)) {
        if (this.values.delete(key)) this.onChange?.();
        return;
      }
      const outputs = Object.fromEntries(
        Object.entries(msg.data ?? {}).filter(([k]) => k.startsWith('<') && k !== '<init'),
      );
      if (Object.keys(outputs).length === 0) return;
      this.values.set(key, { ...this.values.get(key), ...outputs });
      this.onChange?.();
    };
  }

  close(): void {
    clearInterval(this.joystickTimer);
    this.ws?.close();
  }

  private send(msg: HalMessage): void {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(msg));
  }

  setState(enabled: boolean, mode: Mode): void {
    this.send({
      type: 'DriverStation',
      device: '',
      // A real Driver Station always reports a station. Autos that flip paths by alliance (the 2025
      // robots' Choreo routines) wait until the alliance is known, so always send one.
      data: {
        '>enabled': enabled,
        '>robotMode': ROBOT_MODE[mode],
        '>station': 'blue1',
        '>ds': true,
        '>new_data': true,
      },
    });
  }

  /** Joystick 0 from the browser Gamepad API (first connected controller) or keyboard WASD. */
  setKeyboardAxes(axes: number[]): void {
    this.axes = axes;
  }

  private sendJoystick(): void {
    const pad = typeof navigator !== 'undefined' ? navigator.getGamepads?.().find((g) => g) : undefined;
    const data = pad ? xboxFromGamepad(pad) : { axes: this.axes, buttons: this.buttons, pov: POV_CENTER };
    this.send({ type: 'Joystick', device: '0', data: { '>axes': data.axes, '>buttons': data.buttons, '>povs': [data.pov] } });
    // WPILib only hands joystick data to robot code when the DS says a new packet arrived.
    this.send({ type: 'DriverStation', device: '', data: { '>new_data': true } });
  }
}

/** WPILib 2027 POVs are a bitmask (POVDirection): 0 = centered, up 1, right 2, down 4, left 8. */
const POV_CENTER = 0;

const round = (v: number) => Math.round(v * 100) / 100;

/**
 * The browser's "standard" gamepad layout to WPILib's Xbox layout.
 * Browser axes: 0 LX, 1 LY, 2 RX, 3 RY; triggers are buttons 6/7; D-pad is buttons 12-15.
 * WPILib axes: 0 LX, 1 LY, 2 LT, 3 RT, 4 RX, 5 RY.
 * WPILib buttons (index = number - 1): A, B, X, Y, LB, RB, Back, Start, LS, RS.
 */
export function xboxFromGamepad(pad: Pick<Gamepad, 'axes' | 'buttons'>): { axes: number[]; buttons: boolean[]; pov: number } {
  const a = (i: number) => round(pad.axes[i] ?? 0);
  const b = (i: number) => pad.buttons[i];
  const axes = [a(0), a(1), round(b(6)?.value ?? 0), round(b(7)?.value ?? 0), a(2), a(3)];
  const buttons = [0, 1, 2, 3, 4, 5, 8, 9, 10, 11].map((i) => Boolean(b(i)?.pressed));
  const pov = (b(12)?.pressed ? 1 : 0) | (b(15)?.pressed ? 2 : 0) | (b(13)?.pressed ? 4 : 0) | (b(14)?.pressed ? 8 : 0);
  return { axes, buttons, pov };
}
