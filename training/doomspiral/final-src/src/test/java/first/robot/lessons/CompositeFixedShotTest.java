package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.wpilib.units.Units.RadiansPerSecond;

import first.robot.commands.v1_DoomSpiral.V1_DoomSpiralCompositeCommands;
import first.robot.subsystems.v1_DoomSpiral.V1_DoomSpiralRobotState.FixedShots;
import first.robot.subsystems.v1_DoomSpiral.V1_DoomSpiralRobotState.FixedShotParameters;
import first.robot.subsystems.v1_DoomSpiral.shooter.V1_DoomSpiralShooterConstants.HoodGoal;
import first.robot.subsystems.v1_DoomSpiral.spindexer.V1_DoomSpiralSpindexerConstants;
import first.robot.util.AllianceFlipUtil;
import java.util.HashSet;
import java.util.Set;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.math.geometry.Rotation2d;

@Tag("composite-fixed-shot")
@DisplayName("Commands: fixed shots")
class CompositeFixedShotTest extends DoomCompositeTest {
  @Test
  @DisplayName("Turn to the shot's angle, set flywheel and hood, agitate until ready; then feed")
  void fixedShot() {
    FixedShotParameters shot = FixedShots.values()[0].getParameters();
    Rotation2d angle = AllianceFlipUtil.apply(shot.robotAngle());
    bench.at(DoomRobotStateBench.pose(3, 4, angle.getDegrees() - 40));
    RecordingDrive drive = new RecordingDrive();
    ready(false);
    intake.intake.setOverrideRollerVoltage(5).initialize();
    start(V1_DoomSpiralCompositeCommands.fixedShotCommand(drive, shooter.shooter, spindexer.spindexer, intake.intake, shot));
    Set<Double> seen = new HashSet<>();
    for (int i = 0; i < 100; i++) {
      loop();
      seen.add(spindexer.motor.volts);
    }
    assertFalse(overridden(), "First, stop the intake roller override.");
    assertTrue(drive.last.omega > 0.05, "The shot's angle is 40° to the left: the robot should turn left (omega was " + drive.last.omega + ").");
    assertEquals(shot.flywheelSpeed().in(RadiansPerSecond), shooter.flywheelGoal(), 1e-6, "The flywheel at the shot's speed.");
    assertEquals(shot.hoodAngle().getDegrees(), shooter.hoodDeg(), 1e-6, "The hood at the shot's angle.");
    assertEquals(HoodGoal.OVERRIDE, hoodGoal(), "A fixed hood angle is an OVERRIDE goal.");
    double v = V1_DoomSpiralSpindexerConstants.SPINDEXER_AGITATION_VOLTAGE;
    assertTrue(seen.contains(v) && seen.contains(-v), "Until ready, agitate the spindexer; it got " + seen + ".");
    ready(true);
    steps(5);
    assertEquals(V1_DoomSpiralSpindexerConstants.SPINDEXER_VOLTAGE, spindexer.motor.volts, 1e-9, "Once ready, feed: the spindexer at its voltage.");
  }
}
