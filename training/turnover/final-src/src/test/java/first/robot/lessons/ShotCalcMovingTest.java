package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.math.geometry.Pose2d;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.math.geometry.Translation2d;
import org.wpilib.math.kinematics.ChassisVelocities;

@Tag("shotcalc-moving")
@DisplayName("Shot calculator: is the robot moving?")
class ShotCalcMovingTest extends TurnoverLessonTest {
  private final ShotCalcBench bench = new ShotCalcBench();
  private static final Pose2d ROBOT = new Pose2d(3, 4, Rotation2d.fromDegrees(90));
  private static final Translation2d TARGET = new Translation2d(4.6, 4);

  {
    bench.phaseDelay = 0.1;
  }

  @Test
  @DisplayName("Standing still, it aims from where the robot is")
  void still() {
    Pose2d p = bench.shot(ROBOT, TARGET, new ChassisVelocities()).adjustedRobotPose();
    assertEquals(ROBOT, p, "Not moving: the shot leaves from right here.");
  }

  @Test
  @DisplayName("Moving, it aims from where the robot will be when the shot leaves")
  void moving() {
    // Facing +y, driving forward at 2 m/s: in 0.1 s it's 0.2 m further up the field.
    Pose2d p = bench.shot(ROBOT, TARGET, new ChassisVelocities(2, 0, 0)).adjustedRobotPose();
    assertEquals(3, p.getX(), 0.005, "Driving forward while facing +y doesn't change x.");
    assertEquals(4.2, p.getY(), 0.005, "In the phase delay (0.1 s) at 2 m/s, the robot moves 0.2 m.");
  }

  @Test
  @DisplayName("Spinning counts as moving")
  void spinning() {
    Pose2d p = bench.shot(ROBOT, TARGET, new ChassisVelocities(0, 0, 1)).adjustedRobotPose();
    assertEquals(90 + Math.toDegrees(0.1), p.getRotation().getDegrees(), 0.1, "Spinning at 1 rad/s, the robot turns 0.1 rad before the shot leaves.");
  }

  @Test
  @DisplayName("A tiny drift doesn't count")
  void drift() {
    Pose2d p = bench.shot(ROBOT, TARGET, new ChassisVelocities(0.01, 0, 0.01)).adjustedRobotPose();
    assertEquals(ROBOT, p, "Speeds this small are just noise: treat the robot as still.");
  }
}
