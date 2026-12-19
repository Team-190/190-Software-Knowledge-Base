package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.wpilib.units.Units.Degrees;
import static org.wpilib.units.Units.Volts;

import first.robot.subsystems.shared.fourbarlinkage.FourBarLinkage;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("shared-fourbar-periodic")
@DisplayName("Four-bar: every loop")
class FourBarPeriodicTest extends DoomSpiralLessonTest {
  private final FourBarFake io = new FourBarFake();
  private final FourBarLinkage linkage = FourBarFake.linkage(io);

  @Test
  @DisplayName("Given a voltage, the motor gets that voltage every loop")
  void voltage() {
    linkage.setVoltageGoal(Volts.of(3));
    linkage.periodic();
    assertNotNull(io.voltageGoal, "In voltage control, the motor should be sent a voltage.");
    assertEquals(3, io.voltageGoal.in(Volts), 1e-6, "The motor should get the voltage goal.");
  }

  @Test
  @DisplayName("Given a position, the motor gets that position every loop")
  void position() {
    linkage.setPositionGoal(Degrees.of(90));
    linkage.periodic();
    assertNotNull(io.positionGoal, "In position control, the motor should be sent a position.");
    assertEquals(90, io.positionGoal.in(Degrees), 1e-6, "The motor should get the position goal.");
  }

  @Test
  @DisplayName("Idle, the motor isn't told anything")
  void idle() {
    linkage.periodic();
    assertNull(io.voltageGoal, "An idle linkage shouldn't send a voltage.");
    assertNull(io.positionGoal, "An idle linkage shouldn't send a position.");
  }
}
