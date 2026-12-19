package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.wpilib.units.Units.Volts;

import first.robot.subsystems.shared.intake.IntakeConstants;
import first.robot.subsystems.shared.intake.IntakeConstants.IntakeState;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("shared-intake-roller-states")
@DisplayName("Intake: what should the rollers do?")
class IntakeRollerStatesTest extends DoomSpiralLessonTest {
  private final IntakeBench bench = new IntakeBench();

  /** The roller voltage after a couple of loops in {@code state}. */
  private double rollerVolts(IntakeState state) {
    bench.force(state);
    bench.loop();
    bench.loop();
    assertNotNull(bench.roller.volts, "The roller should be given a voltage in " + state + ".");
    return bench.roller.volts.in(Volts);
  }

  @Test
  @DisplayName("INTAKE with the fast button held runs the rollers at the intake voltage")
  void fast() {
    bench.fast = true;
    assertEquals(IntakeConstants.INTAKE_VOLTAGE, rollerVolts(IntakeState.INTAKE), 1e-6, "Fast intaking uses the intake voltage from IntakeConstants.");
  }

  @Test
  @DisplayName("INTAKE without the fast button runs the rollers gently")
  void slow() {
    bench.fast = false;
    assertEquals(5, rollerVolts(IntakeState.INTAKE), 1e-6, "Check the table in the lesson for slow intaking.");
  }

  @Test
  @DisplayName("STOW spits while the linkage is still moving in")
  void stowMoving() {
    bench.linkage.atGoal = false;
    assertEquals(IntakeConstants.EXTAKE_VOLTAGE, rollerVolts(IntakeState.STOW), 1e-6, "While it swings in, spit, so no fuel gets pinched.");
  }

  @Test
  @DisplayName("STOW stops the rollers once the linkage is in")
  void stowArrived() {
    bench.linkage.atGoal = true;
    bench.force(IntakeState.AGITATE); // start from a state where the rollers turn
    bench.loop();
    assertEquals(0, rollerVolts(IntakeState.STOW), 1e-6, "Stowed and arrived, the rollers stop.");
  }

  @Test
  @DisplayName("AGITATE pulls gently")
  void agitate() {
    assertEquals(3, rollerVolts(IntakeState.AGITATE), 1e-6, "Check the table in the lesson for agitating.");
  }
}
