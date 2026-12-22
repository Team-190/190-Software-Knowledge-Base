package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;

import first.robot.subsystems.shared.intake.IntakeConstants;
import first.robot.subsystems.shared.intake.IntakeConstants.IntakeState;
import first.robot.subsystems.v2_Turnover.shooter.V2_TurnoverShooterConstants.ShooterGoal;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("autos-named-agitate")
@DisplayName("Autos: scoring while squeezing the intake")
class AutosNamedAgitateTest extends TurnoverNamedCommandTest {
  @Test
  @DisplayName("SCORE_AGITATE_OP_1: score, squeeze the intake in gently after 0.25 s, deploy again 5 s later")
  void op1() {
    start("SCORE_AGITATE_OP_1");
    assertEquals(ShooterGoal.SCORE, shooter().getShooterGoal(), "It scores.");
    seconds(0.5);
    assertEquals(-IntakeConstants.LINKAGE_SLOW_VOLTAGE / 2, TurnoverIntakeLook.linkageVolts(intake()), 1e-9, "After 0.25 s, squeeze the intake in at half the slow voltage.");
    seconds(5.2);
    assertEquals(IntakeState.INTAKE, TurnoverIntakeLook.state(intake()), "5 s later, deploy the intake again.");
  }

  @Test
  @DisplayName("SCORE_AGITATE_OP_2: score or feed, squeeze the intake in after 0.25 s, deploy again 1.5 s later")
  void op2() {
    start("SCORE_AGITATE_OP_2");
    assertEquals(ShooterGoal.SCORE, shooter().getShooterGoal(), "In your zone, it scores.");
    seconds(0.5);
    assertEquals(-IntakeConstants.LINKAGE_SLOW_VOLTAGE, TurnoverIntakeLook.linkageVolts(intake()), 1e-9, "After 0.25 s, squeeze the intake in at the slow voltage.");
    seconds(1.7);
    assertEquals(IntakeState.INTAKE, TurnoverIntakeLook.state(intake()), "1.5 s later, deploy the intake again.");
  }
}
