package first.robot.subsystems.v3_Poot.superstructure.intake;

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
import first.robot.util.PhoenixUtil;
import lombok.Getter;
import lombok.RequiredArgsConstructor;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.math.system.DCMotor;

/**
 * Poot's floor intake: a pivot (GompeiLib {@code Arm}) swinging between 40 and 172.6 degrees, two
 * roller motors (GompeiLib {@code GenericRoller}), and two CANrange sensors that see coral.
 */
public class V3_PootIntakeConstants {
  private static final boolean SIM = Constants.getMode() == Mode.SIM;

  public static final int LEFT_SENSOR_CAN_ID = 44;
  public static final int RIGHT_SENSOR_CAN_ID = 43;

  public static final Gains PIVOT_GAINS =
      SIM
          ? Gains.builder()
              .withPrefix("Intake/Pivot")
              .withKP(100.0)
              .withKD(0.1)
              .withKA(0.011537)
              .withKG(0.15326)
              .build()
          : Gains.builder()
              .withPrefix("Intake/Pivot")
              .withKP(175.0)
              .withKD(5.0)
              .withKS(0.38466)
              .withKG(0.083386)
              .build();

  public static final AngularPositionConstraints PIVOT_CONSTRAINTS =
      AngularPositionConstraints.builder()
          .withPrefix("Intake/Pivot")
          .withMaxAcceleration(RadiansPerSecondPerSecond.of(SIM ? 100.0 : 160.0))
          .withMaxVelocity(RadiansPerSecond.of(SIM ? 75.0 : 80.0))
          .withGoalTolerance(Degrees.of(1.5))
          .build();

  public static final ArmConstants PIVOT_CONSTANTS =
      ArmConstants.builder()
          .withArmCANID(40)
          .withCanBus(PhoenixUtil.DEFAULT_CAN_BUS)
          .withArmParameters(
              ArmParameters.builder()
                  .withMotorConfig(DCMotor.getKrakenX60Foc(1))
                  // #student poot-intake-pivot Pivot travel (40 to 172.6 degrees) and its gear ratio (the product of four stages).
                  .withMinAngle(Rotation2d.fromDegrees(40.0))
                  .withMaxAngle(Rotation2d.fromDegrees(124.6 + 48))
                  .withContinuousOutput(false)
                  .withNumMotors(1)
                  .withGearRatio((60.0 / 12.0) * (52.0 / 28.0) * (64.0 / 18.0) * (20.0 / 9.0))
                  // #else
                  // .withMinAngle(Rotation2d.fromDegrees(0.0))
                  // .withMaxAngle(Rotation2d.fromDegrees(180.0))
                  // .withContinuousOutput(false)
                  // .withNumMotors(1)
                  // .withGearRatio(1.0)
                  // #endstudent
                  .withLengthMeters(1.0)
                  .withMomentOfInertia(0.0042)
                  .build())
          .withSlot0Gains(PIVOT_GAINS)
          .withConstraints(PIVOT_CONSTRAINTS)
          .withCurrentLimits(CurrentLimits.fromDoubles().withSupplyCurrentLimit(40.0).withStatorCurrentLimit(40.0).build())
          .withEnableFOC(true)
          .withInvertedValue(InvertedValue.CounterClockwise_Positive)
          .withVoltageOffsetStep(Volts.of(0.25))
          .withPositionOffsetStep(Rotation2d.fromDegrees(1.0))
          .build();

  public static final GenericRollerConstants OUTER_ROLLER_CONSTANTS = roller(41, SIM ? 40.0 : 80.0);
  public static final GenericRollerConstants INNER_ROLLER_CONSTANTS = roller(42, SIM ? 40.0 : 80.0);

  private static GenericRollerConstants roller(int canId, double statorLimit) {
    return GenericRollerConstants.builder()
        .withLeaderCANID(canId)
        .withLeaderInvertedValue(InvertedValue.Clockwise_Positive)
        .withCurrentLimits(
            CurrentLimits.fromDoubles()
                .withSupplyCurrentLimit(40.0)
                .withStatorCurrentLimit(statorLimit)
                .build())
        .withRollerGearbox(DCMotor.getKrakenX60Foc(1))
        .withRollerMotorGearRatio(1.0)
        .withMomentOfInertia(KilogramSquareMeters.of(0.04))
        .withNeutralMode(NeutralModeValue.Brake)
        .withCanBus(PhoenixUtil.DEFAULT_CAN_BUS)
        .withEnableFOC(true)
        .withVoltageOffsetStep(Volts.of(0.5))
        .build();
  }

  @RequiredArgsConstructor
  public enum IntakePivotState {
    STOW(Rotation2d.fromDegrees(-82 + 123.6 + 48)),
    INTAKE_CORAL(Rotation2d.fromDegrees(123.6 + 48)),
    HANDOFF(Rotation2d.fromDegrees(48)),
    L1(Rotation2d.fromDegrees(-82 + 123.6 + 48)),
    INTAKE_ALGAE(Rotation2d.fromDegrees(25.0 + 48)),
    ARM_CLEAR(Rotation2d.fromDegrees(35 + 48));

    @Getter private final Rotation2d angle;
  }

  // Will add more states later
  public static enum IntakeRollerState {
    STOP(0.0, 0.0),
    CENTERING(-12.0, -12.0),
    CORAL_INTAKE(-12.0, -12.0),
    ALGAE_INTAKE(12.0, 12.0),
    SCORE_CORAL(0.0, 6.0),
    OUTTAKE(0.0, 12.0);

    @Getter private final double innerVoltage;
    @Getter private final double outerVoltage;

    IntakeRollerState(double innerVoltage, double outerVoltage) {
      this.innerVoltage = innerVoltage;
      this.outerVoltage = outerVoltage;
    }
  }
}
