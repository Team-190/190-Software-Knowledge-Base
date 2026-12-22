package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertTrue;

import first.robot.commands.v2_Turnover.autonomous.V2_TurnoverAutoLeftOP;
import first.robot.commands.v2_Turnover.autonomous.V2_TurnoverAutoLeftOPBucks;
import first.robot.commands.v2_Turnover.autonomous.V2_TurnoverAutoRightOP;
import first.robot.commands.v2_Turnover.autonomous.V2_TurnoverAutoRightOPBucks;
import first.robot.subsystems.v2_Turnover.shooter.V2_TurnoverShooterConstants.ShooterGoal;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

@Tag("autos-op")
@DisplayName("Autos: the outpost")
class AutosOpTest extends TurnoverAutoTest {
  @ParameterizedTest(name = "{0}")
  @ValueSource(strings = {"Left OP", "Right OP", "Left OP Bucks", "Right OP Bucks"})
  @DisplayName("Start at the path, intake out with rollers at 11 V, drive both paths, then score or feed")
  void op(String name) throws Exception {
    Class<?> auto =
        switch (name) {
          case "Left OP" -> V2_TurnoverAutoLeftOP.class;
          case "Right OP" -> V2_TurnoverAutoRightOP.class;
          case "Left OP Bucks" -> V2_TurnoverAutoLeftOPBucks.class;
          default -> V2_TurnoverAutoRightOPBucks.class;
        };
    List<Loop> loops = run(auto, 25);
    startsAtPathStart(loops, name.contains("Bucks") ? "OP_1_CROSS" : "OP_1");
    deploysWithRollers(loops, 11);
    drives(loops, 1.0);
    assertTrue(firstGoal(loops, 1, ShooterGoal.SCORE, ShooterGoal.FEED) > 0, name + ": after the paths, score or feed.");
  }
}
