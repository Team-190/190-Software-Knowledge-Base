package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;

import edu.wpi.team190.gompeilib.core.utility.phoenix.GainSlot;
import first.robot.RobotState;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("poot-manipulator-slots")
@DisplayName("Gain slots for what the arm holds")
class ManipulatorSlotsTest extends PootLessonTest {
  @AfterEach
  void noAlgae() {
    RobotState.setHasAlgae(false);
  }

  private static GainSlot slot(boolean algae, boolean sees) {
    RobotState.setHasAlgae(algae);
    ManipulatorBench b = new ManipulatorBench();
    b.seesSomething = sees;
    b.loop();
    b.arm.gainSlot = null;
    b.manipulator.setSlot();
    return b.arm.gainSlot;
  }

  @Test
  @DisplayName("Empty: slot 0; coral: slot 1; algae: slot 2")
  void slots() {
    assertEquals(GainSlot.ZERO, slot(false, false), "Holding nothing, use the slot-0 (empty) gains.");
    assertEquals(GainSlot.ONE, slot(false, true), "Holding coral, use slot 1.");
    assertEquals(GainSlot.TWO, slot(true, true), "Holding algae (RobotState says so), use slot 2: it's the heaviest.");
  }
}
