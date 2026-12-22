package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import first.robot.FieldConstants;
import first.robot.subsystems.v2_Turnover.V2_TurnoverConstants;
import first.robot.subsystems.v2_Turnover.V2_TurnoverRobotState;
import first.robot.subsystems.v2_Turnover.shooter.V2_TurnoverShooterConstants;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.math.geometry.Pose2d;
import org.wpilib.math.shape.Rectangle2d;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.math.kinematics.ChassisVelocities;

@Tag("robotstate-hood-tuck")
@DisplayName("RobotState: tucking the hood for the trench")
class RobotStateHoodTuckTest extends TurnoverRobotStateTest {
  private static final Rectangle2d TRENCH = FieldConstants.LeftTrench.BLUE_TRENCH;
  /** How far the robot's edge reaches from its center, at most. */
  private static final double REACH =
      Math.hypot(V2_TurnoverConstants.DRIVE_CONFIG.bumperWidth(), V2_TurnoverConstants.DRIVE_CONFIG.bumperLength()) / 2;

  /** A spot {@code clear} meters beyond the trench's edge (along x, toward the wall), whole robot outside it. */
  private static Pose2d beside(double clear) {
    double x = TRENCH.getCenter().getX() - TRENCH.getXWidth() / 2 - REACH - clear;
    return new Pose2d(x, TRENCH.getCenter().getY(), Rotation2d.ZERO);
  }

  @AfterEach
  void stop() {
    bench.velocity = new ChassisVelocities();
  }

  @Test
  @DisplayName("In the trench, tuck")
  void inside() {
    bench.at(TRENCH.getCenter());
    assertTrue(V2_TurnoverRobotState.isShouldHoodTuck(), "The robot is in the trench: the hood has to tuck.");
  }

  @Test
  @DisplayName("Well away from it, standing still, don't")
  void away() {
    bench.at(beside(1));
    assertFalse(V2_TurnoverRobotState.isShouldHoodTuck(), "Nowhere near a trench: no need to tuck.");
  }

  @Test
  @DisplayName("Not in it yet, but driving in soon: tuck now")
  void comingIn() {
    double speed = 2.0 / V2_TurnoverShooterConstants.HOOD_TUCK_TIME; // 2 m in the lookahead time
    bench.velocity = new ChassisVelocities(speed, 0, 0);
    bench.at(beside(0.5));
    assertTrue(V2_TurnoverRobotState.isShouldHoodTuck(), "Driving toward the trench, the robot gets there before the hood could tuck: tuck already.");
  }

  @Test
  @DisplayName("Driving away from it, don't")
  void goingAway() {
    double speed = 2.0 / V2_TurnoverShooterConstants.HOOD_TUCK_TIME;
    bench.velocity = new ChassisVelocities(-speed, 0, 0);
    bench.at(beside(0.5));
    assertFalse(V2_TurnoverRobotState.isShouldHoodTuck(), "Driving away from the trench: no need to tuck.");
  }

  @Test
  @DisplayName("It counts the robot's bumpers, not only its center")
  void bumpers() {
    // Center outside the trench, one corner of the bumpers inside it.
    double hx = V2_TurnoverConstants.DRIVE_CONFIG.bumperWidth() / 2;
    double hy = V2_TurnoverConstants.DRIVE_CONFIG.bumperLength() / 2;
    double left = TRENCH.getCenter().getX() - TRENCH.getXWidth() / 2;
    double bottom = TRENCH.getCenter().getY() - TRENCH.getYWidth() / 2;
    bench.at(new Pose2d(left - hx / 2, bottom - hy / 2, Rotation2d.ZERO));
    assertTrue(V2_TurnoverRobotState.isShouldHoodTuck(), "A corner of the robot is already in the trench, though its center isn't.");
  }
}
