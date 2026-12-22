package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;

import first.robot.FieldConstants;
import first.robot.subsystems.v2_Turnover.V2_TurnoverRobotState;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.wpilib.math.geometry.Pose2d;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.math.geometry.Translation2d;

@Tag("robotstate-feed-target")
@DisplayName("RobotState: where to feed")
class RobotStateFeedTargetTest extends TurnoverRobotStateTest {
  @ParameterizedTest(name = "{0} alliance, robot on the {1} half: {2}")
  @CsvSource({
    "blue, upper, blue depot",
    "blue, lower, blue outpost",
    "red, upper, red outpost",
    "red, lower, red depot"
  })
  @DisplayName("It's the feed point on your side, on the half of the field the robot is in")
  void target(String alliance, String half, String expected) {
    double y = FieldConstants.fieldWidth / 2 + (half.equals("upper") ? 1.5 : -1.5);
    RobotStateBench.alliance(alliance);
    bench.at(new Pose2d(FieldConstants.fieldLength / 2, y, Rotation2d.ZERO));
    Translation2d want =
        switch (expected) {
          case "blue depot" -> FieldConstants.Depot.BLUE_FEED_TRANSLATION;
          case "blue outpost" -> FieldConstants.Outpost.BLUE_FEED_TRANSLATION;
          case "red outpost" -> FieldConstants.Outpost.RED_FEED_TRANSLATION;
          default -> FieldConstants.Depot.RED_FEED_TRANSLATION;
        };
    assertEquals(want, V2_TurnoverRobotState.getFeedTranslation(), "On the " + alliance + " alliance, on the " + half + " half, feed to the " + expected + ".");
  }
}
