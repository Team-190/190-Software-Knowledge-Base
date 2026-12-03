package first.robot.subsystems.v2_Redundancy.superstructure.intake;

import static org.wpilib.units.Units.*;

import com.ctre.phoenix6.signals.InvertedValue;
import com.ctre.phoenix6.signals.NeutralModeValue;
import edu.wpi.team190.gompeilib.core.utility.control.CurrentLimits;
import edu.wpi.team190.gompeilib.core.utility.control.Gains;
import edu.wpi.team190.gompeilib.core.utility.control.constraints.LinearConstraints;
import edu.wpi.team190.gompeilib.subsystems.extension.ExtensionConstants;
import edu.wpi.team190.gompeilib.subsystems.extension.ExtensionConstants.ExtensionParameters;
import edu.wpi.team190.gompeilib.subsystems.generic.roller.GenericRollerConstants;
import first.robot.Constants;
import first.robot.Constants.Mode;
import first.robot.util.PhoenixUtil;
import lombok.RequiredArgsConstructor;
import org.wpilib.math.system.DCMotor;
import org.wpilib.math.util.Units;

/**
 * Redundancy's floor intake: a slide that pushes the rollers out past the bumper (GompeiLib {@code
 * Extension}, lying flat so no gravity, 0 to 0.35 m) and a {@code GenericRoller}.
 */
public class V2_RedundancyIntakeConstants {
  private static final boolean SIM = Constants.getMode() == Mode.SIM;

  public static final Gains EXTENSION_GAINS =
      SIM
          ? Gains.builder().withPrefix("Intake/Extension").withKP(40.0).build()
          : Gains.builder().withPrefix("Intake/Extension").withKP(100.0).withKS(0.5).build();

  public static final LinearConstraints EXTENSION_CONSTRAINTS =
      LinearConstraints.builder()
          .withPrefix("Intake/Extension")
          .withMaxAcceleration(MetersPerSecondPerSecond.of(SIM ? 100.0 : 500.0))
          .withMaxVelocity(MetersPerSecond.of(SIM ? 100.0 : 500.0))
          .withGoalTolerance(Meters.of(SIM ? 0.0 : 0.01))
          .build();

  public static final ExtensionConstants EXTENSION_CONSTANTS =
      ExtensionConstants.builder()
          .withLeaderCANID(60)
          .withLeaderInvertedValue(InvertedValue.Clockwise_Positive)
          .withCanBus(PhoenixUtil.DEFAULT_CAN_BUS)
          // 3:1 to a pulley that moves the slide 0.0798 m per turn: 0.0798 / 2 pi = 0.0127 m.
          // #student red-intake-slide The slide: 3:1 to a pulley that moves it 0.0798 m per turn. GompeiLib wants a gear ratio and a drum radius.
          .withExtensionGearRatio(3.0)
          .withDrumRadius(0.0266 * 3 / (2 * Math.PI))
          // #else
          // .withExtensionGearRatio(1.0)
          // .withDrumRadius(0.01)
          // #endstudent
          .withExtensionSupplyCurrentLimit(40.0)
          .withExtensionStatorCurrentLimit(40.0)
          .withExtensionParameters(
              ExtensionParameters.builder()
                  .withEXTENSION_MOTOR_CONFIG(DCMotor.getKrakenX60(1))
                  .withCARRIAGE_MASS_KG(0.0042)
                  .withMIN_LENGTH(Meters.of(IntakeExtensionState.STOW.getDistance()))
                  .withMAX_LENGTH(Meters.of(IntakeExtensionState.INTAKE.getDistance()))
                  .withNUM_MOTORS(1)
                  .build())
          .withSlot0Gains(EXTENSION_GAINS)
          .withConstraints(EXTENSION_CONSTRAINTS)
          .withVerticalGravity(false)
          .withVoltageOffsetStep(Volts.of(0.25))
          .withHeightOffsetStep(Inches.of(0.25))
          .build();

  public static final GenericRollerConstants ROLLER_CONSTANTS =
      GenericRollerConstants.builder()
          .withLeaderCANID(61)
          .withLeaderInvertedValue(InvertedValue.Clockwise_Positive)
          .withCurrentLimits(
              CurrentLimits.fromDoubles().withSupplyCurrentLimit(40.0).withStatorCurrentLimit(40.0).build())
          .withRollerGearbox(DCMotor.getKrakenX60(1))
          .withRollerMotorGearRatio(2.5)
          .withMomentOfInertia(KilogramSquareMeters.of(0.0042))
          .withNeutralMode(NeutralModeValue.Coast)
          .withCanBus(PhoenixUtil.DEFAULT_CAN_BUS)
          .withEnableFOC(true)
          .withVoltageOffsetStep(Volts.of(0.5))
          .build();

  @RequiredArgsConstructor
  public enum IntakeExtensionState {
    STOW(0),
    INTAKE(0.3496120605),
    L1_EXT(0.0689 - Units.inchesToMeters(.5));

    private final double distanceMeters;

    public double getDistance() {
      return distanceMeters;
    }
  }

  @RequiredArgsConstructor
  public enum IntakeRollerState {
    STOP(0.0),
    INTAKE(6.0),
    RETRACT(-2.0),
    OUTTAKE(-6.0);

    private final double voltage;

    public double getVoltage() {
      return voltage;
    }
  }
}
