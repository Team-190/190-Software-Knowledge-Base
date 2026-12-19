package first.robot.lessons;

import edu.wpi.team190.gompeilib.subsystems.generic.roller.GenericRollerIO;
import first.robot.subsystems.shared.intake.Intake;
import first.robot.subsystems.shared.intake.IntakeConstants.IntakeState;
import first.robot.testing.Peek;
import org.wpilib.command2.CommandScheduler;
import org.wpilib.units.measure.Voltage;

/** The shared intake on fake motors, off the scheduler, so a test runs its loops by hand. */
final class IntakeBench {
  /** The roller motor: what it was last told, and whether it says it got there. */
  static final class Roller implements GenericRollerIO {
    Voltage volts;
    boolean atGoal;

    @Override
    public void setVoltageGoal(Voltage volts) {
      this.volts = volts;
    }

    @Override
    public boolean atVoltageGoal(Voltage voltageReference) {
      return atGoal;
    }
  }

  final Roller roller = new Roller();
  final FourBarFake linkage = new FourBarFake();
  /** The fast-intake button. */
  boolean fast;
  final Intake intake = new Intake(roller, linkage, () -> fast, new Intake.IntakeStateSetter());

  IntakeBench() {
    CommandScheduler.getInstance().unregisterSubsystem(intake);
  }

  IntakeState state() {
    return Peek.field(intake, "intakeState");
  }

  /** Puts the intake in {@code state} directly, without any command. */
  void force(IntakeState state) {
    Peek.set(intake, "intakeState", state);
  }

  void loop() {
    intake.periodic();
  }
}
