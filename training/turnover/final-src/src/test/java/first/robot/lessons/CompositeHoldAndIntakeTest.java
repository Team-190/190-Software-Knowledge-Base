package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.wpilib.units.Units.Volts;

import first.robot.commands.v2_Turnover.V2_TurnoverCompositeCommands;
import first.robot.subsystems.v2_Turnover.shooter.V2_TurnoverShooterConstants.ShooterGoal;
import first.robot.subsystems.v2_Turnover.shooter.V2_TurnoverShotCalculator;
import first.robot.testing.Peek;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.math.geometry.Rotation2d;

@Tag("composite-hold-and-intake")
@DisplayName("Commands: hold and intake")
class CompositeHoldAndIntakeTest extends TurnoverCompositeTest {
  @Test
  @DisplayName("It holds the fuel, stops the whole shooter, frees the linkage and runs the intake rollers at 8 V")
  void holdAndIntake() {
    clopper.tunnel(11);
    clopper.setNormal("rollerFloorSetpoint", 9);
    bench.goal(ShooterGoal.SCORE);
    bench.busy();
    Peek.setStatic(V2_TurnoverShotCalculator.class, "smoothedTurretAngle", Rotation2d.fromDegrees(40));
    schedule(V2_TurnoverCompositeCommands.holdAndIntake(clopper.clopper, bench.shooter, intake.intake));
    loopsOf(4);
    assertEquals(0, clopper.floor.v(), 1e-9, "Roller floor stopped.");
    assertEquals(0, clopper.top.v(), 1e-9, "Tunnel stopped.");
    assertEquals(0, bench.turretIO.volts.in(Volts), 1e-9, "Turret stopped.");
    assertEquals(0, bench.hoodIO.volts == null ? Double.NaN : bench.hoodIO.volts.in(Volts), 1e-9, "Hood at 0 V.");
    assertTrue(bench.flywheelIO.neutral, "Flywheel stopped.");
    assertEquals(0, intake.linkage.voltageGoal == null ? Double.NaN : intake.linkage.voltageGoal.in(Volts), 1e-9, "Linkage at 0 V, so it can be pushed.");
    assertEquals(8, intake.roller.volts == null ? Double.NaN : intake.roller.volts.in(Volts), 1e-9, "Intake rollers at 8 V.");
    assertNull(Peek.staticField(V2_TurnoverShotCalculator.class, "smoothedTurretAngle"), "Clear the shot calculator.");
  }
}
