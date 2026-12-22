package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.wpilib.units.Units.RadiansPerSecond;

import first.robot.subsystems.v1_DoomSpiral.V1_DoomSpiralRobotState;
import first.robot.testing.Peek;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.math.interpolation.InterpolatingTreeMap;
import org.wpilib.units.measure.AngularVelocity;
import org.wpilib.units.measure.Distance;

@Tag("robotstate-table-lookups")
@DisplayName("RobotState: looking up the shots")
class RobotStateTableLookupsTest extends DoomSpiralRobotStateTest {
  @ParameterizedTest(name = "at ({0}, {1})")
  @CsvSource({"2, 4", "3.2, 2.5", "6, 6", "9, 1"})
  @DisplayName("Every loop: hood angle and flywheel speed for scoring (by hub distance) and feeding (by feed distance)")
  void lookups(double x, double y) {
    bench.at(DoomRobotStateBench.pose(x, y, 0));
    InterpolatingTreeMap<Distance, Rotation2d> shootAngle = Peek.staticField(V1_DoomSpiralRobotState.class, "shootAngleTree");
    InterpolatingTreeMap<Distance, AngularVelocity> shootSpeed = Peek.staticField(V1_DoomSpiralRobotState.class, "shootSpeedTree");
    InterpolatingTreeMap<Distance, Rotation2d> feedAngle = Peek.staticField(V1_DoomSpiralRobotState.class, "feedAngleTree");
    InterpolatingTreeMap<Distance, AngularVelocity> feedSpeed = Peek.staticField(V1_DoomSpiralRobotState.class, "feedSpeedTree");
    Distance hub = V1_DoomSpiralRobotState.getDistanceToHub();
    Distance feed = V1_DoomSpiralRobotState.getDistanceToFeedTranslation();
    assertEquals(shootAngle.get(hub).getDegrees(), V1_DoomSpiralRobotState.getScoreAngle().getDegrees(), 1e-6, "scoreAngle: the shoot-angle table at the distance to the hub.");
    assertEquals(shootSpeed.get(hub).in(RadiansPerSecond), V1_DoomSpiralRobotState.getScoreVelocity(), 1e-6, "scoreVelocity: the shoot-speed table at the distance to the hub, in rad/s.");
    assertEquals(feedAngle.get(feed).getDegrees(), V1_DoomSpiralRobotState.getFeedAngle().getDegrees(), 1e-6, "feedAngle: the feed-angle table at the distance to the feed point.");
    assertEquals(feedSpeed.get(feed).in(RadiansPerSecond), V1_DoomSpiralRobotState.getFeedVelocity(), 1e-6, "feedVelocity: the feed-speed table at the distance to the feed point, in rad/s.");
  }
}
