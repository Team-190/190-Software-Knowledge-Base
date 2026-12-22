package first.robot.lessons;

import first.robot.RobotState;
import first.robot.subsystems.shared.elevator.Elevator;
import first.robot.subsystems.shared.elevator.Elevator.ElevatorCSB;
import first.robot.subsystems.shared.funnel.Funnel.FunnelCSB;
import first.robot.subsystems.v1_StackUp.manipulator.V1_StackUpManipulator;
import first.robot.subsystems.v1_StackUp.manipulator.V1_StackUpManipulatorIO;
import org.wpilib.command2.Command;
import org.wpilib.command2.CommandScheduler;
import org.wpilib.simulation.DriverStationSim;
import org.wpilib.simulation.SimHooks;

/** StackUp's elevator, funnel and manipulator on pretend motors, run by the command scheduler. */
final class StackBench implements AutoCloseable {
  /** The manipulator roller: turns 0.5 rad per loop per volt; the test sets its current. */
  static final class Roller implements V1_StackUpManipulatorIO {
    double radians;
    double volts;
    double torqueAmps;

    @Override
    public void updateInputs(V1_StackUpManipulatorIOInputs inputs) {
      radians += volts * 0.5;
      inputs.positionRadians = radians;
      inputs.appliedVolts = volts;
      inputs.torqueCurrentAmps = torqueAmps;
    }

    @Override
    public void setVoltage(double v) {
      volts = v;
    }
  }

  final ElevatorBench.Motor elevatorMotor = new ElevatorBench.Motor();
  final Elevator elevatorCore = new Elevator(elevatorMotor);
  final ElevatorCSB elevator = elevatorCore.getCSB();
  final FunnelBench funnelBench = new FunnelBench();
  final FunnelCSB funnel = funnelBench.funnel.getCSB();
  final Roller roller = new Roller();
  final V1_StackUpManipulator manipulator = new V1_StackUpManipulator(roller);

  StackBench() {
    CommandScheduler.getInstance().unregisterSubsystem(elevatorCore);
    elevatorMotor.metersPerLoop = 1000;
  }

  /** One robot loop: subsystems' periodics, then commands. */
  void loop() {
    SimHooks.stepTiming(0.02);
    DriverStationSim.notifyNewData();
    CommandScheduler.getInstance().run();
  }

  void loops(int n) {
    for (int i = 0; i < n; i++) loop();
  }

  /** Schedules {@code c} and runs loops, calling {@code each} before every loop, until it ends; returns the loops, or -1. */
  int run(Command c, int max, Runnable each) {
    CommandScheduler.getInstance().schedule(c);
    for (int i = 0; i < max; i++) {
      each.run();
      loop();
      if (!c.isScheduled()) return i + 1;
    }
    return -1;
  }

  @Override
  public void close() {
    CommandScheduler.getInstance().cancelAll();
    CommandScheduler.getInstance().unregisterSubsystem(elevator, funnel, manipulator);
    RobotState.setIntakingCoral(false);
  }
}
