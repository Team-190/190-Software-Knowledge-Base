package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;

import first.robot.subsystems.v3_Poot.superstructure.intake.V3_PootIntakeConstants;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("poot-intake-pivot")
@DisplayName("Intake pivot")
class IntakePivotTest extends PootLessonTest {
  private static final edu.wpi.team190.gompeilib.subsystems.arm.ArmConstants.ArmParameters P = V3_PootIntakeConstants.PIVOT_CONSTANTS.armParameters;

  @Test
  @DisplayName("The pivot swings from 40° to 172.6°, and stops at the ends")
  void travel() {
    assertEquals(40.0, P.minAngle().getDegrees(), 0.01, "The pivot's lowest angle is 40°.");
    assertEquals(172.6, P.maxAngle().getDegrees(), 0.01, "The pivot's highest angle is 172.6°.");
    assertFalse(P.continuousOutput(), "The pivot hits hard stops, so it can't wrap around.");
  }

  @Test
  @DisplayName("The gear ratio is all four stages multiplied")
  void ratio() {
    double expected = (60.0 / 12.0) * (52.0 / 28.0) * (64.0 / 18.0) * (20.0 / 9.0);
    assertEquals(expected, P.gearRatio(), 0.01, "Each stage is driven teeth over driving teeth, and the stages multiply.");
  }
}
