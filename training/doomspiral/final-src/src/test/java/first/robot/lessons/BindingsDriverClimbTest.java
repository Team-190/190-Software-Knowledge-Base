package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;

import first.robot.subsystems.shared.climber.Climber;
import first.robot.subsystems.shared.climber.ClimberConstants.ClimberGoal;
import first.robot.subsystems.shared.intake.Intake;
import first.robot.subsystems.shared.intake.IntakeConstants.IntakeState;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("bindings-driver-climb")
@DisplayName("Driver: climbing")
class BindingsDriverClimbTest extends DoomSpiralControlsTest {
  @Test
  @DisplayName("X deploys the climber (intake stowed, climber to L1)")
  void deploy() {
    Climber climber = part("climber");
    Intake intake = part("intake");
    hold(driver, () -> driver.setFaceLeftButton(true));
    hold(driver, () -> driver.setFaceLeftButton(false));
    loops(3);
    assertEquals(IntakeState.STOW, DoomLook.state(intake), "X: stow the intake first.");
    assertEquals(ClimberGoal.L1_POSITION_GOAL.getPosition().getDegrees(), DoomLook.climberGoal(climber).getDegrees(), 1e-6, "X: raise the climber to L1.");
  }

  @Test
  @DisplayName("Holding Y climbs; letting go stops the climber")
  void climb() {
    Climber climber = part("climber");
    hold(driver, () -> driver.setFaceUpButton(true));
    assertEquals(ClimberGoal.L2_FLIP_GOAL.getPosition().getDegrees(), DoomLook.climberGoal(climber).getDegrees(), 1e-6, "Y held: run the climb sequence.");
    hold(driver, () -> driver.setFaceUpButton(false));
    assertEquals(0, DoomLook.armVolts(climber), 1e-9, "Letting go of Y stops the climber (0 V).");
  }
}
