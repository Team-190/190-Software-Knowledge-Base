package first.robot.subsystems.v3_Poot.climber;

import static org.wpilib.units.Units.*;

import com.ctre.phoenix6.signals.InvertedValue;
import com.ctre.phoenix6.signals.NeutralModeValue;
import edu.wpi.team190.gompeilib.subsystems.generic.roller.GenericRollerConstants;
import first.robot.util.PhoenixUtil;
import org.wpilib.math.system.DCMotor;
import org.wpilib.math.util.Units;

public class V3_PootClimberConstants {
  /** The roller that grabs the cage: a GompeiLib GenericRoller on CAN 51. */
  public static final GenericRollerConstants ROLLER_CONSTANTS =
      GenericRollerConstants.builder()
          .withLeaderCANID(51)
          .withLeaderInvertedValue(InvertedValue.CounterClockwise_Positive)
          .withCurrentLimits(
              edu.wpi.team190.gompeilib.core.utility.control.CurrentLimits.fromDoubles()
                  .withSupplyCurrentLimit(40.0)
                  .withStatorCurrentLimit(80.0)
                  .build())
          .withRollerGearbox(DCMotor.getKrakenX60Foc(1))
          .withRollerMotorGearRatio(16.0)
          .withMomentOfInertia(KilogramSquareMeters.of(0.004))
          .withNeutralMode(NeutralModeValue.Coast)
          .withCanBus(PhoenixUtil.DEFAULT_CAN_BUS)
          .withEnableFOC(true)
          .withVoltageOffsetStep(Volts.of(0.5))
          .build();

  public static final int DEPLOYMENT_CAN_ID;


  public static final MotorParameters MOTOR_PARAMETERS;

  public static final double CLIMBER_CLIMBED_RADIANS;

  static {
    DEPLOYMENT_CAN_ID = 50;

    MOTOR_PARAMETERS =
        new MotorParameters(DCMotor.getKrakenX60Foc(1), 16.0, 0.81, Units.inchesToMeters(1.78));

    CLIMBER_CLIMBED_RADIANS = -400;
  }

  public static record MotorParameters(
      DCMotor MOTOR_CONFIG, double GEAR_RATIO, double GEARBOX_EFFICIENCY, double SPOOL_DIAMETER) {}

  public static final double CLIMBER_CLIMBED_ZERO_RADIANS = 41;
  public static final double CLIMBER_CLIMBED_DEPLOYED_RADIANS = -10;
  public static final ClimberTimingConfig CLIMBER_TIMING_CONFIG =
      new ClimberTimingConfig(1.1, 0.25, 0.5);
  public static final CurrentLimits CURRENT_LIMITS = new CurrentLimits(40.0, 80.0);

  public static record CurrentLimits(double SUPPLY_CURRENT_LIMIT, double STATOR_CURRENT_LIMIT) {}

  public static record ClimberTimingConfig(
      double WAIT_AFTER_RELEASE_SECONDS,
      double REDUNDANCY_DELAY_SECONDS,
      double REDUNDANCY_TRUSTING_TIMEOUT_SECONDS) {}
}
