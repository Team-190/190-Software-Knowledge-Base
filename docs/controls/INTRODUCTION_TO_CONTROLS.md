import useBaseUrl from '@docusaurus/useBaseUrl';

# ⚙️ Introduction To Controls

A motor only understands one thing: how much voltage it's being given. A robot, on the other hand, needs an arm held at
45 degrees, a flywheel spinning at exactly the right speed, or a drivetrain following a path. **Controls** is
everything in between: turning "what we want the mechanism to do" into "what to send the motor right now," over and
over, many times a second.

## Why Not Just Turn the Motor On?

Imagine raising an elevator to a scoring height by running the motor for one second. It might work the first time.
Then the battery drains a little and the same second lifts it less. A game piece adds weight. The chain loosens over
a competition. The code never changed, but the robot misses.

Good control has to deal with three things:

- **Physics.** Gravity pulls on arms and elevators, friction resists everything, and heavy mechanisms can't start or
  stop instantly.
- **Change.** Battery voltage, temperature and wear are different in every match.
- **Limits.** A mechanism has a top speed, an end of travel, and a point where it breaks.

## Predict, Then Correct

Almost everything in this section is one of two ideas:

- **Open loop** control *predicts*: given what we know about the mechanism, this voltage should do it. It acts
  instantly, but never finds out whether it was right.
- **Closed loop** control *corrects*: a sensor measures what really happened, and the difference between that and what
  we wanted changes the output.

<img
src={useBaseUrl("img/images/open_loop_control/open-vs-closed-loop.svg")}
alt="Open loop sends a command straight to the motor. Closed loop also measures the result and feeds the error back into the controller."
width="620"
/>

Most of our mechanisms use both. The prediction does most of the work, and the correction cleans up what's left.

## A Few Words You'll See Everywhere

| Word | Meaning | On an elevator |
| --- | --- | --- |
| **Setpoint** | What we want | 1.2 m |
| **Measurement** | What the sensor says | 1.05 m |
| **Error** | Setpoint minus measurement | 0.15 m |
| **Output** | What the motor is told | 3.4 V |
| **Gain** | A number that sets how strongly a controller reacts | volts per meter of error |

## Where To Go From Here

1. [Open Loop Control](./open_loop_control/OPEN_LOOP_CONTROL.md): commanding a motor, and predicting the voltage it needs with
   feedforward.
2. [Closed Loop Control](./closed_loop_control/CLOSED_LOOP_CONTROL.md): using a sensor to correct, with PID.
3. [Motion Profiles](./motion_profiling/MOTION_PROFILING.md): moving the setpoint smoothly, so the mechanism is never asked
   to do something impossible.
4. [Motors and Commutation](./motors/MOTORS.md): what's happening inside the motor.
5. [Hardware Communication](./hardware_communication/HARDWARE_COMMUNICATION.md): how commands and measurements travel between the
   robot controller, motor controllers and sensors.

:::tip
To feel the difference instead of reading about it, the [training tracks](../training/TRAINING_OVERVIEW.mdx) have you tune real
190 mechanisms in simulation.
:::
