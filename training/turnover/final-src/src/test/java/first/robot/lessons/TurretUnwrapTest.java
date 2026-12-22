package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.wpilib.units.Units.Degrees;

import first.robot.subsystems.shared.turret.TurretState;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("shared-turret-unwrap")
@DisplayName("Turret: unwrapping")
class TurretUnwrapTest extends TurnoverLessonTest {
  private final TurretFake fake = new TurretFake();

  /** Puts the turret in the middle of unwrapping, with {@code goalDeg} as the last goal. */
  private void unwrapping(double goalDeg, TurretState before) {
    fake.turret.getPositionGoal().setSetpoint(Degrees.of(goalDeg));
    fake.force(TurretState.UNWRAPPING);
    first.robot.testing.Peek.set(fake.turret, "previousState", before);
  }

  /** The direction {@code deg} points, one turn nearer the middle of the range if that's closer. */
  private static double nearMiddle(double deg) {
    double mid = TurretFake.middleDeg();
    return mid + Math.IEEEremainder(deg - mid, 360);
  }

  @Test
  @DisplayName("It drives to the same direction, within a turn of the middle of its range")
  void drivesToMiddle() {
    unwrapping(10, TurretState.CLOSED_LOOP_AUTO_AIM_CONTROL);
    fake.angleDeg = TurretFake.maxDeg() + 2;
    fake.loop();
    assertEquals(nearMiddle(10), fake.goalDeg(), 0.01, "Point the same way as the goal (10°), but at the copy of it nearest the middle of the range.");
    assertEquals(TurretState.UNWRAPPING, fake.state(), "It isn't there yet: keep unwrapping.");
    assertEquals(0, fake.feedforward, 1e-9, "No aiming feedforward while unwrapping.");
  }

  @Test
  @DisplayName("Once within 5° of there, it goes back to what it was doing")
  void goesBack() {
    unwrapping(10, TurretState.CLOSED_LOOP_AUTO_AIM_CONTROL);
    fake.angleDeg = nearMiddle(10) + 3;
    fake.loop();
    assertEquals(TurretState.CLOSED_LOOP_AUTO_AIM_CONTROL, fake.state(), "Within 5°: go back to auto-aiming.");
  }

  @Test
  @DisplayName("Not before it's within 5°")
  void notYet() {
    unwrapping(10, TurretState.CLOSED_LOOP_POSITION_CONTROL);
    fake.angleDeg = nearMiddle(10) + 8;
    fake.loop();
    assertEquals(TurretState.UNWRAPPING, fake.state(), "8° away: keep unwrapping.");
  }

  @Test
  @DisplayName("If there's nothing to go back to, it goes idle")
  void idle() {
    unwrapping(10, TurretState.UNWRAPPING);
    fake.angleDeg = nearMiddle(10);
    fake.loop();
    assertEquals(TurretState.IDLE, fake.state(), "It was already unwrapping before: there's no aiming to go back to, so go idle.");
  }
}
