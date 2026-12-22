package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import edu.wpi.team190.gompeilib.core.utility.phoenix.GainSlot;
import first.robot.testing.Peek;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.command2.Command;
import org.wpilib.math.geometry.Rotation2d;

@Tag("shared-climber-goal")
@DisplayName("Climber: going to a goal")
class SharedClimberGoalTest extends DoomSpiralLessonTest {
  @Test
  @DisplayName("It remembers the goal, picks the gain slot, sends the arm there, waits, then stops")
  void goal() {
    ClimberBench b = new ClimberBench();
    Command c = b.climber.setPositionGoal(Rotation2d.fromDegrees(100), GainSlot.ONE);
    c.initialize();
    for (int i = 0; i < 5; i++) {
      c.execute();
      b.loop();
    }
    assertEquals(100, Peek.<Rotation2d>field(b.climber, "goal").getDegrees(), 1e-6, "Remember the goal (the climber's goal field) so atGoal() can check it.");
    assertEquals(GainSlot.ONE, b.arm.gainSlot, "Use the gain slot you were given.");
    assertEquals(100, b.arm.goalDeg(), 1e-6, "Send the arm to the goal (100° here).");
    assertFalse(c.isFinished(), "Wait until the arm gets there.");
    b.arm.atGoal = true;
    for (int i = 0; i < 5 && !c.isFinished(); i++) {
      c.execute();
      b.loop();
    }
    assertTrue(c.isFinished(), "Once the arm is at its goal, the command finishes.");
    c.end(false);
    assertEquals(0.0, b.arm.volts, 1e-9, "And then it stops the arm (0 V).");
  }
}
