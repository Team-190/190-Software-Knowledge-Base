package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;

import first.robot.subsystems.shared.climber.Climber;
import first.robot.subsystems.shared.climber.ClimberConstants;
import first.robot.subsystems.shared.climber.ClimberConstants.ClimberGoal;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.math.geometry.Rotation2d;

@Tag("bindings-operator-climber")
@DisplayName("Operator: the climber")
class BindingsOperatorClimberTest extends DoomSpiralControlsTest {
  private static Climber climber() {
    return part("climber");
  }

  private static double goal() {
    return DoomLook.climberGoal(climber()).getDegrees();
  }

  @Test
  @DisplayName("D8 (or D-pad up) goes to DEFAULT, D9 to L1, D10 climbs, E10 un-climbs")
  void presets() {
    tap("d9");
    assertEquals(ClimberGoal.L1_POSITION_GOAL.getPosition().getDegrees(), goal(), 1e-6, "D9: the climber to L1.");
    tap("d8");
    assertEquals(ClimberGoal.DEFAULT.getPosition().getDegrees(), goal(), 1e-6, "D8: the climber to DEFAULT.");
    tap("d10");
    assertEquals(ClimberGoal.L2_FLIP_GOAL.getPosition().getDegrees(), goal(), 1e-6, "D10: run the climb sequence.");
    tap("e10");
    assertEquals(ClimberGoal.UNCLIMB.getPosition().getDegrees(), goal(), 1e-6, "E10: un-climb.");
    hold(operator, () -> operator.setDpadUpButton(true));
    hold(operator, () -> operator.setDpadUpButton(false));
    assertEquals(ClimberGoal.DEFAULT.getPosition().getDegrees(), goal(), 1e-6, "D-pad up: the climber to DEFAULT.");
  }

  @Test
  @DisplayName("Holding E9 (or D-pad right) turns it slowly clockwise, E8 (or D-pad left) counter-clockwise; letting go stops it")
  void slow() {
    double slow = ClimberConstants.SLOW_VOLTAGE;
    key("e9", true);
    assertEquals(-slow, DoomLook.armVolts(climber()), 1e-9, "E9 held: slowly clockwise.");
    key("e9", false);
    assertEquals(0, DoomLook.armVolts(climber()), 1e-9, "Letting go: 0 V.");
    key("e8", true);
    assertEquals(slow, DoomLook.armVolts(climber()), 1e-9, "E8 held: slowly counter-clockwise.");
    key("e8", false);
    assertEquals(0, DoomLook.armVolts(climber()), 1e-9, "Letting go: 0 V.");
    hold(operator, () -> operator.setDpadRightButton(true));
    assertEquals(-slow, DoomLook.armVolts(climber()), 1e-9, "D-pad right held: slowly clockwise.");
    hold(operator, () -> operator.setDpadRightButton(false));
    hold(operator, () -> operator.setDpadLeftButton(true));
    assertEquals(slow, DoomLook.armVolts(climber()), 1e-9, "D-pad left held: slowly counter-clockwise.");
    hold(operator, () -> operator.setDpadLeftButton(false));
    assertEquals(0, DoomLook.armVolts(climber()), 1e-9, "Letting go: 0 V.");
  }

  @Test
  @DisplayName("H8 (or D-pad down) says the climber is at zero now")
  void zero() {
    DoomLook.arm(climber()).inputs.position = Rotation2d.fromDegrees(50);
    tap("h8");
    // The real arm (simulated) reports where it is from its motor, which was just told it's at 0.
    loops(3);
    assertEquals(0, climber().getArmPosition().getDegrees(), 2, "H8 re-zeroes the climber: its position should read 0° now.");
  }
}
