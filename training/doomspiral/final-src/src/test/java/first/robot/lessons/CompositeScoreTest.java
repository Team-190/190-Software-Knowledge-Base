package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import first.robot.commands.v1_DoomSpiral.V1_DoomSpiralCompositeCommands;
import first.robot.subsystems.v1_DoomSpiral.shooter.V1_DoomSpiralShooterConstants.HoodGoal;
import first.robot.subsystems.v1_DoomSpiral.spindexer.V1_DoomSpiralSpindexerConstants;
import first.robot.testing.Peek;
import java.util.HashSet;
import java.util.Set;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

@Tag("composite-score")
@DisplayName("Commands: score")
class CompositeScoreTest extends DoomCompositeTest {
  private void begin(boolean ready, double heading, double hub) {
    facing(heading, hub);
    speeds(320, 250);
    ready(ready);
    Peek.set(intake.intake, "overrideRoller", true);
    start(V1_DoomSpiralCompositeCommands.scoreCommand(shooter.shooter, intake.intake, spindexer.spindexer));
  }

  @Test
  @DisplayName("It hands the intake rollers back and sets SCORE, following RobotState's speed")
  void score() {
    begin(false, 0, 0);
    steps(3);
    assertFalse(overridden(), "Stop the intake roller override.");
    assertEquals(HoodGoal.SCORE, hoodGoal(), "Set the hood goal to SCORE.");
    assertEquals(320, shooter.flywheelGoal(), 1e-6, "The flywheel at RobotState's score speed.");
    speeds(360, 250);
    steps(3);
    assertEquals(360, shooter.flywheelGoal(), 1e-6, "Keep updating: when the score speed changes, the flywheel follows.");
  }

  @Test
  @DisplayName("Ready and aimed: run the spindexer")
  void shoots() {
    begin(true, 10, 11);
    steps(5);
    assertEquals(V1_DoomSpiralSpindexerConstants.SPINDEXER_VOLTAGE, spindexer.motor.volts, 1e-9, "Shooter ready and aimed (within 2°): run the spindexer.");
  }

  @ParameterizedTest(name = "ready {0}, facing {1}° with the hub at {2}°")
  @CsvSource({"false, 10, 10", "true, 10, 30"})
  @DisplayName("Not ready, or not aimed: agitate instead")
  void agitates(boolean ready, double heading, double hub) {
    begin(ready, heading, hub);
    Set<Double> seen = new HashSet<>();
    for (int i = 0; i < 60; i++) {
      loop();
      seen.add(spindexer.motor.volts);
    }
    double v = V1_DoomSpiralSpindexerConstants.SPINDEXER_AGITATION_VOLTAGE;
    assertTrue(seen.contains(v) && seen.contains(-v), (ready ? "Not aimed" : "Not ready") + ": agitate the spindexer (it should go ±" + v + " V); it got " + seen + ".");
    assertFalse(seen.contains(V1_DoomSpiralSpindexerConstants.SPINDEXER_VOLTAGE), "Don't feed until ready and aimed.");
  }
}
