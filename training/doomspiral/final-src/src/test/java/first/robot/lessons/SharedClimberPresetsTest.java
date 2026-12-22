package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;

import edu.wpi.team190.gompeilib.core.utility.phoenix.GainSlot;
import first.robot.subsystems.shared.climber.ClimberConstants.ClimberGoal;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.command2.Command;

@Tag("shared-climber-presets")
@DisplayName("Climber: presets")
class SharedClimberPresetsTest extends DoomSpiralLessonTest {
  private static void start(ClimberBench b, Command c) {
    c.initialize();
    for (int i = 0; i < 4; i++) {
      c.execute();
      b.loop();
    }
  }

  @Test
  @DisplayName("setPositionDefault goes to DEFAULT with gain slot ZERO")
  void defaultPreset() {
    ClimberBench b = new ClimberBench();
    start(b, b.climber.setPositionDefault());
    assertEquals(ClimberGoal.DEFAULT.getPosition().getDegrees(), b.arm.goalDeg(), 1e-6, "setPositionDefault sends the arm to the DEFAULT goal.");
    assertEquals(GainSlot.ZERO, b.arm.gainSlot, "With gain slot ZERO.");
  }

  @Test
  @DisplayName("setPositionL1 goes to L1 with gain slot ZERO")
  void l1() {
    ClimberBench b = new ClimberBench();
    start(b, b.climber.setPositionL1());
    assertEquals(ClimberGoal.L1_POSITION_GOAL.getPosition().getDegrees(), b.arm.goalDeg(), 1e-6, "setPositionL1 sends the arm to the L1 goal.");
    assertEquals(GainSlot.ZERO, b.arm.gainSlot, "With gain slot ZERO.");
  }
}
