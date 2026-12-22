package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.wpilib.units.Units.Degrees;

import first.robot.subsystems.shared.turret.TurretState;
import first.robot.subsystems.v2_Turnover.shooter.V2_TurnoverShooterConstants.ShooterGoal;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.driverstation.internal.DriverStationBackend;
import org.wpilib.hardware.hal.RobotMode;

@Tag("shooter-stow")
@DisplayName("Shooter: stow and zero")
class ShooterStowTest extends TurnoverShooterTest {
  @Test
  @DisplayName("STOW: the hood goes down and the flywheel stops")
  void stow() {
    bench.goal(ShooterGoal.STOW);
    bench.busy();
    bench.loops(2);
    assertEquals(0, bench.hoodGoalDeg(), 1e-6, "Stowed: hood all the way down (0°).");
    assertTrue(bench.flywheelIO.neutral, "Stowed: flywheel stopped.");
  }

  @Test
  @DisplayName("STOW in auto: the turret keeps aiming at the hub, ready for the next shot")
  void stowAuto() {
    // The robot program counts as started (WPILib reports the mode only after that).
    DriverStationBackend.observeUserProgramStarting();
    try {
      enable(RobotMode.AUTONOMOUS);
      bench.goal(ShooterGoal.STOW);
      bench.busy();
      bench.loops(2);
      assertEquals(TurretState.CLOSED_LOOP_AUTO_AIM_CONTROL, bench.turretState(), "In auto, keep the turret aimed while stowed.");
      assertEquals(RobotStateBench.hub(), bench.turretTarget(), "Aim at your hub.");
    } finally {
      DriverStationBackend.clearUserProgramStarted();
    }
  }

  @Test
  @DisplayName("STOW in teleop: the turret is left alone")
  void stowTeleop() {
    enable(RobotMode.TELEOPERATED);
    bench.goal(ShooterGoal.STOW);
    bench.busy();
    bench.loops(2);
    assertNotEquals(TurretState.CLOSED_LOOP_AUTO_AIM_CONTROL, bench.turretState(), "Only aim while stowed in auto.");
  }

  @Test
  @DisplayName("ZERO: the turret zeroes, the hood goes to 0 and the flywheel stops")
  void zero() {
    bench.goal(ShooterGoal.ZERO);
    bench.busy();
    bench.loops(2);
    assertEquals(TurretState.ZERO, bench.turretState(), "Zero the turret.");
    assertEquals(0, bench.turretIO.goal.in(Degrees), 1e-6, "Zeroing drives the turret to 0.");
    assertEquals(0, bench.hoodGoalDeg(), 1e-6, "Hood to 0°.");
    assertTrue(bench.flywheelIO.neutral, "Flywheel stopped.");
  }
}
