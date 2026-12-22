package first.robot.lessons;

import static org.wpilib.units.Units.Amps;

import first.robot.subsystems.shared.hood.Hood;
import first.robot.subsystems.shared.hood.HoodConstants;
import first.robot.subsystems.shared.hood.HoodIO;
import org.wpilib.command2.Subsystem;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.units.measure.Current;
import org.wpilib.units.measure.Voltage;

/** A hood motor with nothing attached: the test sets how hard it pushes and sees what it was told. */
final class HoodFake implements HoodIO {
  static final HoodConstants CONSTANTS = first.robot.subsystems.v2_Turnover.shooter.V2_TurnoverShooterConstants.HOOD_CONSTANTS;

  Voltage volts;
  Rotation2d positionGoal;
  /** The last position the motor was told it's at (re-zeroing), or null. */
  Rotation2d positionSet;
  Current torqueCurrent = Amps.of(0);
  /** Where the hood is, and whether it says it's at its goal. */
  Rotation2d position = new Rotation2d();
  boolean atGoal;

  @Override
  public void updateInputs(HoodIOInputs inputs) {
    inputs.torqueCurrent = torqueCurrent;
    inputs.position = position;
  }

  @Override
  public boolean atPositionGoal(Rotation2d positionReference) {
    return atGoal;
  }

  @Override
  public void setVoltage(Voltage volts) {
    this.volts = volts;
  }

  @Override
  public void setPositionGoal(Rotation2d positionGoal) {
    this.positionGoal = positionGoal;
  }

  @Override
  public void setPosition(Rotation2d position) {
    positionSet = position;
  }

  /** The robot's hood, on {@code io}. */
  static Hood hood(HoodFake io) {
    return new Hood(io, CONSTANTS, new Subsystem() {}, "Test");
  }
}
