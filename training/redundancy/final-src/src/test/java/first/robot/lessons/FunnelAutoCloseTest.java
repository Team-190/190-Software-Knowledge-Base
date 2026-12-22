package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;

import first.robot.RobotState;
import first.robot.subsystems.shared.funnel.FunnelConstants.FunnelState;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("red-funnel-auto-close")
@DisplayName("Funnel: closing on coral by itself")
class FunnelAutoCloseTest extends RedundancyLessonTest {
  @AfterEach
  void putBack() {
    RobotState.setIntakingCoral(false);
  }

  @Test
  @DisplayName("Intaking, the funnel closes on coral, then opens once the manipulator has it")
  void closesThenOpens() {
    FunnelBench b = new FunnelBench();
    RobotState.setIntakingCoral(true);
    b.loops(3);
    assertEquals(FunnelState.OPENED, b.funnel.getClapDaddyGoal(), "No coral yet: stay open.");
    b.beam = true;
    b.loops(6);
    assertEquals(FunnelState.CLOSED, b.funnel.getClapDaddyGoal(), "The funnel sees coral: close on it.");
    b.funnel.setManipulatorHasCoral(true);
    b.loop();
    assertEquals(FunnelState.OPENED, b.funnel.getClapDaddyGoal(), "The manipulator has it: open again for the next one.");
  }

  @Test
  @DisplayName("Not intaking, coral in the funnel doesn't close it")
  void onlyWhileIntaking() {
    FunnelBench b = new FunnelBench();
    RobotState.setIntakingCoral(false);
    b.beam = true;
    b.loops(6);
    assertEquals(FunnelState.OPENED, b.funnel.getClapDaddyGoal(), "Only close by itself while intaking.");
  }
}
