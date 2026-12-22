package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.wpilib.units.Units.Rotations;

import first.robot.subsystems.shared.turret.Turret;
import first.robot.subsystems.shared.turret.TurretConstants.TurretAngleCalculation;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.wpilib.math.geometry.Rotation2d;

@Tag("shared-turret-crt")
@DisplayName("Turret: angle from two encoders")
class TurretCrtTest extends TurnoverLessonTest {
  private static final TurretAngleCalculation GEARS = TurretFake.CONSTANTS.turretAngleCalculation;

  @ParameterizedTest(name = "turret at {0} turns, encoders off by {1} whole turns")
  @CsvSource({"0.0, 0", "0.1, 0", "0.37, 3", "0.5, -2", "0.8, 1", "1.25, 0", "1.6, 5", "2.0, 0"})
  @DisplayName("It finds the turret's angle from where the two encoders are (each counted 0 to 1 turn)")
  void angle(double turretTurns, int extraTurns) {
    // Each encoder turns g0/g of a turn per turret turn (g is its own gear).
    double e1 = turretTurns * GEARS.gear0ToothCount() / GEARS.gear1ToothCount() + extraTurns;
    double e2 = turretTurns * GEARS.gear0ToothCount() / GEARS.gear2ToothCount() - extraTurns;
    Rotation2d answer = Turret.calculateTurretAngle(Rotations.of(e1), Rotations.of(e2), GEARS);
    assertEquals(
        0,
        TurretFake.turnBetween(answer, Rotation2d.fromRotations(turretTurns)),
        0.05,
        "Only the fraction of a turn each encoder shows counts. The difference between them, scaled by the gears, is the turret's angle.");
  }
}
