package first.robot.lessons;

import static org.wpilib.units.Units.Volts;

import edu.wpi.team190.gompeilib.subsystems.generic.roller.GenericRoller;
import edu.wpi.team190.gompeilib.subsystems.generic.roller.GenericRollerIO;
import first.robot.subsystems.v1_DoomSpiral.spindexer.V1_DoomSpiralSpindexer;
import first.robot.subsystems.v1_DoomSpiral.spindexer.V1_DoomSpiralSpindexerIO;
import first.robot.testing.Peek;
import org.wpilib.command2.Command;
import org.wpilib.command2.CommandScheduler;
import org.wpilib.simulation.SimHooks;
import org.wpilib.units.measure.Voltage;

/** DoomSpiral's spindexer on fake motors, off the scheduler, so a test runs its loops by hand. */
final class SpindexerBench {
  /** The spindexer motor: the last voltage it was told (NaN if never). */
  static final class Motor implements V1_DoomSpiralSpindexerIO {
    double volts = Double.NaN;

    @Override
    public void setVoltage(double volts) {
      this.volts = volts;
    }
  }

  /** A roller motor: the last voltage it was told. */
  static final class Roller implements GenericRollerIO {
    Voltage volts;

    @Override
    public void setVoltageGoal(Voltage volts) {
      this.volts = volts;
    }
  }

  final Motor motor = new Motor();
  final Roller kickerIO = new Roller();
  final Roller feederIO = new Roller();
  final V1_DoomSpiralSpindexer spindexer = new V1_DoomSpiralSpindexer(motor, kickerIO, feederIO, "Kicker", "Feeder");

  SpindexerBench() {
    CommandScheduler.getInstance().unregisterSubsystem(spindexer);
  }

  void loop() {
    SimHooks.stepTiming(0.02);
    spindexer.periodic();
  }

  /** Runs a command that should finish at once, then a loop so the motors get the result. */
  void once(Command command) {
    command.initialize();
    command.execute();
    command.end(false);
    loop();
  }

  /** What the kicker or feeder roller is aiming for, in volts. */
  double goal(String roller) {
    GenericRoller r = Peek.field(spindexer, roller);
    return r.getVoltageGoal().getSetpoint().in(Volts);
  }
}
