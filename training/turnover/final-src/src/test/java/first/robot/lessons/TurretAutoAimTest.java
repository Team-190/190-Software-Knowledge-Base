package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;

import first.robot.subsystems.shared.turret.Turret;
import java.lang.reflect.Method;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.math.geometry.Pose2d;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.math.geometry.Transform2d;
import org.wpilib.math.geometry.Translation2d;
import org.wpilib.math.kinematics.ChassisVelocities;

@Tag("shared-turret-auto-aim")
@DisplayName("Turret: auto-aim")
class TurretAutoAimTest extends TurnoverLessonTest {
  private final TurretFake fake = new TurretFake();

  /** A target {@code deg} degrees from the turret's zero, for the robot where the fake says it is. */
  private Translation2d targetAt(double deg) {
    Pose2d turret = TurretFake.turretPose(fake.robotPose);
    return turret.transformBy(new Transform2d(new Translation2d(5, Rotation2d.fromDegrees(deg)), Rotation2d.ZERO)).getTranslation();
  }

  @Test
  @DisplayName("Aiming at a target sends the motor the angle to it")
  void aims() {
    fake.robotPose = new Pose2d(4, 3, Rotation2d.fromDegrees(30));
    fake.angleDeg = 50;
    fake.turret.setFieldRelativeGoal(targetAt(60));
    fake.loop();
    assertNotNull(fake.goal, "While auto-aiming, give the motor a position goal every loop.");
    assertEquals(60, fake.goalDeg(), 0.01, "The goal is the angle from the turret to the target.");
  }

  @Test
  @DisplayName("It picks the way of pointing there that's closest to where the turret is now")
  void closest() {
    fake.robotPose = new Pose2d(4, 3, Rotation2d.ZERO);
    fake.angleDeg = 380;
    fake.turret.setFieldRelativeGoal(targetAt(30));
    fake.loop();
    assertEquals(390, fake.goalDeg(), 0.01, "The turret is at 380°: 390° points at the target too, and it's much closer than 30°.");
  }

  @Test
  @DisplayName("It follows the target as the robot moves")
  void follows() {
    fake.robotPose = new Pose2d(4, 3, Rotation2d.ZERO);
    fake.angleDeg = 100;
    Translation2d target = targetAt(100);
    fake.turret.setFieldRelativeGoal(target);
    fake.loop();
    fake.robotPose = new Pose2d(4, 3, Rotation2d.fromDegrees(20)); // the robot turned left 20°
    fake.loop();
    Pose2d turret = TurretFake.turretPose(fake.robotPose);
    double expected = target.minus(turret.getTranslation()).getAngle().orElseThrow().minus(turret.getRotation()).getDegrees();
    assertEquals(0, TurretFake.turnBetween(Rotation2d.fromDegrees(fake.goalDeg()), Rotation2d.fromDegrees(expected)), 0.01, "The robot turned 20° left, so the turret has to turn about 20° right to keep aiming.");
  }

  @Test
  @DisplayName("It sends the aiming feedforward along with the goal")
  void feedforward() throws Exception {
    fake.robotPose = new Pose2d(4, 3, Rotation2d.ZERO);
    fake.robotVelocity = new ChassisVelocities(0, 1.5, 0.5);
    fake.angleDeg = TurretFake.middleDeg();
    Translation2d target = targetAt(45);
    fake.turret.setFieldRelativeGoal(target);
    fake.loop();
    Method ff = Turret.class.getDeclaredMethod("calculateFeedforwardVoltage", Translation2d.class);
    ff.setAccessible(true);
    assertEquals((double) ff.invoke(fake.turret, target), fake.feedforward, 1e-9, "Pass calculateFeedforwardVoltage(...) for the target as the feedforward.");
  }
}
