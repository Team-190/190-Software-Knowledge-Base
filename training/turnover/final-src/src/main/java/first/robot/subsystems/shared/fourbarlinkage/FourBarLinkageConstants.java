package first.robot.subsystems.shared.fourbarlinkage;

import org.wpilib.units.measure.Angle;
import org.wpilib.hardware.bus.CANPort;
import com.ctre.phoenix6.CANBus;
import com.ctre.phoenix6.signals.SensorDirectionValue;
import org.wpilib.math.geometry.Pose3d;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.math.geometry.Translation3d;
import org.wpilib.math.system.DCMotor;
import org.wpilib.units.measure.Voltage;
import edu.wpi.team190.gompeilib.core.utility.control.CurrentLimits;
import edu.wpi.team190.gompeilib.core.utility.control.Gains;
import edu.wpi.team190.gompeilib.core.utility.control.constraints.AngularPositionConstraints;
import lombok.Builder;
import lombok.NonNull;

@Builder(setterPrefix = "with")
public class FourBarLinkageConstants {

  @Builder.Default public final CANBus canBus = new CANBus(CANPort.CAN_S0) /* was CANBus.roboRIO(); SystemCore has CAN_S0-S4 */;

  @NonNull public final Integer motorCanId;

  public final Integer canCoderCanId;
  public final Rotation2d canCoderOffset;
  public final SensorDirectionValue cancoderSensorDirection;

  @NonNull public final Rotation2d intakeAngleOffset;
  @NonNull public final Rotation2d zeroOffset;

  @NonNull public final Double gearRatio;
  @NonNull public final CurrentLimits currentLimits;
  @NonNull public final Double momentOfInertia;
  @NonNull public final DCMotor motorConfig;

  // WPILib 2027's Rotation2d wraps angles into (-180°, 180°], so a 190° limit would read as -170°.
  // Limits that can pass 180° are Angles (which don't wrap); 2k26 used Rotation2d here.
  @NonNull public final Angle minAngle;
  @NonNull public final Angle maxAngle;
  @NonNull public final Angle startAngle;

  @NonNull public final Gains gains;
  @NonNull public final AngularPositionConstraints constraints;

  @NonNull public final LinkLengths linkLengths;
  @NonNull public final LinkBounds linkBounds;

  @NonNull public final LinkConstants linkConstants;

  @NonNull public final Double pinLength;
  @NonNull public final Translation3d linkageOffset;

  @NonNull public final Boolean enableFoc;

  public final Rotation2d positionOffsetStep;
  public final Voltage voltageOffsetStep;

  public record LinkLengths(double AB, double BC, double CD, double DA) {}

  public record LinkBounds(double MIN, double PHASE_1, double PHASE_2, double MAX) {}

  public record LinkConstants(double RADIUS_1, double RADIUS_2, double CENTER_OFFSET) {}

  public record LinkageState(Pose3d pose, Rotation2d rotation) {}
}
