package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.wpilib.units.Units.Volts;

import first.robot.subsystems.v2_Turnover.shooter.V2_TurnoverShooterConstants.ShooterGoal;
import first.robot.testing.Peek;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("shooter-overrides")
@DisplayName("Shooter: overrides")
class ShooterOverridesTest extends TurnoverShooterTest {
  @Test
  @DisplayName("OVERRIDE_TURRET drives the turret at its override voltage")
  void turret() {
    Peek.set(bench.shooter, "overrideTurretVoltage", Volts.of(-2));
    bench.goal(ShooterGoal.OVERRIDE_TURRET);
    bench.busy();
    bench.loops(2);
    assertEquals(-2, bench.turretIO.volts.in(Volts), 1e-9, "The turret at the override voltage (-2 V here).");
  }

  @Test
  @DisplayName("OVERRIDE_HOOD drives the hood at its override voltage")
  void hood() {
    Peek.set(bench.shooter, "overrideHoodVoltage", Volts.of(1.5));
    bench.goal(ShooterGoal.OVERRIDE_HOOD);
    bench.busy();
    bench.loops(2);
    assertEquals(1.5, bench.hoodIO.volts == null ? Double.NaN : bench.hoodIO.volts.in(Volts), 1e-9, "The hood at the override voltage (1.5 V here).");
  }

  @Test
  @DisplayName("OVERRIDE_FLYWHEEL drives the flywheel at its override voltage")
  void flywheel() {
    Peek.set(bench.shooter, "overrideFlywheelVoltage", Volts.of(6));
    bench.goal(ShooterGoal.OVERRIDE_FLYWHEEL);
    bench.busy();
    bench.loops(2);
    assertEquals(6, bench.flywheelIO.volts == null ? Double.NaN : bench.flywheelIO.volts.in(Volts), 1e-9, "The flywheel at the override voltage (6 V here).");
  }
}
