package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.wpilib.units.Units.Degrees;
import static org.wpilib.units.Units.RadiansPerSecond;

import first.robot.FieldConstants;
import first.robot.subsystems.shared.turret.TurretState;
import first.robot.subsystems.v2_Turnover.V2_TurnoverRobotState;
import first.robot.subsystems.v2_Turnover.V2_TurnoverRobotState.FixedShotParameters;
import first.robot.subsystems.v2_Turnover.V2_TurnoverRobotState.FixedShots;
import first.robot.subsystems.v2_Turnover.shooter.V2_TurnoverShooterConstants.ShooterGoal;
import first.robot.testing.Peek;
import first.robot.util.AllianceFlipUtil;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.wpilib.math.geometry.Pose2d;
import org.wpilib.math.geometry.Rotation2d;

@Tag("shooter-fixed-shot")
@DisplayName("Shooter: fixed shots")
class ShooterFixedShotTest extends TurnoverShooterTest {
  @ParameterizedTest(name = "{0} on {1}")
  @CsvSource({"LEFT_TRENCH, blue", "RIGHT_TRENCH, blue", "LEFT_TRENCH, red"})
  @DisplayName("The turret aims as if the robot stood at the shot's spot, and the hood and flywheel use the shot's numbers")
  void fixedShot(String name, String alliance) {
    RobotStateBench.alliance(alliance);
    FixedShotParameters shot = FixedShots.valueOf(name).getParameters();
    Peek.set(bench.shooter, "fixedShotParameters", shot);
    bench.goal(ShooterGoal.FIXED_SHOTS);
    bench.busy();
    bench.loops(2);

    Pose2d atSpot = new Pose2d(AllianceFlipUtil.apply(shot.robotPosition()), V2_TurnoverRobotState.getHubZonePose().getRotation());
    Rotation2d aim = bench.turret().angleToGoal(AllianceFlipUtil.apply(FieldConstants.Hub.innerCenterPoint.toTranslation2d()), atSpot);
    assertEquals(TurretState.CLOSED_LOOP_POSITION_CONTROL, bench.turretState(), "A fixed shot holds the turret at one angle.");
    assertEquals(0, Rotation2d.fromDegrees(bench.turretIO.goal.in(Degrees)).minus(aim).getDegrees(), 0.1, "Aim from the shot's spot (flipped for red) at the hub's inner center, with the robot's heading.");
    assertEquals(shot.hoodAngle().getDegrees(), bench.hoodGoalDeg(), 1e-6, "Hood at the shot's angle.");
    assertEquals(shot.flywheelSpeed().in(RadiansPerSecond), bench.flywheelIO.goalRadPerSec(), 1e-6, "Flywheel at the shot's speed.");
  }
}
