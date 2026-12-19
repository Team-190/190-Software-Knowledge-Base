package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.wpilib.units.Units.Degrees;

import first.robot.subsystems.shared.intake.IntakeConstants;
import first.robot.subsystems.shared.intake.IntakeConstants.IntakeState;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.units.measure.Angle;

@Tag("shared-intake-deploy-stow")
@DisplayName("Intake: deploy and stow")
class IntakeDeployStowTest extends DoomSpiralLessonTest {
  private final IntakeBench bench = new IntakeBench();

  private static double degrees(IntakeState state) {
    return ((Angle) IntakeConstants.INTAKE_STATES.get(state).getNewSetpoint()).in(Degrees);
  }

  private double linkageGoal() {
    bench.loop();
    assertNotNull(bench.linkage.positionGoal, "The linkage should be sent a position.");
    return bench.linkage.positionGoal.in(Degrees);
  }

  @Test
  @DisplayName("deploy() puts the intake in INTAKE and sends the linkage out")
  void deploy() {
    runToEnd(bench.intake.deploy());
    assertEquals(IntakeState.INTAKE, bench.state(), "After deploy(), the intake's state is INTAKE.");
    assertEquals(degrees(IntakeState.INTAKE), linkageGoal(), 0.1, "The linkage should head for the INTAKE position.");
  }

  @Test
  @DisplayName("stow() puts the intake in STOW and brings the linkage in")
  void stow() {
    bench.force(IntakeState.INTAKE);
    runToEnd(bench.intake.stow());
    assertEquals(IntakeState.STOW, bench.state(), "After stow(), the intake's state is STOW.");
    assertEquals(degrees(IntakeState.STOW), linkageGoal(), 0.1, "The linkage should head for the STOW position.");
  }
}
