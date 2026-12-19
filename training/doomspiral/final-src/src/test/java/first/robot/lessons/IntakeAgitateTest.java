package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.wpilib.units.Units.Amps;
import static org.wpilib.units.Units.Degrees;

import first.robot.subsystems.shared.intake.IntakeConstants.IntakeState;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.command2.Command;
import org.wpilib.simulation.SimHooks;

@Tag("shared-intake-agitate")
@DisplayName("Intake: agitate")
class IntakeAgitateTest extends DoomSpiralLessonTest {
  private final IntakeBench bench = new IntakeBench();

  /** Runs one loop of the intake and the command. */
  private void step(Command c) {
    SimHooks.stepTiming(LOOP);
    bench.loop();
    c.execute();
  }

  /** Where the linkage is being sent now. */
  private double goal() {
    bench.loop();
    assertNotNull(bench.linkage.positionGoal, "The linkage should be sent a position.");
    return bench.linkage.positionGoal.in(Degrees);
  }

  @Test
  @DisplayName("Agitating puts the intake in AGITATE and swings it out")
  void startsOut() {
    bench.linkage.position = Degrees.of(120);
    Command c = bench.intake.agitate();
    c.initialize();
    step(c);
    assertEquals(IntakeState.AGITATE, bench.state(), "Agitating has its own state.");
    assertTrue(goal() > 150, "It should start by swinging out (to a bigger angle).");
  }

  @Test
  @DisplayName("Once it pushes against something, it swings back in, then out again")
  void backAndForth() {
    bench.linkage.position = Degrees.of(150);
    Command c = bench.intake.agitate();
    c.initialize();
    step(c);
    double out = goal();

    bench.linkage.torqueCurrent = Amps.of(35); // pushing against the fuel
    for (int i = 0; i < 3; i++) step(c);
    bench.linkage.torqueCurrent = Amps.of(0);
    for (int i = 0; i < 3; i++) step(c);
    double in = goal();
    assertTrue(in < out - 20, "After pushing out against something, it should swing back in. Goal went from " + out + "° to " + in + "°.");

    bench.linkage.torqueCurrent = Amps.of(-45); // pushing the other way
    for (int i = 0; i < 3; i++) step(c);
    bench.linkage.torqueCurrent = Amps.of(0);
    for (int i = 0; i < 3; i++) step(c);
    assertTrue(goal() > in + 20, "Then it should swing out again, and keep going back and forth.");
    c.end(true);
  }
}
