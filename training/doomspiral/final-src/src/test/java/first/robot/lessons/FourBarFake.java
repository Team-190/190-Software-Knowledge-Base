package first.robot.lessons;

import static org.wpilib.units.Units.Amps;

import first.robot.subsystems.shared.fourbarlinkage.FourBarLinkage;
import first.robot.subsystems.shared.fourbarlinkage.FourBarLinkageIO;
import first.robot.subsystems.shared.intake.IntakeConstants;
import org.wpilib.command2.Subsystem;
import org.wpilib.units.measure.Angle;
import org.wpilib.units.measure.Current;
import org.wpilib.units.measure.Voltage;

/** A four-bar linkage motor with nothing attached: the test sets where it is and sees what it was told. */
final class FourBarFake implements FourBarLinkageIO {
  Angle position;
  Voltage voltageGoal;
  Angle positionGoal;
  /** Whether the linkage says it has reached its goal. */
  boolean atGoal;
  /** How hard the motor is pushing. */
  Current torqueCurrent = Amps.of(0);

  @Override
  public void updateInputs(FourBarLinkageIOInputs inputs) {
    if (position != null) inputs.position = position;
    inputs.torqueCurrent = torqueCurrent;
  }

  @Override
  public boolean atPositionGoal(Angle positionReference) {
    return atGoal;
  }

  @Override
  public void setVoltageGoal(Voltage volts) {
    voltageGoal = volts;
  }

  @Override
  public void setPositionGoal(Angle position) {
    positionGoal = position;
  }

  /** The robot's own intake linkage, driven by {@code io}. */
  static FourBarLinkage linkage(FourBarFake io) {
    return new FourBarLinkage(io, IntakeConstants.LINKAGE_CONSTANTS, new Subsystem() {}, "Test");
  }
}
