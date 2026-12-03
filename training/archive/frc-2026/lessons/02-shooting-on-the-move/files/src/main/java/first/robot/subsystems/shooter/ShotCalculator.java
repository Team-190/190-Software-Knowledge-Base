package first.robot.subsystems.shooter;

import org.wpilib.math.geometry.Pose2d;
import org.wpilib.math.geometry.Translation2d;
import org.wpilib.math.interpolation.InterpolatingDoubleTreeMap;
import org.wpilib.math.kinematics.ChassisVelocities;

/** Works out how to make a shot from where the robot is, even while it's moving. */
public final class ShotCalculator {
  private ShotCalculator() {}

  // #region tables
  // Measured on Turnover by shooting from marked distances (2k26 V2_TurnoverRobotState).
  // Keys are meters from the hub; between keys the map interpolates in a straight line.
  private static final InterpolatingDoubleTreeMap HOOD_DEGREES = new InterpolatingDoubleTreeMap();
  private static final InterpolatingDoubleTreeMap FLYWHEEL_RPS = new InterpolatingDoubleTreeMap();
  private static final InterpolatingDoubleTreeMap TIME_OF_FLIGHT_SECONDS = new InterpolatingDoubleTreeMap();

  static {
    double[][] shots = {
      // meters, hood rotations, flywheel rotations/s
      {1.216, 0.00, 23.0},
      {1.517, 0.01, 23.0},
      {2.012, 0.02, 23.5},
      {2.522, 0.03, 24.5},
      {2.985, 0.04, 26.0},
      {3.583, 0.05, 28.0},
      {4.035, 0.06, 29.5},
      {4.498, 0.07, 31.0},
      {5.016, 0.07, 33.5},
      {5.337, 0.07, 35.0},
    };
    for (double[] s : shots) {
      HOOD_DEGREES.put(s[0], s[1] * 360.0);
      FLYWHEEL_RPS.put(s[0], s[2]);
    }
    TIME_OF_FLIGHT_SECONDS.put(0.0, 0.0);
    TIME_OF_FLIGHT_SECONDS.put(1.240, 1.021);
    TIME_OF_FLIGHT_SECONDS.put(2.006, 1.040);
    TIME_OF_FLIGHT_SECONDS.put(3.015, 1.060);
    TIME_OF_FLIGHT_SECONDS.put(4.004, 1.072);
    TIME_OF_FLIGHT_SECONDS.put(4.952, 1.110);
    TIME_OF_FLIGHT_SECONDS.put(5.201, 1.181);
  }
  // #endregion

  /** Everything the shooter and turret need for one shot. */
  public record ShotParameters(
      double distanceMeters,
      Translation2d aimPoint,
      double hoodRadians,
      double flywheelRadiansPerSecond,
      double timeOfFlightSeconds) {}

  private static final int MAX_ITERATIONS = 20;
  private static final double CONVERGED_METERS = 0.005;

  // #region calculate
  /**
   * The fuel keeps the robot's velocity after it leaves the shooter. So instead of aiming at the
   * hub, aim at where the hub *appears to be* from a robot that's standing still: shifted backward
   * by (robot velocity × time of flight). Time of flight depends on distance, which depends on the
   * shift, so repeat until the answer stops changing.
   */
  public static ShotParameters calculate(Pose2d robotPose, ChassisVelocities robotRelativeVelocity, Translation2d target) {
    ChassisVelocities field = robotRelativeVelocity.toFieldRelative(robotPose.getRotation());
    Translation2d robot = robotPose.getTranslation();
    Translation2d aimPoint = target;
    double distance = target.getDistance(robot);
    double timeOfFlight = 0.0;

    for (int i = 0; i < MAX_ITERATIONS; i++) {
      timeOfFlight = TIME_OF_FLIGHT_SECONDS.get(distance);
      aimPoint = target.minus(new Translation2d(field.vx * timeOfFlight, field.vy * timeOfFlight));
      double newDistance = aimPoint.getDistance(robot);
      boolean converged = Math.abs(newDistance - distance) < CONVERGED_METERS;
      distance = newDistance;
      if (converged) break;
    }

    return new ShotParameters(
        distance,
        aimPoint,
        Math.toRadians(HOOD_DEGREES.get(distance)),
        FLYWHEEL_RPS.get(distance) * 2 * Math.PI,
        timeOfFlight);
  }
  // #endregion
}
