package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import first.robot.subsystems.v2_Turnover.shooter.V2_TurnoverShotCalculator;
import first.robot.testing.Peek;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.math.geometry.Pose2d;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.math.geometry.Translation2d;
import org.wpilib.math.kinematics.ChassisVelocities;

@Tag("shotcalc-smoothing")
@DisplayName("Shot calculator: smoothing the turret angle")
class ShotCalcSmoothingTest extends TurnoverLessonTest {
  private final ShotCalcBench bench = new ShotCalcBench();
  private static final Pose2d ROBOT = new Pose2d(4, 4, Rotation2d.ZERO);

  /** One calculation with the target 3 m from the robot in direction {@code deg}; returns the smoothed angle. */
  private double aimAt(double deg) {
    bench.shot(ROBOT, ROBOT.getTranslation().plus(new Translation2d(3, Rotation2d.fromDegrees(deg))), new ChassisVelocities());
    Rotation2d smoothed = Peek.staticField(V2_TurnoverShotCalculator.class, "smoothedTurretAngle");
    return smoothed.getDegrees();
  }

  @Test
  @DisplayName("The first time, it starts at the raw angle")
  void first() {
    assertEquals(30, aimAt(30), 1e-6, "With nothing to smooth from yet, start at the raw angle.");
  }

  @Test
  @DisplayName("When the raw angle jumps, it moves only part of the way each loop, and gets there")
  void partWay() {
    aimAt(10);
    double one = aimAt(50);
    assertTrue(one > 10.5 && one < 49.5, "After one loop it should be part of the way from 10° to 50°, not all of it (got " + one + "°).");
    double two = aimAt(50);
    assertTrue(two > one, "Each loop it moves closer.");
    double last = two;
    for (int i = 0; i < 100; i++) last = aimAt(50);
    assertEquals(50, last, 0.5, "Given time, it reaches the raw angle.");
  }

  @Test
  @DisplayName("It goes the short way across 180°")
  void wraps() {
    aimAt(170);
    double one = aimAt(-170);
    assertTrue(Math.abs(one) > 170, "From 170° to -170° is 20° the short way, through 180°, not 340° back through 0° (got " + one + "°).");
  }
}
