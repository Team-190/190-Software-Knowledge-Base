package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import first.robot.commands.v2_Turnover.V2_TurnoverCompositeCommands;
import first.robot.subsystems.v2_Turnover.shooter.V2_TurnoverShooterConstants.ShooterGoal;
import first.robot.subsystems.v2_Turnover.shooter.V2_TurnoverShotCalculator;
import first.robot.testing.Peek;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.command2.Command;
import org.wpilib.math.geometry.Rotation2d;

@Tag("composite-hold")
@DisplayName("Commands: hold")
class CompositeHoldTest extends TurnoverCompositeTest {
  @Test
  @DisplayName("It stops the tunnel and roller floor, stows the shooter, and clears the shot calculator")
  void holds() {
    clopper.tunnel(11);
    clopper.setNormal("rollerFloorSetpoint", 9);
    bench.goal(ShooterGoal.SCORE);
    Peek.setStatic(V2_TurnoverShotCalculator.class, "smoothedTurretAngle", Rotation2d.fromDegrees(40));
    Command hold = V2_TurnoverCompositeCommands.hold(clopper.clopper, bench.shooter);
    schedule(hold);
    loopsOf(3);
    assertEquals(0, clopper.floor.v(), 1e-9, "Holding: roller floor stopped.");
    assertEquals(0, clopper.top.v(), 1e-9, "Holding: tunnel stopped.");
    assertEquals(0, clopper.bottom.v(), 1e-9, "Holding: tunnel stopped.");
    assertEquals(ShooterGoal.STOW, bench.shooter.getShooterGoal(), "Holding: shooter stowed.");
    assertNull(Peek.staticField(V2_TurnoverShotCalculator.class, "smoothedTurretAngle"), "Holding: clear the shot calculator, so the next shot starts fresh.");
  }

  @Test
  @DisplayName("It keeps the clopper and shooter until something else needs them")
  void keeps() {
    Command hold = V2_TurnoverCompositeCommands.hold(clopper.clopper, bench.shooter);
    schedule(hold);
    loopsOf(10);
    assertTrue(stillRunning(), "Hold is the resting state: it keeps running.");
    assertTrue(hold.getRequirements().contains(clopper.clopper), "It uses the clopper.");
    assertTrue(hold.getRequirements().contains(bench.shooter), "It uses the shooter.");
  }
}
