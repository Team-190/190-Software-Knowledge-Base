package first.robot.lessons;

import static org.wpilib.units.Units.Volts;

import edu.wpi.team190.gompeilib.core.utility.Setpoint;
import edu.wpi.team190.gompeilib.subsystems.generic.roller.GenericRoller;
import edu.wpi.team190.gompeilib.subsystems.generic.roller.GenericRollerIO;
import first.robot.subsystems.v2_Turnover.clopper.V2_TurnoverClopper;
import first.robot.testing.Peek;
import org.wpilib.command2.Command;
import org.wpilib.command2.CommandScheduler;
import org.wpilib.simulation.SimHooks;
import org.wpilib.units.VoltageUnit;
import org.wpilib.units.measure.Voltage;

/** Turnover's clopper on four fake rollers, off the scheduler, so a test runs its loops by hand. */
final class ClopperBench {
  /** A roller motor: what it was last told, and how hard the test says it's pushing. */
  static final class Roller implements GenericRollerIO {
    Voltage volts;
    double torqueAmps;

    @Override
    public void updateInputs(GenericRollerIOInputs inputs) {
      inputs.torqueCurrentAmps = new double[] {torqueAmps};
    }

    @Override
    public void setVoltageGoal(Voltage volts) {
      this.volts = volts;
    }

    /** The last voltage, in volts (0 if it was never told one). */
    double v() {
      return volts == null ? 0 : volts.in(Volts);
    }
  }

  final Roller floor = new Roller();
  final Roller top = new Roller();
  final Roller bottom = new Roller();
  final Roller side = new Roller();
  final V2_TurnoverClopper clopper = new V2_TurnoverClopper(floor, top, bottom, side);

  ClopperBench() {
    CommandScheduler.getInstance().unregisterSubsystem(clopper);
  }

  /** One robot loop: time moves, the clopper runs, then the scheduler (its triggers and commands). */
  void loop() {
    SimHooks.stepTiming(0.02);
    clopper.periodic();
    CommandScheduler.getInstance().run();
  }

  void loops(int n) {
    for (int i = 0; i < n; i++) loop();
  }

  /** A setpoint field of the clopper, by name (like {@code rollerFloorSetpoint}). */
  Setpoint<VoltageUnit> setpoint(String name) {
    return Peek.field(clopper, name);
  }

  /** Sets one of the clopper's normal setpoints directly, without any of its commands. */
  void setNormal(String name, double volts) {
    setpoint(name).setSetpoint(Volts.of(volts));
  }

  /** Runs both tunnel rollers (normal setpoints), without any of the clopper's commands. */
  void tunnel(double volts) {
    setNormal("ballTunnelTopSetpoint", volts);
    setNormal("ballTunnelBottomSetpoint", volts);
  }

  GenericRoller roller(String name) {
    return Peek.field(clopper, name);
  }

  /** Starts {@code command} by hand and runs it a loop. */
  void start(Command command) {
    command.initialize();
    loop();
    command.execute();
    loop();
  }

  /** Runs a command that should finish at once, then a loop so the rollers get the result. */
  void once(Command command) {
    command.initialize();
    command.execute();
    command.end(false);
    loop();
  }
}
