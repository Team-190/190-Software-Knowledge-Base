package first.robot.subsystems.v2_Redundancy.superstructure.manipulator;

import static org.wpilib.units.Units.*;

import com.ctre.phoenix6.signals.InvertedValue;
import edu.wpi.team190.gompeilib.core.utility.control.CurrentLimits;
import edu.wpi.team190.gompeilib.core.utility.control.Gains;
import edu.wpi.team190.gompeilib.core.utility.control.constraints.AngularPositionConstraints;
import edu.wpi.team190.gompeilib.subsystems.arm.ArmConstants;
import edu.wpi.team190.gompeilib.subsystems.arm.ArmConstants.ArmParameters;
import first.robot.Constants;
import first.robot.Constants.Mode;
import first.robot.util.PhoenixUtil;
import lombok.RequiredArgsConstructor;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.math.system.DCMotor;

/**
 * Redundancy's algae manipulator: an arm (GompeiLib {@code Arm}, -77 to 75 degrees, 90:1) with a
 * roller on the end. Slot 0 holds the gains for an empty arm, slot 1 for an arm holding algae.
 */
public class V2_RedundancyManipulatorConstants {
  private static final boolean SIM = Constants.getMode() == Mode.SIM;

  public static final int ROLLER_CAN_ID = 30;
  public static final double ROLLER_CURRENT_THRESHOLD = 60.0;

  public static final Gains WITHOUT_ALGAE_GAINS =
      Gains.builder()
          .withPrefix("Manipulator/ArmWithoutAlgae")
          .withKP(125.0)
          .withKS(0.24274)
          .withKG(0.66177)
          .build();

  public static final Gains WITH_ALGAE_GAINS =
      Gains.builder()
          .withPrefix("Manipulator/ArmWithAlgae")
          .withKP(125.0)
          .withKS(0.65347)
          .withKG(2.0762)
          .build();

  public static final AngularPositionConstraints CONSTRAINTS =
      AngularPositionConstraints.builder()
          .withPrefix("Manipulator/Arm")
          // The real arm runs CTRE Motion Magic in rotations; the team's sim used the same numbers
          // as radians.
          .withMaxAcceleration(
              SIM ? RadiansPerSecondPerSecond.of(2.0) : RotationsPerSecondPerSecond.of(2.0))
          .withMaxVelocity(SIM ? RadiansPerSecond.of(5.0) : RotationsPerSecond.of(5.0))
          .withGoalTolerance(Degrees.of(1.5))
          .build();

  public static final ArmConstants ARM_CONSTANTS =
      ArmConstants.builder()
          .withArmCANID(31)
          .withCanBus(PhoenixUtil.DEFAULT_CAN_BUS)
          .withArmParameters(
              ArmParameters.builder()
                  .withMotorConfig(DCMotor.getKrakenX60Foc(1))
                  .withMinAngle(Rotation2d.fromDegrees(-77.0))
                  .withMaxAngle(Rotation2d.fromDegrees(75.0))
                  .withContinuousOutput(false)
                  .withNumMotors(1)
                  .withGearRatio(90.0)
                  .withLengthMeters(0.5)
                  .withMomentOfInertia(0.004)
                  .build())
          .withSlot0Gains(WITHOUT_ALGAE_GAINS)
          .withSlot1Gains(WITH_ALGAE_GAINS)
          .withConstraints(CONSTRAINTS)
          .withCurrentLimits(
              CurrentLimits.fromDoubles().withSupplyCurrentLimit(40.0).withStatorCurrentLimit(40.0).build())
          .withEnableFOC(true)
          .withInvertedValue(InvertedValue.Clockwise_Positive)
          .withVoltageOffsetStep(Volts.of(0.25))
          .withPositionOffsetStep(Rotation2d.fromDegrees(1.0))
          .build();

  @RequiredArgsConstructor
  public static enum ManipulatorRollerState {
    STOP(0.0),
    CORAL_INTAKE(6.0),
    ALGAE_INTAKE(12.0),
    L4_SCORE(4.6 * 1.56),
    SCORE_CORAL(4.8 * 1.56),
    SCORE_ALGAE(-6),
    REMOVE_ALGAE(-12),
    L1_SCORE(3.5 * 1.56);

    private final double voltage;

    public double getVoltage() {
      return voltage;
    }
  }

  @RequiredArgsConstructor
  public static enum ManipulatorArmState {
    STOW_UP(Rotation2d.fromDegrees(75)),
    PROCESSOR(Rotation2d.fromDegrees(-61.279296875 + 20)),
    REEF_INTAKE(Rotation2d.fromDegrees(-61.279296875 + 15)),
    INTAKE_OUT_LINE(Rotation2d.fromDegrees(-61)),
    FLOOR_INTAKE(Rotation2d.fromDegrees(-68.5 - 5)),
    STOW_LINE(Rotation2d.fromDegrees(-75)),
    STOW_DOWN(Rotation2d.fromDegrees(-77));

    private final Rotation2d angle;

    public Rotation2d getAngle() {
      return angle;
    }
  }
}
