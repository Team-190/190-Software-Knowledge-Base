package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertTrue;

import first.robot.commands.v2_Turnover.autonomous.V2_TurnoverAutoFollowFeedFullLeft;
import first.robot.commands.v2_Turnover.autonomous.V2_TurnoverAutoFollowFeedFullRight;
import first.robot.commands.v2_Turnover.autonomous.V2_TurnoverAutoFollowFeedMiddleLeft;
import first.robot.commands.v2_Turnover.autonomous.V2_TurnoverAutoFollowFeedMiddleRight;
import first.robot.subsystems.v2_Turnover.shooter.V2_TurnoverShooterConstants.ShooterGoal;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

@Tag("autos-feed")
@DisplayName("Autos: feeding")
class AutosFeedTest extends TurnoverAutoTest {
  @ParameterizedTest(name = "{0}")
  @ValueSource(strings = {"Feed Full Left", "Feed Full Right", "Feed Middle Left", "Feed Middle Right"})
  @DisplayName("Start at the path, deploy, drive both paths, then score or feed")
  void feed(String name) throws Exception {
    Class<?> auto =
        switch (name) {
          case "Feed Full Left" -> V2_TurnoverAutoFollowFeedFullLeft.class;
          case "Feed Full Right" -> V2_TurnoverAutoFollowFeedFullRight.class;
          case "Feed Middle Left" -> V2_TurnoverAutoFollowFeedMiddleLeft.class;
          default -> V2_TurnoverAutoFollowFeedMiddleRight.class;
        };
    List<Loop> loops = run(auto, 25);
    startsAtPathStart(loops, "FOLLOW_FEED_1");
    deploys(loops);
    drives(loops, 1.0);
    assertTrue(firstGoal(loops, 1, ShooterGoal.SCORE, ShooterGoal.FEED) > 0, name + ": score or feed.");
  }
}
