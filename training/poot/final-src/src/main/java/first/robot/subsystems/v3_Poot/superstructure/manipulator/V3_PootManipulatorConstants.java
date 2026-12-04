package first.robot.subsystems.v3_Poot.superstructure.manipulator;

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
import first.robot.RobotState;
import first.robot.RobotState.ScoreSide;
import first.robot.util.PhoenixUtil;
import lombok.RequiredArgsConstructor;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.math.system.DCMotor;

/**
 * Poot's manipulator: an arm (GompeiLib {@code Arm}) that spins all the way around (continuous,
 * wrapping at +/-180 degrees), a roller, and a CANrange that sees coral or algae. Slot 0 holds the
 * empty-arm gains, slot 1 the gains with coral, slot 2 with algae.
 */
public final class V3_PootManipulatorConstants {
  private static final boolean SIM = Constants.getMode() == Mode.SIM;

  public static final int CAN_RANGE_ID = 32;

  public static final Gains EMPTY_GAINS =
      Gains.builder()
          .withPrefix("Manipulator/Arm/Empty")
          .withKP(100.0)
          .withKS(SIM ? 0.24274 : 0.12926)
          .withKG(SIM ? 0.66177 : 0.024193)
          .build();

  public static final Gains CORAL_GAINS =
      SIM
          ? Gains.builder()
              .withPrefix("Manipulator/Arm/Coral")
              .withKP(125.0)
              .withKS(0.24274)
              .withKG(0.66177)
              .build()
          : Gains.builder().withPrefix("Manipulator/Arm/Coral").build();

  public static final Gains ALGAE_GAINS =
      SIM
          ? Gains.builder()
              .withPrefix("Manipulator/Arm/Algae")
              .withKP(125.0)
              .withKS(0.65347)
              .withKG(2.0762)
              .build()
          : Gains.builder().withPrefix("Manipulator/Arm/Algae").build();

  public static final AngularPositionConstraints CONSTRAINTS =
      AngularPositionConstraints.builder()
          .withPrefix("Manipulator/Arm")
          // The real arm runs CTRE Motion Magic in rotations; the team's sim used radians.
          .withMaxAcceleration(
              SIM ? RadiansPerSecondPerSecond.of(100.0) : RotationsPerSecondPerSecond.of(8.0))
          .withMaxVelocity(SIM ? RadiansPerSecond.of(50.0) : RotationsPerSecond.of(5.0))
          .withGoalTolerance(Degrees.of(3.0))
          .build();

  public static final ArmConstants ARM_CONSTANTS =
      ArmConstants.builder()
          .withArmCANID(30)
          .withCanBus(PhoenixUtil.DEFAULT_CAN_BUS)
          .withArmParameters(
              ArmParameters.builder()
                  .withMotorConfig(DCMotor.getKrakenX60Foc(1))
                  // #student poot-manipulator-continuous This arm spins all the way around: what range does it cover, and is it continuous?
                  .withMinAngle(Rotation2d.fromDegrees(-180.0))
                  .withMaxAngle(Rotation2d.fromDegrees(180.0))
                  .withContinuousOutput(true)
                  // #else
                  // .withMinAngle(Rotation2d.fromDegrees(0.0))
                  // .withMaxAngle(Rotation2d.fromDegrees(180.0))
                  // .withContinuousOutput(false)
                  // #endstudent
                  .withNumMotors(1)
                  .withGearRatio((60.0 / 12.0) * (40.0 / 18.0) * (80.0 / 16.0))
                  .withLengthMeters(0.695)
                  .withMomentOfInertia(0.4389150229)
                  .build())
          .withSlot0Gains(EMPTY_GAINS)
          .withSlot1Gains(CORAL_GAINS)
          .withSlot2Gains(ALGAE_GAINS)
          .withConstraints(CONSTRAINTS)
          .withCurrentLimits(
              CurrentLimits.fromDoubles().withSupplyCurrentLimit(40.0).withStatorCurrentLimit(40.0).build())
          .withEnableFOC(true)
          .withInvertedValue(InvertedValue.Clockwise_Positive)
          .withVoltageOffsetStep(Volts.of(0.25))
          .withPositionOffsetStep(Rotation2d.fromDegrees(1.0))
          .build();

