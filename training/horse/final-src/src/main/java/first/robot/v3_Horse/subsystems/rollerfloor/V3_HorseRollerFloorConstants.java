package first.robot.v3_Horse.subsystems.rollerfloor;

import static org.wpilib.units.Units.Amps;
import static org.wpilib.units.Units.Volts;

import com.ctre.phoenix6.CANBus;
import com.ctre.phoenix6.signals.InvertedValue;
import com.ctre.phoenix6.signals.NeutralModeValue;
import edu.wpi.team190.gompeilib.core.utility.control.CurrentLimits;
import edu.wpi.team190.gompeilib.subsystems.generic.roller.GenericRollerConstants;
import org.wpilib.hardware.bus.CANPort;
import org.wpilib.math.system.DCMotor;
import org.wpilib.units.Units;
import org.wpilib.units.measure.Voltage;

public class V3_HorseRollerFloorConstants {
  public static final GenericRollerConstants ROLLER_FLOOR_CONSTANTS;

  public static final Voltage ROLLER_FLOOR_RUN_VOLTAGE;
  public static final Voltage ROLLER_FLOOR_OVERRIDE_VOLTAGE;
  public static final Voltage ROLLER_FLOOR_SLOW_VOLTAGE;

  static {
    ROLLER_FLOOR_RUN_VOLTAGE = Volts.of(12); // TODO: Update to actual value
    ROLLER_FLOOR_OVERRIDE_VOLTAGE = Volts.of(12); // TODO: Update to actual value
    ROLLER_FLOOR_SLOW_VOLTAGE = Volts.of(6);
    ROLLER_FLOOR_CONSTANTS =
        GenericRollerConstants.builder()
            // #student 17-rollerfloor-hardware The leader motor's CAN ID (check the wiring diagram: 31).
            .withLeaderCANID(31)
            // #else
            // .withLeaderCANID(0)
            // #endstudent
            .withCurrentLimits(
                CurrentLimits.builder()
                    .withSupplyCurrentLimit(Amps.of(40.0))
                    .withStatorCurrentLimit(Amps.of(40.0))
                    .build())
            .withNeutralMode(NeutralModeValue.Coast)
            .withRollerGearbox(DCMotor.getKrakenX60Foc(2))
            // #student 17-rollerfloor-hardware Gear ratio: an 84-tooth gear driven by a 16-tooth gear.
            .withRollerMotorGearRatio(84.0 / 16)
            // #else
            // .withRollerMotorGearRatio(1.0)
            // #endstudent
            .withLeaderInvertedValue(InvertedValue.Clockwise_Positive)
            .withMomentOfInertia(Units.KilogramSquareMeters.of(0.0001))
            .withVoltageOffsetStep(Volts.of(1))
            .withCanBus(new CANBus(CANPort.CAN_S3))
            .withEnableFOC(false)
            // #student 17-rollerfloor-hardware The second motor follows the leader (CAN ID 32).
            .withAlignedFollowerCANID(32)
            // #else
            // .withAlignedFollowerCANID(0)
            // #endstudent
            .build();
  }

  public enum RollerFloorState {
    RUN,
    OVERRIDE,
    STOP
  }
}
