package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;

import edu.wpi.team190.gompeilib.core.utility.phoenix.GainSlot;
import first.robot.commands.v1_DoomSpiral.V1_DoomSpiralCompositeCommands;
import first.robot.subsystems.shared.climber.ClimberConstants.ClimberGoal;
import first.robot.subsystems.shared.intake.IntakeConstants.IntakeState;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("composite-climber")
@DisplayName("Commands: the climber")
class CompositeClimberTest extends DoomCompositeTest {
  @Test
  @DisplayName("Deploy: stow the intake, and raise the climber to L1 with gain slot ZERO")
  void deploy() {
    intake.force(IntakeState.INTAKE);
    start(V1_DoomSpiralCompositeCommands.deployClimber(intake.intake, climber.climber));
    steps(5);
    assertEquals(IntakeState.STOW, intake.state(), "Stow the intake (it's in the climber's way).");
    assertEquals(ClimberGoal.L1_POSITION_GOAL.getPosition().getDegrees(), climber.arm.goalDeg(), 1e-6, "Raise the climber to L1.");
    assertEquals(GainSlot.ZERO, climber.arm.gainSlot, "With gain slot ZERO.");
  }

  @Test
  @DisplayName("After auto: stow the intake and move the climber to UNCLIMB")
  void unclimb() {
    intake.force(IntakeState.INTAKE);
    start(V1_DoomSpiralCompositeCommands.unClimbPostAuto(intake.intake, climber.climber));
    steps(5);
    assertEquals(IntakeState.STOW, intake.state(), "Stow the intake.");
    assertEquals(ClimberGoal.UNCLIMB.getPosition().getDegrees(), climber.arm.goalDeg(), 1e-6, "Move the climber to UNCLIMB.");
    assertEquals(GainSlot.ZERO, climber.arm.gainSlot, "With gain slot ZERO.");
  }
}
