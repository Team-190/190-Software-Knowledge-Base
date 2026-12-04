package first.robot.subsystems.shared.funnel;

import static org.wpilib.units.Units.*;

import com.ctre.phoenix6.signals.InvertedValue;
import com.ctre.phoenix6.signals.NeutralModeValue;
import edu.wpi.team190.gompeilib.core.utility.control.CurrentLimits;
import edu.wpi.team190.gompeilib.core.utility.control.Gains;
import edu.wpi.team190.gompeilib.core.utility.control.constraints.AngularPositionConstraints;
import edu.wpi.team190.gompeilib.subsystems.arm.ArmConstants;
import edu.wpi.team190.gompeilib.subsystems.arm.ArmConstants.ArmParameters;
import edu.wpi.team190.gompeilib.subsystems.generic.roller.GenericRollerConstants;
import first.robot.Constants;
import first.robot.Constants.Mode;
import first.robot.subsystems.shared.drive.DriveConstants;
import first.robot.util.PhoenixUtil;
import lombok.RequiredArgsConstructor;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.math.system.DCMotor;

/**
 * The funnel coral drops through into the manipulator: the "clap daddy" (two walls on a GompeiLib
 * {@code Arm}, 0 to 95 degrees) that closes to center the coral, a {@code GenericRoller}, a beam
 * break that sees coral, and a CANcoder that tells the clap daddy where it is at power-on.
 */
public class FunnelConstants {
  private static final boolean SIM = Constants.getMode() == Mode.SIM;

  public static final int CORAL_SENSOR_ID = 0;
  public static final int CLAP_DADDY_CANCODER_ID = 40;
  public static final double CLAP_DADDY_CANCODER_GEAR_RATIO = 1.5;
  public static final Rotation2d CANCODER_ABSOLUTE_OFFSET = Rotation2d.fromDegrees(90);

  public static final Gains CLAP_DADDY_GAINS =
      SIM
          ? Gains.builder().withPrefix("Funnel/Clap Daddy").withKP(40.0).build()
          : Gains.builder().withPrefix("Funnel/Clap Daddy").withKP(125.0).withKD(5.0).withKS(0.224).build();

  public static final AngularPositionConstraints CLAP_DADDY_CONSTRAINTS =
      AngularPositionConstraints.builder()
          .withPrefix("Funnel/Clap Daddy")
          // The real clap daddy runs CTRE Motion Magic in rotations; the team's sim used radians.
          .withMaxAcceleration(
              SIM ? RadiansPerSecondPerSecond.of(100.0) : RotationsPerSecondPerSecond.of(200.0))
          .withMaxVelocity(SIM ? RadiansPerSecond.of(100.0) : RotationsPerSecond.of(200.0))
          .withGoalTolerance(Radians.of(0.05))
          .build();

  public static final ArmConstants CLAP_DADDY_CONSTANTS =
      ArmConstants.builder()
          .withArmCANID(41)
          .withCanBus(DriveConstants.DRIVE_CONFIG.canBus())
          .withArmParameters(
              ArmParameters.builder()
                  .withMotorConfig(DCMotor.getKrakenX60(1))
                  .withMinAngle(Rotation2d.fromDegrees(0.0))
                  .withMaxAngle(Rotation2d.fromDegrees(95.0))
                  .withContinuousOutput(false)
                  .withNumMotors(1)
                  .withGearRatio(34.0)
                  .withLengthMeters(1.0)
                  .withMomentOfInertia(0.0042)
                  .build())
          .withSlot0Gains(CLAP_DADDY_GAINS)
          .withConstraints(CLAP_DADDY_CONSTRAINTS)
          .withCurrentLimits(
              CurrentLimits.fromDoubles().withSupplyCurrentLimit(20.0).withStatorCurrentLimit(40.0).build())
          .withEnableFOC(true)
          .withInvertedValue(InvertedValue.CounterClockwise_Positive)
          .withVoltageOffsetStep(Volts.of(0.25))
          .withPositionOffsetStep(Rotation2d.fromDegrees(1.0))
          .build();

  public static final GenericRollerConstants ROLLER_CONSTANTS =
      GenericRollerConstants.builder()
          .withLeaderCANID(40)
          .withLeaderInvertedValue(InvertedValue.Clockwise_Positive)
          .withCurrentLimits(
              CurrentLimits.fromDoubles().withSupplyCurrentLimit(20.0).withStatorCurrentLimit(40.0).build())
          .withRollerGearbox(DCMotor.getKrakenX60(1))
          .withRollerMotorGearRatio(5.33333333)
          .withMomentOfInertia(KilogramSquareMeters.of(0.0042))
          .withNeutralMode(NeutralModeValue.Brake)
          .withCanBus(PhoenixUtil.DEFAULT_CAN_BUS)
          .withEnableFOC(true)
          .withVoltageOffsetStep(Volts.of(0.5))
          .build();

  @RequiredArgsConstructor
  public enum FunnelState {
    OPENED(Rotation2d.fromDegrees(60.0)),
    CLOSED(Rotation2d.fromDegrees(93.0)),
    CLIMB(Rotation2d.fromDegrees(0.0));

    private final Rotation2d angle;

    public Rotation2d getAngle() {
      return angle;
    }
  }

  @RequiredArgsConstructor
  public enum FunnelRollerState {
    STOP(0.0),
    INTAKE(12.0),
    OUTTAKE(-12.0);

    private final double voltage;

    public double getVoltage() {
      return voltage;
    }
  }
}
