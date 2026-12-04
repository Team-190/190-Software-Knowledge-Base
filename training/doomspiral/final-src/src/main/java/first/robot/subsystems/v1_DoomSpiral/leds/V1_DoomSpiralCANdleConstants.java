package first.robot.subsystems.v1_DoomSpiral.leds;

import org.wpilib.hardware.bus.CANPort;
import com.ctre.phoenix6.CANBus;

public class V1_DoomSpiralCANdleConstants {

  public static final int CAN_ID = 51;
  public static final CANBus CAN_LOOP = new CANBus(CANPort.CAN_S0) /* was CANBus.roboRIO(); SystemCore has CAN_S0-S4 */;
  public static final int LED_COUNT = 96;

  public static final double LOW_BATTERY_VOLTAGE = 11.5;
  public static final int MIN_LOOP_CYCLE_COUNT = 20;
}
