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
  static final HoodConstants CONSTANTS = first.robot.subsystems.v1_DoomSpiral.shooter.V1_DoomSpiralShooterConstants.HOOD_CONSTANTS;

  Voltage volts;
  Rotation2d positionGoal;
  /** The last position the motor was told it's at (re-zeroing), or null. */
  Rotation2d positionSet;
  Current torqueCurrent = Amps.of(0);
  /** What the motor says when asked whether it's at its position goal. */
  boolean atGoal;

  @Override
  public void updateInputs(HoodIOInputs inputs) {
    inputs.torqueCurrent = torqueCurrent;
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

  @Override
  public boolean atPositionGoal(Rotation2d position) {
    return atGoal;
  }

  /** The robot's hood, on {@code io}. */
  static Hood hood(HoodFake io) {
    return new Hood(io, CONSTANTS, new Subsystem() {}, "Test");
  }
}
