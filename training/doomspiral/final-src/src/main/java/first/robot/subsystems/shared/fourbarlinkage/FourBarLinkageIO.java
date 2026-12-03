package first.robot.subsystems.shared.fourbarlinkage;

import static org.wpilib.units.Units.*;

import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.units.measure.*;
import edu.wpi.team190.gompeilib.core.utility.control.Gains;
import edu.wpi.team190.gompeilib.core.utility.control.constraints.AngularPositionConstraints;
import org.littletonrobotics.junction.AutoLog;

public interface FourBarLinkageIO {
  @AutoLog
  class FourBarLinkageIOInputs {

    // Angles, not Rotation2d: the linkage passes 180° (agitate goes to ~186°), and WPILib 2027's
    // Rotation2d wraps to (-180°, 180°].
    public Angle position = Radians.of(0);
    public AngularVelocity velocity = RadiansPerSecond.zero();
    public Voltage appliedVolts = Volts.zero();
    public Current supplyCurrent = Amps.zero();
    public Current torqueCurrent = Amps.zero();
    public Temperature temperature = Celsius.zero();
    public Angle positionGoal = Radians.of(0);
    public Angle positionSetpoint = Radians.of(0);
    public Angle positionError = Radians.of(0);

    public Rotation2d canCoderAbsolutePosition = new Rotation2d();
  }

  /** Updates AdvantageKit inputs. */
  default void updateInputs(FourBarLinkageIOInputs inputs) {}

  /** Sets motor voltage. */
  default void setVoltageGoal(Voltage volts) {}

  /** Sets motor closed loop position. */
  default void setPosition(Angle position) {}

  /** Sets motor closed loop position setpoint. */
  default void setPositionGoal(Angle position) {}

  /** Sets motor PID gains. */
  default void setGains(Gains gains) {}

  /** Sets motor profile. */
  default void setProfile(AngularPositionConstraints constraints) {}

  /** Checks if the linkage is at the goal position. */
  default boolean atPositionGoal(Angle positionReference) {
    return false;
  }

  default boolean atVoltageGoal(Voltage voltageReference) {
    return false;
  }
}
