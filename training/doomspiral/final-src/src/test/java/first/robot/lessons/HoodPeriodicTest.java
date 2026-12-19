package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.wpilib.units.Units.Volts;

import first.robot.subsystems.shared.hood.Hood;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.math.geometry.Rotation2d;

@Tag("shared-hood-periodic")
@DisplayName("Hood: every loop")
class HoodPeriodicTest extends DoomSpiralLessonTest {
  private final HoodFake io = new HoodFake();
  private final Hood hood = HoodFake.hood(io);

  @Test
  @DisplayName("In position control, the motor is sent the position goal")
  void position() {
    hood.setPositionGoal(Rotation2d.fromDegrees(20));
    hood.periodic();
    assertNotNull(io.positionGoal, "In position control, send the motor a position.");
    assertEquals(20, io.positionGoal.getDegrees(), 1e-6, "The motor should get the position goal.");
  }

  @Test
  @DisplayName("In voltage control, the motor is sent the voltage goal")
  void voltage() {
    hood.setVoltageGoal(Volts.of(2));
    hood.periodic();
    assertNotNull(io.volts, "In voltage control, send the motor a voltage.");
    assertEquals(2, io.volts.in(Volts), 1e-6, "The motor should get the voltage goal.");
  }

  @Test
  @DisplayName("Idle, the motor isn't told anything")
  void idle() {
    hood.periodic();
    assertNull(io.volts, "An idle hood doesn't send a voltage.");
    assertNull(io.positionGoal, "An idle hood doesn't send a position.");
  }
}
