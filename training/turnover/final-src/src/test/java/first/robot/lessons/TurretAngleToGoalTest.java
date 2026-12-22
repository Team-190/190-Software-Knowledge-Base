package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.wpilib.math.geometry.Pose2d;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.math.geometry.Transform2d;
import org.wpilib.math.geometry.Translation2d;

@Tag("shared-turret-angle-to-goal")
@DisplayName("Turret: angle to the goal")
class TurretAngleToGoalTest extends TurnoverLessonTest {
  private final TurretFake fake = new TurretFake();

  @ParameterizedTest(name = "robot at ({0}, {1}) facing {2}°, target {3}° from the turret's zero")
  @CsvSource({
    "0, 0, 0, 0",
    "0, 0, 0, 90",
    "3, 4, 0, -45",
    "8, 4, 90, 30",
    "12, 2, 200, 170",
    "5, 6, -60, -120"
  })
  @DisplayName("It's the angle from the turret (not the robot's center) to the target, measured from the turret's zero")
  void angle(double x, double y, double headingDeg, double targetDeg) {
    Pose2d robot = new Pose2d(x, y, Rotation2d.fromDegrees(headingDeg));
    Pose2d turret = TurretFake.turretPose(robot);
    // A target 4 m away from the turret, targetDeg from the way its zero points.
    Translation2d target =
        turret.transformBy(new Transform2d(new Translation2d(4, Rotation2d.fromDegrees(targetDeg)), Rotation2d.ZERO)).getTranslation();
    Rotation2d answer = fake.turret.angleToGoal(target, robot);
    assertEquals(
        0,
        TurretFake.turnBetween(answer, Rotation2d.fromDegrees(targetDeg)),
        0.01,
        "Start from where the turret sits on the robot, and which way it faces, then measure the turn to the target.");
  }
}
