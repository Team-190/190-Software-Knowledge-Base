package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import first.robot.subsystems.v2_Turnover.shooter.V2_TurnoverShooterConstants.ShooterGoal;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.math.geometry.Rotation2d;

@Tag("shooter-at-goal")
@DisplayName("Shooter: ready to shoot?")
class ShooterAtGoalTest extends TurnoverShooterTest {
  @BeforeEach
  void scoring() {
    bench.goal(ShooterGoal.SCORE);
    bench.loops(2);
  }

  /** Everything at its goal: the flywheel at RobotState's speed, the hood and turret saying they're there. */
  private void allReady() {
    bench.flywheelIO.velocityRadPerSec = 300;
    bench.hoodIO.position = Rotation2d.fromDegrees(25);
    bench.hoodIO.atGoal = true;
    bench.turretIO.atGoal = true;
    bench.loops(2);
  }

  @Test
  @DisplayName("Scoring, with everything at its goal: ready")
  void ready() {
    allReady();
    assertTrue(bench.shooter.atGoal(), "Flywheel at speed, hood and turret at their goals: ready to shoot.");
  }

  @Test
  @DisplayName("Scoring: not while the hood is still moving")
  void hoodMoving() {
    allReady();
    bench.hoodIO.atGoal = false;
    bench.loops(1);
    assertFalse(bench.shooter.atGoal(), "The hood isn't at its goal yet.");
  }

  @Test
  @DisplayName("Scoring: not while the turret is still turning, unless it's locked")
  void turretMoving() {
    allReady();
    bench.turretIO.atGoal = false;
    bench.loops(1);
    assertFalse(bench.shooter.atGoal(), "The turret isn't at its goal yet.");
    bench.staticShooter = true;
    assertTrue(bench.shooter.atGoal(), "With the turret locked, its goal doesn't matter (the robot aims).");
  }

  @Test
  @DisplayName("Scoring: not until the flywheel has been at speed for a moment")
  void flywheelSlow() {
    allReady();
    bench.flywheelIO.velocityRadPerSec = 100;
    bench.loops(50); // 1 s: longer than the flywheel's debounce
    assertFalse(bench.shooter.atGoal(), "The flywheel is far from its speed.");
  }

  @Test
  @DisplayName("Feeding (outside your zone): looser limits for the flywheel and hood")
  void feeding() {
    ShooterBench.robotState("inAllianceZone", false);
    bench.goal(ShooterGoal.FEED);
    allReady();
    bench.flywheelIO.velocityRadPerSec = 300 - 20; // a bit slow: fine for feeding
    bench.hoodIO.atGoal = false; // not exactly there...
    bench.hoodIO.position = Rotation2d.fromDegrees(25 + 2); // ...but within a few degrees
    bench.loops(2);
    assertTrue(bench.shooter.atGoal(), "Feeding doesn't have to be exact: close is good enough.");
    bench.hoodIO.position = Rotation2d.fromDegrees(25 + 20);
    bench.loops(2);
    assertFalse(bench.shooter.atGoal(), "The hood is 20° off: not even close enough for feeding.");
  }
}
