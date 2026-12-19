package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.wpilib.units.Units.RadiansPerSecond;

import edu.wpi.team190.gompeilib.subsystems.generic.flywheel.GenericFlywheel;
import first.robot.testing.Peek;
import first.robot.v3_Horse.subsystems.intake.V3_HorseIntakeConstants.ExtensionState;
import first.robot.v3_Horse.subsystems.rollerfloor.V3_HorseRollerFloorConstants.RollerFloorState;
import first.robot.v3_Horse.subsystems.shooter.V3_HorseShooterConstants.ShooterGoal;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.driverstation.POVDirection;

@Tag("48-operator-tuning-bindings")
@DisplayName("48 Operator buttons: fixing things mid-match")
class L48OperatorTuningBindingsTest extends HorseControlsTest {
  @Test
  @DisplayName("D-pad up or down overrides the roller floor while held")
  void floorOverride() {
    hold(operator, () -> operator.setPOV(POVDirection.UP));
    assertEquals(RollerFloorState.OVERRIDE, rollerFloor().getRollerFloorGoal(), "D-pad up runs the floor on the override voltage.");
    hold(operator, () -> operator.setPOV(POVDirection.CENTER));
    assertEquals(RollerFloorState.STOP, rollerFloor().getRollerFloorGoal(), "Letting go stops the floor.");
    hold(operator, () -> operator.setPOV(POVDirection.DOWN));
    assertEquals(RollerFloorState.OVERRIDE, rollerFloor().getRollerFloorGoal(), "D-pad down overrides it too (backward).");
  }

  @Test
  @DisplayName("Y and X nudge the flywheel speed up and down")
  void flywheelNudge() {
    GenericFlywheel flywheel = Peek.field(shooter(), "flywheel");
    double before = flywheel.getVelocityGoal().getOffset().in(RadiansPerSecond);
    hold(operator, () -> operator.setYButton(true));
    hold(operator, () -> operator.setYButton(false));
    double up = flywheel.getVelocityGoal().getOffset().in(RadiansPerSecond);
    hold(operator, () -> operator.setXButton(true));
    hold(operator, () -> operator.setXButton(false));
    double down = flywheel.getVelocityGoal().getOffset().in(RadiansPerSecond);
    assertTrue(up > before, "Y should add to the flywheel speed.");
    assertEquals(before, down, 1e-6, "X should take it back off.");
  }

  @Test
  @DisplayName("Back stows the shooter")
  void back() {
    runToEnd(shooter().setGoal(ShooterGoal.SCORE)); // start with it out of STOW
    hold(operator, () -> operator.setBackButton(true));
    assertEquals(ShooterGoal.STOW, shooterGoal(), "Back puts the shooter away.");
  }

  @Test
  @DisplayName("Clicking a stick moves the intake slowly while held")
  void slowMove() {
    hold(operator, () -> operator.setLeftStickButton(true));
    assertEquals(ExtensionState.SLOW_MOVE, intake().getExtensionState(), "The left stick moves the intake in slowly.");
    hold(operator, () -> operator.setLeftStickButton(false));
    hold(operator, () -> operator.setRightStickButton(true));
    assertEquals(ExtensionState.SLOW_MOVE, intake().getExtensionState(), "The right stick moves it out slowly.");
  }
}
