package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertTrue;

import first.robot.commands.v1_DoomSpiral.autonomous.V1_DoomSpiralAutoClimb;
import first.robot.subsystems.shared.climber.ClimberConstants.ClimberGoal;
import first.robot.util.BetterAutoChooser.AutoRoutineConfiguration;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("autos-climb")
@DisplayName("Autos: Climb")
class AutosClimbTest extends DoomAutoTest {
  @Test
  @DisplayName("Score from the start, drive to the tower, and raise the climber")
  void climb() throws Exception {
    AutoRoutineConfiguration c = config(V1_DoomSpiralAutoClimb.class);
    List<Loop> loops = run(c, 15);
    startsAt(loops, c.startingPose().get());
    assertTrue(loops.stream().anyMatch(l -> l.t() < 3.5 && l.goal() == first.robot.subsystems.v1_DoomSpiral.shooter.V1_DoomSpiralShooterConstants.HoodGoal.SCORE),
        "Score from the start (the hood goal SCORE in the first 3.5 s). Goals: " + timeline(loops));
    drives(loops, 0.5);
    double l1 = ClimberGoal.L1_AUTO_POSITION_GOAL.getPosition().getDegrees();
    assertTrue(loops.stream().anyMatch(l -> Math.abs(l.climberGoalDeg() - l1) < 1e-6), "At the tower, raise the climber to its auto L1 position.");
  }
}
