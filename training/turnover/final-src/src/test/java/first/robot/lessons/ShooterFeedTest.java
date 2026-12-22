package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.wpilib.units.Units.Volts;

import first.robot.subsystems.shared.turret.TurretState;
import first.robot.subsystems.v2_Turnover.V2_TurnoverRobotState;
import first.robot.subsystems.v2_Turnover.shooter.V2_TurnoverShooterConstants.ShooterGoal;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("shooter-feed")
@DisplayName("Shooter: feeding")
class ShooterFeedTest extends TurnoverShooterTest {
  @Test
  @DisplayName("FEED: the turret aims at RobotState's feed target")
  void aims() {
    bench.goal(ShooterGoal.FEED);
    bench.busy();
    bench.loops(2);
    assertEquals(TurretState.CLOSED_LOOP_AUTO_AIM_CONTROL, bench.turretState(), "Feeding: the turret aims by itself.");
    assertEquals(V2_TurnoverRobotState.getFeedTranslation(), bench.turretTarget(), "Aim at the feed target, not the hub.");
  }

  @Test
  @DisplayName("FEED: the hood and flywheel use RobotState's answers")
  void hoodAndFlywheel() {
    bench.goal(ShooterGoal.FEED);
    bench.busy();
    bench.loops(2);
    assertEquals(25, bench.hoodGoalDeg(), 1e-6, "Hood at RobotState's hood angle.");
    assertEquals(300, bench.flywheelIO.goalRadPerSec(), 1e-6, "Flywheel at RobotState's flywheel speed.");
  }

  @Test
  @DisplayName("FEED with the turret locked: the turret holds still")
  void locked() {
    bench.staticShooter = true;
    bench.goal(ShooterGoal.FEED);
    bench.busy();
    bench.loops(2);
    assertNotEquals(TurretState.CLOSED_LOOP_AUTO_AIM_CONTROL, bench.turretState(), "Locked: don't aim the turret.");
    assertEquals(0, bench.turretIO.volts.in(Volts), 1e-9, "Locked: 0 V to the turret.");
  }
}
