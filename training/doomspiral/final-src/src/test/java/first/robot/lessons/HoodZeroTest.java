package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.wpilib.units.Units.Volts;

import first.robot.subsystems.shared.hood.Hood;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.command2.Command;
import org.wpilib.simulation.SimHooks;

@Tag("shared-hood-zero")
@DisplayName("Hood: re-zero")
class HoodZeroTest extends DoomSpiralLessonTest {
  private final HoodFake io = new HoodFake();
  private final Hood hood = HoodFake.hood(io);

  private void step(Command c) {
    SimHooks.stepTiming(LOOP);
    hood.periodic();
    c.execute();
  }

  @Test
  @DisplayName("It pushes the hood down until it hits the stop, then calls that zero")
  void zeroes() {
    Command c = hood.resetHoodZero();
    c.initialize();
    for (int i = 0; i < 5 && !c.isFinished(); i++) step(c);
    assertNotNull(io.volts, "Re-zeroing should push the hood with a voltage.");
    assertTrue(io.volts.in(Volts) < 0, "Push down, toward the stop.");
    assertNull(io.positionSet, "Don't call it zero before it reaches the stop.");

    io.torqueCurrent = HoodFake.CONSTANTS.zeroCurrentThreshold; // stalled against the stop
    for (int i = 0; i < 5 && !c.isFinished(); i++) step(c);
    if (c.isFinished()) c.end(false);
    assertNotNull(io.positionSet, "At the stop, tell the motor where it is.");
    assertEquals(0, io.positionSet.getDegrees(), 1e-6, "The stop is zero.");
  }
}
