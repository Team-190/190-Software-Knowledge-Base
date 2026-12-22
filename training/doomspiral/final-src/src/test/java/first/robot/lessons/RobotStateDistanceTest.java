package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.wpilib.units.Units.Meters;

import first.robot.FieldConstants;
import first.robot.subsystems.v1_DoomSpiral.V1_DoomSpiralRobotState;
import first.robot.util.AllianceFlipUtil;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.wpilib.math.geometry.Pose2d;
import org.wpilib.math.geometry.Translation2d;

@Tag("robotstate-distance")
@DisplayName("RobotState: distances")
class RobotStateDistanceTest extends DoomSpiralRobotStateTest {
  @ParameterizedTest(name = "{0} at ({1}, {2})")
  @CsvSource({"blue, 2, 4", "blue, 6, 1.5", "red, 14, 4", "red, 10, 7"})
  @DisplayName("Every loop: how far to your hub, and how far to your feed point")
  void distances(String alliance, double x, double y) {
    DoomRobotStateBench.alliance(alliance);
    Pose2d at = DoomRobotStateBench.pose(x, y, 30);
    bench.at(at);
    Translation2d hub = DoomRobotStateBench.hub();
    Translation2d feed = AllianceFlipUtil.apply(FieldConstants.Outpost.BLUE_FEED_TRANSLATION);
    assertEquals(at.getTranslation().getDistance(hub), V1_DoomSpiralRobotState.getDistanceToHub().in(Meters), 1e-3,
        "On " + alliance + " at (" + x + ", " + y + "), distanceToHub should be the distance to the top of " + alliance + "'s hub.");
    assertEquals(at.getTranslation().getDistance(feed), V1_DoomSpiralRobotState.getDistanceToFeedTranslation().in(Meters), 1e-3,
        "And distanceToFeedTranslation, the distance to " + alliance + "'s feed point.");
    bench.at(DoomRobotStateBench.pose(x + 1, y, 30));
    assertEquals(at.getTranslation().plus(new Translation2d(1, 0)).getDistance(hub), V1_DoomSpiralRobotState.getDistanceToHub().in(Meters), 1e-3,
        "When the robot moves, the distance should update on the next loop: work it out in periodic().");
  }
}
