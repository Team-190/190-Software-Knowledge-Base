package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.math.controller.SimpleMotorFeedforward;
import org.wpilib.math.geometry.Pose2d;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.math.geometry.Translation2d;
import org.wpilib.math.kinematics.ChassisVelocities;

@Tag("shared-turret-feedforward")
@DisplayName("Turret: aiming feedforward")
class TurretFeedforwardTest extends TurnoverLessonTest {
  private final TurretFake fake = new TurretFake();
  private static final Translation2d TARGET = new Translation2d(8, 4);

  /** The volts for turning the turret at {@code radPerSec}, with the turret's aiming gains. */
  private static double volts(double radPerSec) {
    var g = TurretFake.CONSTANTS.aimingFeedforwardGains;
    return new SimpleMotorFeedforward(g.getKS(), g.getKV(), g.getKA()).calculate(radPerSec);
  }

  /** The feedforward the turret sends while auto-aiming at TARGET, with the robot moving as given (robot-relative). */
  private double feedforward(Pose2d robot, double vx, double vy, double omega) {
    fake.robotPose = robot;
    fake.robotVelocity = new ChassisVelocities(vx, vy, omega);
    fake.angleDeg = TurretFake.middleDeg();
    fake.turret.setFieldRelativeGoal(TARGET);
    fake.loop();
    return fake.feedforward;
  }

  @Test
  @DisplayName("Standing still, there's nothing to make up for")
  void still() {
    assertEquals(0, feedforward(new Pose2d(2, 4, Rotation2d.ZERO), 0, 0, 0), 1e-6, "The robot isn't moving: no feedforward.");
  }

  @Test
  @DisplayName("Driving straight at the target, there's nothing to make up for")
  void straightAt() {
    assertEquals(0, feedforward(new Pose2d(2, 4, Rotation2d.ZERO), 2, 0, 0), 1e-6, "Driving straight toward the target doesn't change which way it is.");
  }

  @Test
  @DisplayName("Spinning in place, the turret turns the other way as fast")
  void spinning() {
    assertEquals(volts(-1), feedforward(new Pose2d(2, 4, Rotation2d.ZERO), 0, 0, 1), 1e-6, "The robot spins at 1 rad/s left, so the turret has to turn 1 rad/s right.");
  }

  @Test
  @DisplayName("Driving sideways past the target, the turret turns to follow it")
  void sideways() {
    // The target is 6 m ahead; driving left at 1.2 m/s, its direction turns right at 1.2 / 6 rad/s.
    assertEquals(volts(-0.2), feedforward(new Pose2d(2, 4, Rotation2d.ZERO), 0, 1.2, 0), 1e-6, "Work out how fast the target's direction changes as the robot drives past it.");
  }

  @Test
  @DisplayName("It uses the robot's velocity on the field, not relative to the robot")
  void fieldRelative() {
    // Facing +y, "forward" is the same move on the field as "left" was above.
    assertEquals(volts(-0.2), feedforward(new Pose2d(2, 4, Rotation2d.fromDegrees(90)), 1.2, 0, 0), 1e-6, "The velocity comes relative to the robot: turn it into the field's directions first.");
  }
}
