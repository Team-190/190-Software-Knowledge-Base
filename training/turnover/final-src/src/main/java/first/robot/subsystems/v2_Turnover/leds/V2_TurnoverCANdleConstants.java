package first.robot.subsystems.v2_Turnover.leds;

import org.wpilib.hardware.bus.CANPort;
import com.ctre.phoenix6.CANBus;

public class V2_TurnoverCANdleConstants {

  public static final int CAN_ID = 60;
  public static final CANBus CAN_LOOP = new CANBus(CANPort.CAN_S0) /* was CANBus.roboRIO(); SystemCore has CAN_S0-S4 */;
  public static final int LED_COUNT = 74 - 17; // Not so happy accidents

  public static final double LOW_BATTERY_VOLTAGE = 11.5;
  public static final int MIN_LOOP_CYCLE_COUNT = 20;
}
