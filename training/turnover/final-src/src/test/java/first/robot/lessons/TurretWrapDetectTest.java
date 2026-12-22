package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;

import first.robot.subsystems.shared.turret.TurretState;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.math.geometry.Translation2d;
import org.wpilib.units.measure.Voltage;

@Tag("shared-turret-wrap-detect")
@DisplayName("Turret: noticing it needs to unwrap")
class TurretWrapDetectTest extends TurnoverLessonTest {
  private final TurretFake fake = new TurretFake();

  @Test
  @DisplayName("Auto-aiming past a limit, it switches to unwrapping and remembers it was auto-aiming")
  void autoAim() {
    fake.turret.setFieldRelativeGoal(new Translation2d(8, 4));
    fake.angleDeg = TurretFake.maxDeg() + 2;
    fake.loop();
    assertEquals(TurretState.CLOSED_LOOP_AUTO_AIM_CONTROL, fake.previousState(), "Remember the state it was in (auto-aim), to go back to it afterward.");
    assertNotEquals(TurretState.CLOSED_LOOP_AUTO_AIM_CONTROL, fake.state(), "Past a limit, stop auto-aiming and unwrap.");
  }

  @Test
  @DisplayName("Holding a position past a limit, it unwraps too")
  void position() {
    fake.turret.setPositionGoal(Rotation2d.fromDegrees(10));
    fake.angleDeg = TurretFake.minDeg() - 2;
    fake.loop();
    assertEquals(TurretState.CLOSED_LOOP_POSITION_CONTROL, fake.previousState(), "Remember it was holding a position.");
  }

  @Test
  @DisplayName("Inside its range, it keeps doing what it was doing")
  void inRange() {
    fake.turret.setFieldRelativeGoal(new Translation2d(8, 4));
    fake.angleDeg = TurretFake.middleDeg();
    fake.loop();
    assertEquals(TurretState.CLOSED_LOOP_AUTO_AIM_CONTROL, fake.state(), "Nothing's wrong: keep auto-aiming.");
  }

  @Test
  @DisplayName("Not while it's idle, zeroing, or driven by a voltage")
  void notWhenNotAiming() {
    fake.angleDeg = TurretFake.maxDeg() + 2;
    fake.loop();
    assertEquals(TurretState.IDLE, fake.state(), "Idle: nothing to unwrap.");
    fake.turret.setVoltageGoal(Voltage.ofBaseUnits(2, org.wpilib.units.Units.Volts));
    fake.loop();
    assertEquals(TurretState.OPEN_LOOP_VOLTAGE_CONTROL, fake.state(), "A person is driving it with a voltage: leave it to them.");
    fake.turret.zero();
    fake.loop();
    assertEquals(TurretState.ZERO, fake.state(), "Zeroing: leave it alone.");
  }
}
