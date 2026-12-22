package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.wpilib.units.Units.RadiansPerSecond;
import static org.wpilib.units.Units.Volts;

import first.robot.subsystems.shared.turret.TurretState;
import first.robot.subsystems.v2_Turnover.shooter.V2_TurnoverShooterConstants.ShooterGoal;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("shooter-score")
@DisplayName("Shooter: scoring")
class ShooterScoreTest extends TurnoverShooterTest {
  @Test
  @DisplayName("SCORE: the turret aims at your hub, with RobotState's turret speed")
  void aims() {
    bench.goal(ShooterGoal.SCORE);
    bench.busy();
    bench.loops(2);
    assertEquals(TurretState.CLOSED_LOOP_AUTO_AIM_CONTROL, bench.turretState(), "Scoring: the turret aims by itself.");
    assertEquals(RobotStateBench.hub(), bench.turretTarget(), "Aim at the top of your hub.");
    assertEquals(0.4, bench.turretIO.goalVelocity.in(RadiansPerSecond), 1e-9, "Pass RobotState's turret velocity along.");
  }

  @Test
  @DisplayName("SCORE on red: it aims at the red hub")
  void red() {
    RobotStateBench.alliance("red");
    bench.goal(ShooterGoal.SCORE);
    bench.loops(2);
    assertEquals(RobotStateBench.hub(), bench.turretTarget(), "On red, flip the hub's position.");
  }

  @Test
  @DisplayName("SCORE: the hood and flywheel use RobotState's answers")
  void hoodAndFlywheel() {
    bench.goal(ShooterGoal.SCORE);
    bench.busy();
    bench.loops(2);
    assertEquals(25, bench.hoodGoalDeg(), 1e-6, "Hood at RobotState's hood angle (25° here).");
    assertEquals(300, bench.flywheelIO.goalRadPerSec(), 1e-6, "Flywheel at RobotState's flywheel speed (300 rad/s here).");
  }

  @Test
  @DisplayName("SCORE with the turret locked: the turret holds still")
  void locked() {
    bench.staticShooter = true;
    bench.goal(ShooterGoal.SCORE);
    bench.busy();
    bench.loops(2);
    assertNotEquals(TurretState.CLOSED_LOOP_AUTO_AIM_CONTROL, bench.turretState(), "The turret is locked: don't aim it (the robot aims instead).");
    assertEquals(0, bench.turretIO.volts.in(Volts), 1e-9, "Locked: 0 V to the turret.");
    assertEquals(25, bench.hoodGoalDeg(), 1e-6, "The hood still follows RobotState.");
  }
}
