package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.wpilib.units.Units.Volts;

import first.robot.commands.v2_Turnover.V2_TurnoverCompositeCommands;
import first.robot.subsystems.v2_Turnover.V2_TurnoverRobotState.FixedShots;
import first.robot.subsystems.v2_Turnover.clopper.V2_TurnoverClopperConstants;
import first.robot.subsystems.v2_Turnover.shooter.V2_TurnoverShooterConstants.ShooterGoal;
import first.robot.subsystems.v2_Turnover.shooter.V2_TurnoverShotCalculator;
import first.robot.testing.Peek;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.math.geometry.Rotation2d;

@Tag("composite-fixed-shot")
@DisplayName("Commands: a fixed shot")
class CompositeFixedShotTest extends TurnoverCompositeTest {
  @Test
  @DisplayName("It runs that fixed shot and clears the shot calculator")
  void shot() {
    Peek.setStatic(V2_TurnoverShotCalculator.class, "smoothedTurretAngle", Rotation2d.fromDegrees(40));
    schedule(V2_TurnoverCompositeCommands.fixedShotCommand(bench.shooter, clopper.clopper, FixedShots.RIGHT_TRENCH));
    loopsOf(3);
    assertEquals(ShooterGoal.FIXED_SHOTS, bench.shooter.getShooterGoal(), "The shooter switches to fixed shots.");
    assertEquals(FixedShots.RIGHT_TRENCH.getParameters(), Peek.field(bench.shooter, "fixedShotParameters"), "With this shot's numbers.");
    assertNull(Peek.staticField(V2_TurnoverShotCalculator.class, "smoothedTurretAngle"), "Clear the shot calculator.");
  }

  @Test
  @DisplayName("It runs the hopper when the shooter is ready")
  void hopper() {
    schedule(V2_TurnoverCompositeCommands.fixedShotCommand(bench.shooter, clopper.clopper, FixedShots.RIGHT_TRENCH));
    shooterReady();
    bench.goal(ShooterGoal.FIXED_SHOTS);
    bench.flywheelIO.velocityRadPerSec = FixedShots.RIGHT_TRENCH.getParameters().flywheelSpeed().in(org.wpilib.units.Units.RadiansPerSecond);
    loopsOf(4);
    assertEquals(V2_TurnoverClopperConstants.ROLLER_FLOOR_FEED_VOLTAGE.in(Volts), clopper.floor.v(), 1e-9, "Ready: feed the shooter.");
  }
}
