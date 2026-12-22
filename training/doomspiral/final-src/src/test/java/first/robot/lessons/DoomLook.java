package first.robot.lessons;

import static org.wpilib.units.Units.Degrees;
import static org.wpilib.units.Units.RadiansPerSecond;
import static org.wpilib.units.Units.Volts;

import edu.wpi.team190.gompeilib.core.utility.Setpoint;
import edu.wpi.team190.gompeilib.subsystems.arm.Arm;
import edu.wpi.team190.gompeilib.subsystems.generic.flywheel.GenericFlywheel;
import edu.wpi.team190.gompeilib.subsystems.generic.roller.GenericRoller;
import first.robot.subsystems.shared.climber.Climber;
import first.robot.subsystems.shared.hood.Hood;
import first.robot.subsystems.shared.intake.Intake;
import first.robot.subsystems.shared.intake.IntakeConstants.IntakeState;
import first.robot.subsystems.shared.fourbarlinkage.FourBarLinkage;
import first.robot.subsystems.v1_DoomSpiral.shooter.V1_DoomSpiralShooter;
import first.robot.subsystems.v1_DoomSpiral.shooter.V1_DoomSpiralShooterConstants.HoodGoal;
import first.robot.subsystems.v1_DoomSpiral.spindexer.V1_DoomSpiralSpindexer;
import first.robot.subsystems.v1_DoomSpiral.spindexer.V1_DoomSpiralSpindexerState;
import first.robot.testing.Peek;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.units.VoltageUnit;

/** Reads what DoomSpiral's real subsystems are doing, for the controls tests. */
final class DoomLook {
  private DoomLook() {}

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

  static HoodGoal hoodGoal(V1_DoomSpiralShooter shooter) {
    return Peek.field(shooter, "hoodGoal");
  }

  static Hood hood(V1_DoomSpiralShooter shooter) {
    return Peek.field(shooter, "hood");
  }

  static GenericFlywheel flywheel(V1_DoomSpiralShooter shooter) {
    return Peek.field(shooter, "flywheel");
  }

  static double hoodGoalDeg(V1_DoomSpiralShooter shooter) {
    return hood(shooter).getPositionGoal().getSetpoint().in(Degrees);
  }

  static double flywheelGoal(V1_DoomSpiralShooter shooter) {
    return flywheel(shooter).getVelocityGoal().getSetpoint().in(RadiansPerSecond);
  }

  static V1_DoomSpiralSpindexerState spindexerState(V1_DoomSpiralSpindexer s) {
    return Peek.field(s, "state");
  }

  static Setpoint<VoltageUnit> spindexerGoal(V1_DoomSpiralSpindexer s) {
    return Peek.field(s, "voltageGoal");
  }

  static GenericRoller feeder(V1_DoomSpiralSpindexer s) {
    return Peek.field(s, "feeder");
  }

  static Arm arm(Climber c) {
    return Peek.field(c, "arm");
  }

  static Rotation2d climberGoal(Climber c) {
    return Peek.field(c, "goal");
  }

  /** The climber arm's voltage, or NaN if it isn't being driven by a voltage. */
  static double armVolts(Climber c) {
    Arm arm = arm(c);
    if (!String.valueOf(arm.getCurrentState()).contains("VOLTAGE")) return Double.NaN;
    return arm.getVoltageGoal().getSetpoint().in(Volts);
  }
}