  public static final GenericRollerConstants ROLLER_CONSTANTS =
      GenericRollerConstants.builder()
          .withLeaderCANID(31)
          .withLeaderInvertedValue(InvertedValue.CounterClockwise_Positive)
          .withCurrentLimits(
              CurrentLimits.fromDoubles()
                  .withSupplyCurrentLimit(SIM ? 40.0 : 20.0)
                  .withStatorCurrentLimit(SIM ? 40.0 : 20.0)
                  .build())
          .withRollerGearbox(DCMotor.getKrakenX60Foc(1))
          .withRollerMotorGearRatio(3.0)
          .withMomentOfInertia(KilogramSquareMeters.of(0.4389150229))
          .withNeutralMode(NeutralModeValue.Brake)
          .withCanBus(PhoenixUtil.DEFAULT_CAN_BUS)
          .withEnableFOC(true)
          .withVoltageOffsetStep(Volts.of(0.5))
          .build();

  @RequiredArgsConstructor
  public static enum ManipulatorArmState {
    PRE_SCORE(Rotation2d.fromDegrees(25.0).unaryMinus()),
    SCORE(Rotation2d.fromDegrees(90.0)), // Placeholder value. Make sure to test
    SCORE_L4(Rotation2d.PI),
    PROCESSOR(Rotation2d.fromDegrees(90)),
    ALGAE_INTAKE_FLOOR(Rotation2d.fromDegrees(113.378906)),
    CORAL_INTAKE_FLOOR(Rotation2d.fromDegrees(-99)),
    REEF_INTAKE(Rotation2d.fromDegrees(90)),
    INTAKE_OUT_LINE(Rotation2d.fromDegrees(61)),
    FLOOR_INTAKE(Rotation2d.fromDegrees(73.5)),
    STOW_LINE(Rotation2d.fromDegrees(75)), // What is STOW_LINE?
    STOW_DOWN(Rotation2d.fromDegrees(88)),
    TRANSITION(Rotation2d.fromDegrees(25.0)), // Placeholder value. Make sure to test
    VERTICAL_UP(Rotation2d.fromDegrees(0)),
    HANDOFF(Rotation2d.PI),
    FLIPPED_SCORE(Rotation2d.fromDegrees(-270)),
    WINDMILL_ANGLE(Rotation2d.fromDegrees(-90)),
    SAFE_ANGLE(Rotation2d.fromDegrees(150)),
    FLIP_ANGLE(Rotation2d.fromDegrees(135)),
    ALGAE_SCORE(Rotation2d.fromDegrees(25)),
    INVERSE_FLIP_ANGLE(Rotation2d.fromDegrees(135).unaryMinus()),
    EMERGENCY_EJECT_ANGLE(
        Rotation2d.fromDegrees(90)); // Idk if tested. Looks fine but double check.

    private final Rotation2d angle;

    public Rotation2d setRotationDirection(boolean direction) {
      if (direction == true) {
        return angle;
      } else {
        return angle.minus(Rotation2d.PI).minus(Rotation2d.PI);
      }
    }

    public Rotation2d getAngle(RobotState.ScoreSide scoreSide) {
      if (scoreSide.equals(ScoreSide.RIGHT)) {
        return angle;
      } else if (scoreSide.equals(ScoreSide.LEFT)) {
        return angle.unaryMinus();
      } else {
        return angle;
      }
    }
  }

  // Will add more states later
  @RequiredArgsConstructor
  public static enum ManipulatorRollerState {
    STOP(0.0),
    CORAL_INTAKE(-12.0),
    ALGAE_INTAKE(-12.0),
    L4_SCORE(4.6 * 1.56),
    SCORE_CORAL(4.8 * 1.56),
    SCORE_ALGAE(12),
    REMOVE_ALGAE(-12),
    L1_SCORE(3.5 * 1.56),
    ALGAE_HOLD(-12);

    private final double voltage;

    /*
     * ManipulatorRollerState(double voltage) {
     * this.voltage = voltage;
     * }
     */

    public double getVoltage() {
      return voltage;
    }
  }
}
