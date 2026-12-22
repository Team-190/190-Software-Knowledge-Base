package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertTrue;

import first.robot.commands.v2_Turnover.autonomous.V2_TurnoverAutoDepot;
import first.robot.commands.v2_Turnover.autonomous.V2_TurnoverAutoFollowDepot;
import first.robot.commands.v2_Turnover.autonomous.V2_TurnoverAutoFollowDepotBC;
import first.robot.subsystems.shared.intake.IntakeConstants;
import first.robot.subsystems.v2_Turnover.shooter.V2_TurnoverShooterConstants.ShooterGoal;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("autos-depot")
@DisplayName("Autos: the depot")
class AutosDepotTest extends TurnoverAutoTest {
  @Test
  @DisplayName("Depot: start at the path, intake out with rollers on, drive holding the fuel, then score")
  void depot() throws Exception {
    List<Loop> loops = run(V2_TurnoverAutoDepot.class, 25);
    startsAtPathStart(loops, "DEPOT");
    deploysWithRollers(loops, IntakeConstants.INTAKE_VOLTAGE);
    drives(loops, 1.0);
    double score = firstGoal(loops, 0, ShooterGoal.SCORE, ShooterGoal.FEED);
    assertTrue(score > 0, "After the path, score or feed.");
    assertTrue(firstGoal(loops, 0.2, ShooterGoal.STOW) >= 0 && firstGoal(loops, 0.2, ShooterGoal.STOW) < score, "Hold the fuel (shooter stowed) while driving the path.");
  }

  @Test
  @DisplayName("Follow Depot: start at the path, deploy, drive both paths, then score or feed")
  void followDepot() throws Exception {
    List<Loop> loops = run(V2_TurnoverAutoFollowDepot.class, 25);
    startsAtPathStart(loops, "FOLLOW_FEED_1", "FOLLOW_DEPOT_2");
    deploys(loops);
    drives(loops, 1.0);
    assertTrue(firstGoal(loops, 1, ShooterGoal.SCORE, ShooterGoal.FEED) > 0, "After the paths, score or feed.");
  }

  @Test
  @DisplayName("Follow Depot BC: start at the path, deploy, drive both paths, then stop and hold")
  void followDepotBC() throws Exception {
    List<Loop> loops = run(V2_TurnoverAutoFollowDepotBC.class, 25);
    startsAtPathStart(loops, "FOLLOW_FEED_1", "FOLLOW_DEPOT_2_BC");
    deploys(loops);
    drives(loops, 1.0);
    Loop last = loops.get(loops.size() - 1);
    assertTrue(last.goal() == ShooterGoal.STOW, "At the end, hold (the shooter stows).");
    Loop before = loops.get(loops.size() - 25);
    assertTrue(before.pose().getTranslation().getDistance(last.pose().getTranslation()) < 0.05, "At the end, the robot stops.");
  }
}
