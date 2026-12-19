package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.wpilib.units.Units.Volts;

import first.robot.v3_Horse.commands.V3_HorseCompositeCommands;
import first.robot.v3_Horse.subsystems.intake.V3_HorseIntakeConstants.ExtensionState;
import first.robot.v3_Horse.subsystems.intake.V3_HorseIntakeConstants.RollerState;
import first.robot.v3_Horse.subsystems.rollerfloor.V3_HorseRollerFloorConstants;
import first.robot.v3_Horse.subsystems.rollerfloor.V3_HorseRollerFloorConstants.RollerFloorState;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("37-intake-spit")
@DisplayName("37 Spitting fuel back out")
class L37IntakeSpitTest extends HorseLessonTest {
  @Test
  @DisplayName("Spitting puts the intake out and runs its rollers outward")
  void intake() {
    HorseMechanisms m = new HorseMechanisms();
    runToEnd(V3_HorseCompositeCommands.intakeSpit(m.intake.intake, m.floor));
    assertEquals(ExtensionState.INTAKE, m.intake.intake.getExtensionState(), "The intake has to be out to spit fuel past the bumpers.");
    assertEquals(RollerState.EXTAKE, m.intake.intake.getRollerState(), "The rollers push fuel out.");
  }

  @Test
  @DisplayName("Spitting runs the roller floor backward at full run voltage")
  void floor() {
    HorseMechanisms m = new HorseMechanisms();
    runToEnd(V3_HorseCompositeCommands.intakeSpit(m.intake.intake, m.floor));
    assertEquals(RollerFloorState.OVERRIDE, m.floor.getRollerFloorGoal(), "The floor runs on the override voltage.");
    m.floor.periodic();
    assertNotNull(m.floorMotor.volts, "The floor got no voltage.");
    assertEquals(-V3_HorseRollerFloorConstants.ROLLER_FLOOR_RUN_VOLTAGE.in(Volts), m.floorMotor.volts.in(Volts), 0.01, "Backward is the run voltage, negated.");
  }
}
