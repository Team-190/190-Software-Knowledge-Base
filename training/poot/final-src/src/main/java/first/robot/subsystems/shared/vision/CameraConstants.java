package first.robot.subsystems.shared.vision;

import org.wpilib.math.util.Units;

public class CameraConstants {
  public static final double BLINK_TIME = 0.067;

  public static class ThriftyCamConstants {
    public static final double HORIZONTAL_FOV = Units.degreesToRadians(82.0);
    public static final double VERTICAL_FOV = Units.degreesToRadians(46.2);
    public static final double SINGLETAG_XY_STANDARD_DEVIATION_COEFFICIENT = 0.05;
    public static final double THETA_STANDARD_DEVIATION_COEFFICIENT = 0.1;
    public static final double MULTITAG_XY_STANDARD_DEVIATION_COEFFICIENT = 0.00015;
    public static final int WIDTH = 1600;
    public static final int HEIGHT = 1304;
  }
}
