package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.wpilib.units.Units.Volts;

import first.robot.subsystems.v2_Turnover.shooter.V2_TurnoverShooterConstants.ShooterGoal;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("shooter-safety")
@DisplayName("Shooter: staying safe")
class ShooterSafetyTest extends TurnoverShooterTest {
  @Test
  @DisplayName("With the intake stowed, the hood tucks and the turret and flywheel stop, whatever the goal")
  void intakeStowed() {
    bench.goal(ShooterGoal.SCORE);
    bench.busy();
    ShooterBench.robotState("intakeAtStow", true);
    bench.loops(2);
    assertEquals(0, bench.hoodGoalDeg(), 1e-6, "Fuel could hit the stowed intake: tuck the hood (its stow setpoint).");
    assertEquals(0, bench.turretIO.volts == null ? Double.NaN : bench.turretIO.volts.in(Volts), 1e-9, "Stop the turret (0 V).");
    assertTrue(bench.flywheelIO.neutral, "Stop the flywheel.");
  }

  @Test
  @DisplayName("When RobotState says to tuck (the trench), the hood tucks")
  void tuck() {
    bench.goal(ShooterGoal.SCORE);
    bench.busy();
    ShooterBench.robotState("shouldHoodTuck", true);
    bench.loops(2);
    assertEquals(0, bench.hoodGoalDeg(), 1e-6, "Going under the trench: tuck the hood.");
  }
}
