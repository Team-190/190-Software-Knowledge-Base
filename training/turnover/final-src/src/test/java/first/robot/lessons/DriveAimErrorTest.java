package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;

import first.robot.subsystems.v2_Turnover.shooter.V2_TurnoverShooter;
import first.robot.subsystems.v2_Turnover.shooter.V2_TurnoverShooterConstants;
import first.robot.testing.Peek;
import first.robot.testing.SimRobot;
import java.lang.reflect.Method;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.wpilib.math.geometry.Pose2d;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.math.geometry.Translation2d;

@Tag("drive-aim-error")
@DisplayName("Drive: which way to face to aim")
class DriveAimErrorTest extends TurnoverRobotStateTest {
  private static double aimHeading() throws Exception {
    Object container = Peek.field(SimRobot.get(), "robotContainer");
    Method m = container.getClass().getDeclaredMethod("hubAimErrorRadians");
    m.setAccessible(true);
    return Math.toDegrees((double) m.invoke(container));
  }

  /** Which way the turret points on the field, for the robot facing {@code heading}: robot + turret angle + how it's mounted. */
  private static Rotation2d pointing(Rotation2d heading) {
    V2_TurnoverShooter shooter = simPart("shooter");
    return heading
        .plus(shooter.getTurretRotation())
        .plus(V2_TurnoverShooterConstants.TURRET_CONSTANTS.robotToTurretTransform.getRotation().toRotation2d());
  }

  /** The robot pose that puts the turret at {@code turret}, facing {@code heading}. */
  private static Pose2d turretAt(Translation2d turret, Rotation2d heading) {
    var t = V2_TurnoverShooterConstants.TURRET_CONSTANTS.robotToTurretTransform;
    return new Pose2d(turret.minus(new Translation2d(t.getX(), t.getY()).rotateBy(heading)), heading);
  }

  @ParameterizedTest(name = "turret {0} m from the hub, robot facing {1}° off")
  @CsvSource({"2.5, 0", "2.5, 20", "3, -35", "2, 60", "3.5, -90"})
  @DisplayName("It's the heading that makes the locked turret point at the hub, wherever the robot faces now")
  void error(double meters, double offDeg) throws Exception {
    Translation2d hub = RobotStateBench.hub();
    Translation2d turret = hub.plus(new Translation2d(meters, Rotation2d.fromDegrees(170)));
    Rotation2d toHub = hub.minus(turret).getAngle().orElseThrow();
    // The heading that makes the turret point straight at the hub, then turned offDeg more.
    Rotation2d aimed = toHub.minus(pointing(Rotation2d.ZERO));
    bench.at(turretAt(turret, aimed.plus(Rotation2d.fromDegrees(offDeg))));
    assertEquals(
        0,
        Rotation2d.fromDegrees(aimHeading()).minus(aimed).getDegrees(),
        0.5,
        "Take the field angle from the turret to the target, and subtract where the turret points on the robot (its angle + how it is mounted).");
  }
}
