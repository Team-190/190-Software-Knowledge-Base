package first.robot.subsystems.v2_Redundancy.leds;

import first.robot.FieldConstants.Reef.ReefPose;
import first.robot.Robot;
import first.robot.RobotState;
import first.robot.RobotState.RobotMode;
import first.robot.subsystems.shared.leds.Leds;
import org.wpilib.system.RobotController;
import org.wpilib.system.Timer;
import org.wpilib.util.Color;

public class V2_RedundancyLEDs extends Leds {
  private static Leds instance;

  // Robot state tracking
  public int loopCycleCount = 0;
  public boolean autoFinished = false;
  public boolean lowBatteryAlert = false;

  private boolean lastEnabledAuto = false;
  private double lastEnabledTime = 0.0;
  private boolean estopped = false;

  private static final int LENGTH = 68;
  // Smart IO channels are shared with digital inputs; 0-2 are used by the funnel and climber
  private static final int PORT = 3;
  private static final int LEFT_LENGTH_START = 0;
  private static final int LEFT_LENGTH_END = 33;
  private static final int RIGHT_LENGTH_START = 34;
  private static final int RIGHT_LENGTH_END = 68;

  public V2_RedundancyLEDs() {
    super(LENGTH, PORT);
  }

  public static Leds getInstance() {
    if (instance == null) {
      instance = new V2_RedundancyLEDs();
    }
    return instance;
  }

  public synchronized void periodic() {
    lowBatteryAlert = RobotController.getBatteryVoltage() <= 11.5;
    // Update auto state
    if (RobotMode.disabled()) {
      autoFinished = false;
    } else {
      lastEnabledAuto = RobotMode.auto();
      lastEnabledTime = Timer.getTimestamp();
    }

    // Update estop state
    if (org.wpilib.driverstation.RobotState.isEStopped()) {
      estopped = true;
    }

    // Exit during initial cycles
    loopCycleCount += 1;
    if (loopCycleCount < Leds.MIN_LOOP_CYCLE_COUNT) {
      return;
    }

    // Stop loading notifier if running
    loadingNotifier.stop();

    setPattern();

    // Update LEDs
    leds.setData(buffer);
  }

  private void setPattern() {
    // Select LED mode
    solid(Color.BLACK); // Default to off%
    if (estopped) {
      solid(Color.RED);
    } else if (RobotMode.disabled()) {
      if (lastEnabledAuto && Timer.getTimestamp() - lastEnabledTime < AUTO_FADE_MAX_TIME) {
        // Auto fade
        solid(1.0 - ((Timer.getTimestamp() - lastEnabledTime) / AUTO_FADE_TIME), Color.GREEN);
      } else if (lowBatteryAlert) {
        // Low battery
        strobe(Color.ORANGE_RED, Color.BLACK, STROBE_FAST_DURATION);
      } else if (Robot.isJitting()) {
        breath(Color.BLACK, Color.YELLOW, Timer.getTimestamp());
      } else {
        breath(Color.BLACK, Color.GREEN, Timer.getTimestamp());
      }
    } else if (RobotMode.enabled()) {
      if (RobotState.isAutoAligning()) {
        rainbow(LENGTH, 0.25);
      } else if (RobotState.isHasAlgae()) {
        wave(Color.BLACK, Color.DARK_GREEN, RAINBOW_CYCLE_LENGTH, 1.0);
      } else {
        if (RobotState.getOIData().currentReefPost().equals(ReefPose.RIGHT)) {
          if (RobotState.isIntakingCoral()) {
            solid(Color.AQUA, LEFT_LENGTH_START, LEFT_LENGTH_END);
          } else {
            breath(
                Color.BLACK,
                Color.DARK_VIOLET,
                Timer.getTimestamp(),
                LEFT_LENGTH_START,
                LEFT_LENGTH_END);
          }
        } else if (RobotState.getOIData().currentReefPost().equals(ReefPose.LEFT)) {
          if (RobotState.isIntakingCoral()) {
            solid(Color.AQUA, RIGHT_LENGTH_START, RIGHT_LENGTH_END);
          } else {
            breath(
                Color.BLACK,
                Color.DARK_VIOLET,
                Timer.getTimestamp(),
                RIGHT_LENGTH_START,
                RIGHT_LENGTH_END);
          }
        }
      }
    }
  }
}
