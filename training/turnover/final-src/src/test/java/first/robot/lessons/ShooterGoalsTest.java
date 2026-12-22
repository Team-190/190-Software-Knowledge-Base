package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import first.robot.subsystems.v2_Turnover.V2_TurnoverRobotState.FixedShots;
import first.robot.subsystems.v2_Turnover.shooter.V2_TurnoverShooterConstants.ShooterGoal;
import first.robot.testing.Peek;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.command2.Command;

@Tag("shooter-goals")
@DisplayName("Shooter: goal commands")
class ShooterGoalsTest extends TurnoverShooterTest {
  @Test
  @DisplayName("setGoal(goal) sets the goal once, and uses the shooter")
  void once() {
    Command c = bench.shooter.setGoal(ShooterGoal.SCORE);
    assertTrue(runToEnd(c, 2), "Setting a goal takes one loop: the command should finish.");
    assertEquals(ShooterGoal.SCORE, bench.shooter.getShooterGoal(), "After it runs, the goal is SCORE.");
    assertTrue(c.getRequirements().contains(bench.shooter), "It uses the shooter, so it should require it.");
  }

  @Test
  @DisplayName("setGoal(supplier) follows the supplier every loop until stopped, and uses the shooter")
  void follows() {
    AtomicReference<ShooterGoal> wanted = new AtomicReference<>(ShooterGoal.FEED);
    Command c = bench.shooter.setGoal(wanted::get);
    c.initialize();
    c.execute();
    assertEquals(ShooterGoal.FEED, bench.shooter.getShooterGoal(), "The goal follows the supplier.");
    wanted.set(ShooterGoal.SCORE);
    c.execute();
    assertEquals(ShooterGoal.SCORE, bench.shooter.getShooterGoal(), "When the supplier changes, so does the goal, the next loop.");
    assertFalse(c.isFinished(), "It keeps going until something stops it.");
    c.end(true);
    assertTrue(c.getRequirements().contains(bench.shooter), "It should require the shooter.");
  }

  @Test
  @DisplayName("runFixedShot(shot) switches to fixed shots, with that shot's numbers")
  void fixedShot() {
    runToEnd(bench.shooter.runFixedShot(FixedShots.LEFT_TRENCH), 3);
    assertEquals(ShooterGoal.FIXED_SHOTS, bench.shooter.getShooterGoal(), "The goal becomes FIXED_SHOTS.");
    assertEquals(FixedShots.LEFT_TRENCH.getParameters(), Peek.field(bench.shooter, "fixedShotParameters"), "Remember which shot: its parameters.");
  }
}
