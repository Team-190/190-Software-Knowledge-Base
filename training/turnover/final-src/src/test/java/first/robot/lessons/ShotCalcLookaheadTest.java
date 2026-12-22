package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.math.geometry.Pose2d;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.math.geometry.Transform2d;
import org.wpilib.math.geometry.Translation2d;
import org.wpilib.math.kinematics.ChassisVelocities;

@Tag("shotcalc-lookahead")
@DisplayName("Shot calculator: shooting on the move")
class ShotCalcLookaheadTest extends TurnoverLessonTest {
  private final ShotCalcBench bench = new ShotCalcBench();
  private static final Pose2d ROBOT = new Pose2d(2, 4, Rotation2d.ZERO);
  private static final Translation2d TARGET = new Translation2d(6, 4);

  @Test
  @DisplayName("It aims from where the robot will be when the fuel lands")
  void constantFlight() {
    bench.timeOfFlight = d -> 1.0;
    Pose2d p = bench.shot(ROBOT, TARGET, new ChassisVelocities(0, 1.5, 0)).adjustedRobotPose();
    assertEquals(2, p.getX(), 0.01, "Driving sideways (+y) doesn't change x.");
    assertEquals(5.5, p.getY(), 0.01, "The fuel flies for 1 s, and keeps the robot's 1.5 m/s: aim from 1.5 m further along.");
  }

  @Test
  @DisplayName("When the flight time depends on distance, it settles on a distance that agrees with itself")
  void settles() {
    bench.robotToShooter = new Transform2d(-0.1, 0.2, Rotation2d.ZERO);
    bench.timeOfFlight = d -> 0.25 * d; // farther shots fly longer
    ChassisVelocities v = new ChassisVelocities(-1.2, 0.8, 0);
    Pose2d p = bench.shot(ROBOT, TARGET, v).adjustedRobotPose();
    Translation2d shooter = p.transformBy(bench.robotToShooter).getTranslation();
    double t = bench.timeOfFlight.apply(TARGET.getDistance(shooter));
    assertEquals(2 + -1.2 * t, p.getX(), 0.02, "From the answer's distance, the flight time should move the robot exactly to the answer. Keep going round until the distance stops changing.");
    assertEquals(4 + 0.8 * t, p.getY(), 0.02, "From the answer's distance, the flight time should move the robot exactly to the answer.");
  }

  @Test
  @DisplayName("Standing still, nothing moves")
  void still() {
    bench.timeOfFlight = d -> 1.0;
    assertEquals(ROBOT, bench.shot(ROBOT, TARGET, new ChassisVelocities()).adjustedRobotPose(), "Not moving: aim from here.");
  }
}
