package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.wpilib.units.Units.RadiansPerSecond;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.math.geometry.Pose2d;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.math.geometry.Translation2d;
import org.wpilib.math.kinematics.ChassisVelocities;

@Tag("shotcalc-turret-velocity")
@DisplayName("Shot calculator: how fast to turn")
class ShotCalcTurretVelocityTest extends TurnoverLessonTest {
  private final ShotCalcBench bench = new ShotCalcBench();
  private static final Translation2d TARGET = new Translation2d(6, 4);

  private double velocity(Pose2d robot, ChassisVelocities v) {
    return bench.shot(robot, TARGET, v).turretVelocity().in(RadiansPerSecond);
  }

  @Test
  @DisplayName("Standing still, it's zero")
  void still() {
    assertEquals(0, velocity(new Pose2d(2, 4, Rotation2d.ZERO), new ChassisVelocities()), 1e-9, "Not moving: no turning needed.");
  }

  @Test
  @DisplayName("Driving straight at the target, it's zero")
  void straight() {
    assertEquals(0, velocity(new Pose2d(2, 4, Rotation2d.ZERO), new ChassisVelocities(1.5, 0, 0)), 1e-9, "Driving at the target doesn't change its direction.");
  }

  @Test
  @DisplayName("Driving sideways, it's (vy·x − vx·y) / distance²")
  void sideways() {
    // The target is 4 m ahead (x = 4, y = 0); driving left at 2 m/s: (2·4 − 0) / 16.
    assertEquals(0.5, velocity(new Pose2d(2, 4, Rotation2d.ZERO), new ChassisVelocities(0, 2, 0)), 1e-6, "Use the lesson's formula with the field velocity and the vector from the shooter to the target.");
  }

  @Test
  @DisplayName("It uses the field velocity")
  void field() {
    // Facing +y, driving forward is moving +y on the field: same as above.
    assertEquals(0.5, velocity(new Pose2d(2, 4, Rotation2d.fromDegrees(90)), new ChassisVelocities(2, 0, 0)), 1e-6, "The velocity comes relative to the robot: use it on the field.");
  }
}
