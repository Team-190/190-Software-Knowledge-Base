package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.wpilib.units.Units.Degrees;

import first.robot.subsystems.shared.turret.Turret;
import first.robot.subsystems.v2_Turnover.shooter.V2_TurnoverShooter;
import first.robot.subsystems.v2_Turnover.shooter.V2_TurnoverShooterConstants.ShooterGoal;
import first.robot.testing.Peek;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("bindings-operator-turret")
@DisplayName("Operator: turret")
class BindingsOperatorTurretTest extends TurnoverControlsTest {
  @Test
  @DisplayName("G4 stows the shooter; G9 zeroes it")
  void goals() {
    V2_TurnoverShooter shooter = part("shooter");
    tap("g9");
    assertEquals(ShooterGoal.ZERO, shooter.getShooterGoal(), "G9 zeroes the shooter.");
    tap("g4");
    assertEquals(ShooterGoal.STOW, shooter.getShooterGoal(), "G4 stows it.");
  }

  @Test
  @DisplayName("G5 locks and unlocks the turret")
  void lock() {
    boolean before = Peek.field(container(), "staticShooter");
    tap("g5");
    assertEquals(!before, Peek.<Boolean>field(container(), "staticShooter"), "G5 flips whether the turret is locked.");
    tap("g5");
    assertEquals(before, Peek.<Boolean>field(container(), "staticShooter"), "Pressing it again flips it back.");
  }

  @Test
  @DisplayName("G6/G7 nudge the turret's zero")
  void nudges() {
    V2_TurnoverShooter shooter = part("shooter");
    Turret turret = Peek.field(shooter, "turret");
    // The zero's limits are measured from wherever the turret is aiming right now, so they can pinch a
    // nudge to nothing. Open them up: this checks the buttons, not the limits.
    turret.getPositionGoal().min = Degrees.of(-1e6);
    turret.getPositionGoal().max = Degrees.of(1e6);
    double before = turret.getPositionGoal().getOffset().in(Degrees);
    tap("g6");
    assertTrue(turret.getPositionGoal().getOffset().in(Degrees) > before, "G6 nudges the turret one way.");
    tap("g7");
    assertEquals(before, turret.getPositionGoal().getOffset().in(Degrees), 1e-9, "G7 nudges it back.");
  }
}
