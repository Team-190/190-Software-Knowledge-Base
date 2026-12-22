package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.wpilib.units.Units.Meters;

import first.robot.subsystems.v2_Turnover.V2_TurnoverConstants;
import first.robot.subsystems.v2_Turnover.V2_TurnoverRobotState;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.wpilib.math.geometry.Pose2d;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.math.geometry.Translation2d;

@Tag("robotstate-distance")
@DisplayName("RobotState: distance to the hub")
class RobotStateDistanceTest extends TurnoverRobotStateTest {
  /** The robot pose that puts the shooter {@code meters} from the hub, in direction {@code dirDeg}, with the robot facing {@code headingDeg}. */
  private static Pose2d shooterAt(double meters, double dirDeg, double headingDeg) {
    Translation2d shooter = RobotStateBench.hub().plus(new Translation2d(meters, Rotation2d.fromDegrees(dirDeg)));
    Rotation2d heading = Rotation2d.fromDegrees(headingDeg);
    Translation2d offset = V2_TurnoverConstants.ROBOT_TO_SHOOTER_TRANSFORM_2D.getTranslation().rotateBy(heading);
    return new Pose2d(shooter.minus(offset), heading);
  }

  @ParameterizedTest(name = "{0} alliance, shooter {1} m from the hub, robot facing {3}°")
  @CsvSource({"blue, 3, 180, 0", "blue, 2, 150, 90", "blue, 4.5, 200, -135", "red, 3, 0, 180", "red, 2.5, 30, 45"})
  @DisplayName("It's the distance from the shooter (not the robot's center) to the top of your hub")
  void distance(String alliance, double meters, double dirDeg, double headingDeg) {
    RobotStateBench.alliance(alliance);
    bench.at(shooterAt(meters, dirDeg, headingDeg));
    assertEquals(
        meters,
        V2_TurnoverRobotState.getDistanceToHub().in(Meters),
        0.01,
        "Measure from where the shooter is (the robot pose moved by the robot-to-shooter transform) to your alliance's hub.");
  }
}
