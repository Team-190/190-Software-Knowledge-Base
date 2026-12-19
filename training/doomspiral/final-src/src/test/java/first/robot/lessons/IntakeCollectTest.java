package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;

import first.robot.subsystems.shared.intake.IntakeConstants.IntakeState;
import first.robot.testing.Peek;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("shared-intake-collect")
@DisplayName("Intake: collect")
class IntakeCollectTest extends DoomSpiralLessonTest {
  private final IntakeBench bench = new IntakeBench();

  @Test
  @DisplayName("collect() deploys the intake")
  void deploys() {
    runToEnd(bench.intake.collect());
    assertEquals(IntakeState.INTAKE, bench.state(), "Collecting means the intake is out.");
  }

  @Test
  @DisplayName("collect() clears an operator's roller override")
  void clearsOverride() {
    Peek.set(bench.intake, "overrideRoller", true);
    runToEnd(bench.intake.collect());
    assertFalse(Peek.<Boolean>field(bench.intake, "overrideRoller"), "Collecting should hand the rollers back to the intake's own states.");
  }
}
