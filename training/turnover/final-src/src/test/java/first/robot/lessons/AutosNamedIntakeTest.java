package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import first.robot.subsystems.shared.intake.IntakeConstants;
import first.robot.subsystems.shared.intake.IntakeConstants.IntakeState;
import first.robot.subsystems.v2_Turnover.shooter.V2_TurnoverShooterConstants.ShooterGoal;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("autos-named-intake")
@DisplayName("Autos: named commands for holding and intaking")
class AutosNamedIntakeTest extends TurnoverNamedCommandTest {
  @Test
  @DisplayName("HOLD holds the fuel")
  void hold() {
    start("HOLD");
    assertEquals(ShooterGoal.STOW, shooter().getShooterGoal(), "HOLD stows the shooter.");
  }

  @Test
  @DisplayName("HOLD_WHILE_INTAKE holds, with the intake rollers running")
  void holdWhileIntake() {
    start("HOLD_WHILE_INTAKE");
    assertEquals(ShooterGoal.STOW, shooter().getShooterGoal(), "It holds (shooter stowed).");
    assertTrue(TurnoverIntakeLook.rollerOverridden(intake()), "The intake rollers run...");
    assertEquals(IntakeConstants.INTAKE_VOLTAGE, TurnoverIntakeLook.overrideVolts(intake()), 1e-9, "...at the intake voltage.");
  }

  @Test
  @DisplayName("DEPLOY puts the intake out with its rollers running")
  void deploy() {
    start("DEPLOY");
    assertEquals(IntakeState.INTAKE, TurnoverIntakeLook.state(intake()), "DEPLOY puts the intake out.");
    assertEquals(IntakeConstants.INTAKE_VOLTAGE, TurnoverIntakeLook.overrideVolts(intake()), 1e-9, "With the rollers at the intake voltage.");
  }

  @Test
  @DisplayName("STOP_ROLLER stops the intake rollers")
  void stopRoller() {
    start("STOP_ROLLER");
    assertTrue(TurnoverIntakeLook.rollerOverridden(intake()), "STOP_ROLLER takes over the rollers...");
    assertEquals(0, TurnoverIntakeLook.overrideVolts(intake()), 1e-9, "...at 0 V.");
  }
}
