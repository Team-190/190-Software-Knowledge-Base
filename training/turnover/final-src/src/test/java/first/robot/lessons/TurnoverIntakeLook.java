package first.robot.lessons;

import static org.wpilib.units.Units.Volts;

import first.robot.subsystems.shared.fourbarlinkage.FourBarLinkage;
import first.robot.subsystems.shared.intake.Intake;
import first.robot.subsystems.shared.intake.IntakeConstants.IntakeState;
import first.robot.testing.Peek;
import edu.wpi.team190.gompeilib.core.utility.Setpoint;
import org.wpilib.units.VoltageUnit;

/** What the simulated robot's intake is doing, read from its fields. */
final class TurnoverIntakeLook {
  private TurnoverIntakeLook() {}

  static boolean rollerOverridden(Intake intake) {
    return Peek.field(intake, "overrideRoller");
  }

  static double overrideVolts(Intake intake) {
    Setpoint<VoltageUnit> s = Peek.field(intake, "normalVoltageSetpoint");
    return s.getSetpoint().in(Volts);
  }

  static IntakeState state(Intake intake) {
    return Peek.field(intake, "intakeState");
  }

  /** The linkage's voltage goal, or NaN if it isn't being driven by a voltage. */
  static double linkageVolts(Intake intake) {
    FourBarLinkage linkage = Peek.field(intake, "linkage");
    Object state = Peek.field(linkage, "currentState");
    if (!String.valueOf(state).contains("VOLTAGE")) return Double.NaN;
    return linkage.getVoltageGoal().getSetpoint().in(Volts);
  }
}
