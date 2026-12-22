package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;

import first.robot.subsystems.v1_DoomSpiral.shooter.V1_DoomSpiralShooterConstants.HoodGoal;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("shooter-goals")
@DisplayName("Shooter: goals for hood and flywheel together")
class ShooterGoalsTest extends DoomSpiralLessonTest {
  @Test
  @DisplayName("setGoal(goal, speed) sets the hood and the flywheel speed")
  void fixed() {
    DoomShooterBench b = new DoomShooterBench();
    b.once(b.shooter.setGoal(HoodGoal.SCORE, 300));
    assertEquals(20, b.hoodDeg(), 1e-6, "setGoal(SCORE, 300): the hood goes to the score angle.");
    assertEquals(300, b.flywheelGoal(), 1e-6, "And the flywheel aims for 300 rad/s.");
  }

  @Test
  @DisplayName("setGoal(goal, speed supplier) keeps both up to date every loop")
  void moving() {
    DoomShooterBench b = new DoomShooterBench();
    AtomicReference<Double> speed = new AtomicReference<>(250.0);
    var c = b.shooter.setGoal(HoodGoal.FEED, speed::get);
    b.run(c, 3);
    assertEquals(30, b.hoodDeg(), 1e-6, "The hood goes to the feed angle.");
    assertEquals(250, b.flywheelGoal(), 1e-6, "The flywheel aims for the supplier's speed.");
    speed.set(400.0);
    DoomShooterBench.angles(20, 35);
    b.run(c, 3);
    c.end(true);
    assertEquals(35, b.hoodDeg(), 1e-6, "When the feed angle changes, the hood follows it while the command runs.");
    assertEquals(400, b.flywheelGoal(), 1e-6, "When the speed changes, the flywheel follows it while the command runs.");
  }
}
