package first.robot.subsystems.shared.turret;

import static org.wpilib.units.Units.*;

import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.units.measure.*;
import edu.wpi.team190.gompeilib.core.utility.control.Gains;
import edu.wpi.team190.gompeilib.core.utility.control.constraints.AngularPositionConstraints;
import org.littletonrobotics.junction.AutoLog;

/** Interface for V0 (Funky)'s turret subsystem */
public interface TurretIO {

  /** Inputs for Funky's turret subsystem */
  @AutoLog
  class TurretIOInputs {
    // Angle, not Rotation2d: the turret turns more than a full rotation, and WPILib 2027's
    // Rotation2d wraps to (-180°, 180°].
    public Angle angle = Radians.of(0);
    public AngularVelocity velocity = RadiansPerSecond.zero();
    public Voltage appliedVoltage = Volts.zero();
    public Current supplyCurrent = Amps.zero();
    public Current torqueCurrent = Amps.zero();
    public Temperature temperature = Celsius.zero();
    public Angle positionGoal = Radians.of(0);
    public Angle positionSetpoint = Radians.of(0);
    public Angle positionError = Radians.of(0);

    public Rotation2d encoder1Position = new Rotation2d();
    public Rotation2d encoder2Position = new Rotation2d();
  }

  /**
   * Updates AdvantageKit inputs.
   *
   * @param inputs The TurretIOInputs object to be populated.
   */
  default void updateInputs(TurretIOInputs inputs) {}

  /**
   * Sets the turret motor voltage.
   *
   * @param volts The voltage to set the turret motor to.
   */
  default void setVoltageGoal(Voltage volts) {}

  /**
   * Sets the turret goal.
   *
   * @param goal The turret goal as a Pose3d type.
   */
  default void setPositionGoal(Angle goal, AngularVelocity velocity, double feedforward) {}

  default void setPositionGoal(Angle goal, double feedforward) {}

  /** Checks whether the turret is within the tolerance of its goal and returns a boolean. */
  default boolean atPositionGoal(Angle positionReference) {
    return false;
  }

  default boolean atVoltageGoal(Voltage voltageReference) {
    return false;
  }

  default void updateGains(Gains gains) {}

  default void updateConstraints(AngularPositionConstraints constraints) {}

  /**
   * Sets the turret's current position to a value.
   *
   * @param position the position is a rotation2d object of the turret's angle on the 2d plane.
   */
  default void setPosition(Angle position) {}

  /**
   * Gets the position of encoder 1.
   *
   * @return position of encoder 1.
   */
  default Angle getEncoder1Position() {
    return Angle.ofBaseUnits(0, Radians);
  }

  /**
   * Gets the position of encoder 2.
   *
   * @return position of encoder 2.
   */
  default Angle getEncoder2Position() {
    return Angle.ofBaseUnits(0, Radians);
  }
}
